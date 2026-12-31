import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AccountLinks } from '../src/components/AccountLinks';
import { Body, Button, List, ListRow, Notice, Screen, Title } from '../src/components/ui';
import { hasManualDays, startManualEntry } from '../src/lib/data';
import { DEMO_SCENARIOS } from '../src/lib/demoData';
import { GoogleHealthError, disconnectGoogleHealth } from '../src/lib/googleHealth';
import { useSession } from '../src/lib/session';
import { connectAndImportGoogleHealth, loadDemoData } from '../src/lib/sync';
import type { DemoScenario } from '../src/lib/types';
import { card, colors, spacing, type } from '../src/theme';

// Goes back to the tabs if they are still open underneath, instead of opening a second set.
const goToToday = () => router.dismissTo('/today');

export default function Connect() {
  const { user, profile } = useSession();
  const uid = user?.uid;
  // Other screens send ?reason=expired when the Google login has run out.
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const [busy, setBusy] = useState<'fitbit' | 'manual' | DemoScenario | null>(null);
  const [confirmDemo, setConfirmDemo] = useState<DemoScenario | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onConnectFitbit() {
    if (!uid) return;
    setBusy('fitbit');
    setError(null);
    try {
      const count = await connectAndImportGoogleHealth(uid);
      if (count === 0) {
        setError(
          "Connected, but Google Health didn't return any sleep or heart data for the last 5 weeks. Nothing you had stored was changed. Make sure your Fitbit has synced, then try again.",
        );
        setBusy(null);
        return;
      }
      goToToday();
    } catch (e) {
      if (e instanceof GoogleHealthError) setError(e.message);
      else {
        if (__DEV__) console.warn('Connect failed', e);
        setError("Couldn't connect to Google Health. Please try again in a moment.");
      }
      setBusy(null);
    }
  }

  /** Without a Fitbit, Kilter has no use for access to Google Health, so it gives up any it had. */
  function finishWithoutFitbit() {
    disconnectGoogleHealth(); // not awaited: it never fails, and does nothing if Google was never connected
    goToToday();
  }

  async function onEnterSleep() {
    if (!uid) return;
    setBusy('manual');
    setError(null);
    try {
      await startManualEntry(uid);
      finishWithoutFitbit();
    } catch (e) {
      if (__DEV__) console.warn('Manual entry failed', e);
      setError("Couldn't set that up. Check your connection and try again.");
      setBusy(null);
    }
  }

  async function onLoadDemo(scenario: DemoScenario, confirmed = false) {
    if (!uid) return;
    setBusy(scenario);
    setError(null);
    try {
      // Typed-in sleep can't be fetched again, so ask before replacing it.
      if (!confirmed && (await hasManualDays(uid))) {
        setConfirmDemo(scenario);
        setBusy(null);
        return;
      }
      await loadDemoData(uid, scenario);
      finishWithoutFitbit();
    } catch (e) {
      if (__DEV__) console.warn('Demo load failed', e);
      setError("Couldn't load the demo data. Check your connection and try again.");
      setBusy(null);
    }
  }

  return (
    <Screen>
      <Title>Connect your data</Title>
      <Body muted>
        Kilter needs a few weeks of daily numbers to learn what's usual for you. No Fitbit? Demo month, further down, shows
        the whole app with made-up numbers.
      </Body>
      {reason === 'expired' && (
        <Notice tone="info">
          Connect your Fitbit again to get new numbers. Google asks for this every 7 days while Kilter is in testing, and
          after you sign out.
        </Notice>
      )}
      {error && <Notice>{error}</Notice>}
      <View style={styles.fitbit}>
        <Text style={styles.fitbitTitle}>Use your Fitbit</Text>
        <Text style={styles.fitbitText}>
          Through Google Health, read-only. Google's permission covers more than Kilter needs. Kilter only reads your
          sleep, resting heart rate and HRV, and doesn't keep your Google name or email.
        </Text>
        <Button title="Connect Fitbit" onPress={onConnectFitbit} loading={busy === 'fitbit'} disabled={!!busy} compact />
      </View>
      <View style={styles.option}>
        <Text style={styles.optionTitle}>I don't have a wearable</Text>
        <Body muted>Enter how long you slept each morning. Kilter learns your usual from that alone.</Body>
        <Button
          title="Enter sleep myself"
          variant="secondary"
          onPress={onEnterSleep}
          loading={busy === 'manual'}
          disabled={!!busy}
          compact
        />
      </View>
      <Text style={styles.optionTitle}>Demo month</Text>
      <Body muted>Just looking? Pick a made-up month. No Fitbit or Google login needed.</Body>
      <List>
        {(Object.keys(DEMO_SCENARIOS) as DemoScenario[]).map((scenario) => (
          <ListRow
            key={scenario}
            title={DEMO_SCENARIOS[scenario].title}
            supporting={DEMO_SCENARIOS[scenario].about}
            onPress={() => onLoadDemo(scenario)}
            loading={busy === scenario}
            disabled={!!busy}
          />
        ))}
      </List>
      {confirmDemo && (
        <>
          <Notice>Demo data deletes the sleep you entered yourself. This cannot be undone.</Notice>
          <Button
            title={`Delete my entries and load ${DEMO_SCENARIOS[confirmDemo].title}`}
            variant="danger"
            onPress={() => onLoadDemo(confirmDemo, true)}
            loading={busy === confirmDemo}
            disabled={!!busy}
          />
          <Button title="Keep my entries" variant="link" onPress={() => setConfirmDemo(null)} disabled={!!busy} />
        </>
      )}
      {/* Set when this screen was opened from inside the app, or Fitbit connected with nothing to import. */}
      {profile?.source && (
        <Button title="Go to Today" variant="link" onPress={goToToday} disabled={!!busy} />
      )}
      {!profile?.source && <AccountLinks disabled={!!busy} />}
      <Text style={styles.footnote}>
        Fitbit and demo data replace the daily numbers stored before. With a Fitbit, sleep you entered yourself is kept for
        nights the Fitbit has none.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fitbit: {
    ...card,
    backgroundColor: colors.primaryContainer,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  fitbitTitle: { ...type.heading, color: colors.onPrimaryContainer, marginBottom: spacing.xs },
  fitbitText: { ...type.body, color: colors.onPrimaryContainer, marginBottom: spacing.lg },
  option: { paddingVertical: spacing.lg },
  optionTitle: { ...type.heading, color: colors.onSurface, marginBottom: spacing.xs },
  footnote: { ...type.caption, color: colors.onSurfaceVariant },
});
