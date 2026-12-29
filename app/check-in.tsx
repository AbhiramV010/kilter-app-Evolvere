import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CrisisLines } from '../src/components/CrisisLines';
import { closeScreen } from '../src/components/ToolScreen';
import { Button, Choice, CloseBar, LoadingScreen, Notice, Screen } from '../src/components/ui';
import { CHECK_IN_OPTIONS, type OptionId } from '../src/config/checkInOptions';
import { routeById } from '../src/config/routes';
import { loadCheckInNumbers } from '../src/lib/checkInNumbers';
import { routeCheckIn, type CheckInOutcome } from '../src/lib/checkInRouter';
import { needsCrisisScreen } from '../src/lib/crisis';
import { saveCheckIn } from '../src/lib/data';
import { todayKey } from '../src/lib/dates';
import { useSession } from '../src/lib/session';
import { card, colors, ripple, shape, spacing, type } from '../src/theme';

const MOODS = [
  { value: 1, label: 'Very low' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Very good' },
];

const CRISIS_SUMMARY = 'You were shown people you can talk to any time.'; // what History shows for it
const appBar = <CloseBar onClose={closeScreen} />;

export default function CheckIn() {
  const { user, profile } = useSession();
  const isSample = profile?.source === 'demo';
  const [mood, setMood] = useState<number | null>(null);
  const [options, setOptions] = useState<OptionId[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [outcome, setOutcome] = useState<CheckInOutcome | null>(null);

  const toggle = (id: OptionId) => setOptions((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]));

  const answers = { mood, options, note };
  // Nobody should have to rate their mood before they can get help.
  const canSubmit = mood != null || needsCrisisScreen(answers);

  async function onSubmit() {
    if (!user || !canSubmit) return;
    const { uid } = user;
    setBusy(true);
    const result = await routeCheckIn(
      answers,
      { isAdult: profile?.isAdult, source: profile?.source },
      () => loadCheckInNumbers(uid, profile ?? {}),
    );
    setOutcome(result); // shown before saving, so a bad connection never delays the crisis lines
    if (mood == null) return; // a check-in is only stored with its mood
    try {
      const suggestion = result.kind === 'suggestion' ? result : null;
      await saveCheckIn(uid, {
        date: todayKey(),
        mood,
        options,
        note: note.trim(),
        summary: suggestion?.summary ?? CRISIS_SUMMARY,
        primaryRouteId: suggestion?.primaryRouteId ?? null,
        backupRouteId: suggestion?.backupRouteId ?? null,
        sample: isSample,
      });
    } catch (e) {
      if (__DEV__) console.warn('Saving check-in failed', e);
      setSaveFailed(true);
    }
  }

  const notSaved = saveFailed && (
    <Notice>This check-in isn't saved yet. Check your connection and keep Kilter open for a moment.</Notice>
  );

  if (outcome?.kind === 'crisis') {
    return (
      // The key gives each state its own scroll position, so this always opens at the top.
      <Screen key="crisis" top={appBar} bottom={<Button title="Close" variant="secondary" onPress={closeScreen} />}>
        <CrisisLines />
        {notSaved}
      </Screen>
    );
  }

  if (outcome) {
    const primary = routeById(outcome.primaryRouteId);
    const backup = routeById(outcome.backupRouteId);
    return (
      <Screen key="result" top={appBar} bottom={<Button title="Done" variant="link" onPress={closeScreen} />}>
        <Text style={[styles.summary, styles.summaryBlock]}>{outcome.summary}</Text>
        {notSaved}
        <View style={styles.suggestion}>
          <Text style={styles.suggestionTitle} accessibilityRole="header">
            {primary.title}
          </Text>
          <Text style={styles.reason}>{outcome.reason}</Text>
          <Button title={`Open ${primary.title}`} onPress={() => router.replace(primary.screen)} style={{ marginBottom: 0 }} />
        </View>
        <Button title={`Or try ${backup.title}`} variant="link" onPress={() => router.replace(backup.screen)} />
      </Screen>
    );
  }

  // Replaces the form, so an answer added while waiting can't be missed.
  if (busy) return <LoadingScreen label="Finding something that could help…" />;

  return (
    <Screen top={appBar}>
      {isSample && <Notice tone="info">Demo: use made-up answers</Notice>}
      <Text style={styles.heading}>How are you feeling today?</Text>
      <Text style={[styles.chosen, mood == null && { color: colors.onSurfaceVariant }]} accessibilityLiveRegion="polite">
        {MOODS.find((m) => m.value === mood)?.label ?? 'Pick one'}
      </Text>
      <View style={styles.moods} accessibilityRole="radiogroup">
        {MOODS.map((m) => (
          <Pressable
            key={m.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: mood === m.value }}
            accessibilityLabel={`${m.value}, ${m.label}`}
            onPress={() => setMood(m.value)}
            android_ripple={ripple}
            style={[styles.mood, mood === m.value && styles.moodSelected]}
          >
            <Text style={[styles.moodNumber, mood === m.value && styles.moodTextSelected]}>{m.value}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.ends}>
        <Text style={styles.end}>{MOODS[0].label}</Text>
        <Text style={styles.end}>{MOODS[MOODS.length - 1].label}</Text>
      </View>
      <Text style={styles.label}>What's going on? (optional)</Text>
      <View style={styles.choices}>
        {CHECK_IN_OPTIONS.map((o) => (
          <Choice key={o.id} label={o.label} selected={options.includes(o.id)} onPress={() => toggle(o.id)} />
        ))}
      </View>
      <Text style={styles.label}>Anything you want to note? (optional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={500}
        placeholder="Saved to your account. Never sent to AI."
        placeholderTextColor={colors.onSurfaceVariant}
        cursorColor={colors.primary}
        style={styles.note}
        accessibilityLabel="Optional note"
      />
      <Button title="Check in" onPress={onSubmit} disabled={!canSubmit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.heading, color: colors.onSurface },
  chosen: { ...type.numberLarge, fontSize: 48, lineHeight: 56, color: colors.primary, marginBottom: spacing.lg },
  // The selected option widens into a pill.
  moods: { flexDirection: 'row', gap: spacing.sm },
  mood: {
    flex: 1,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: shape.lg,
    overflow: 'hidden',
  },
  moodSelected: { flex: 1.5, backgroundColor: colors.primary, borderRadius: 44 },
  moodNumber: { ...type.number, fontSize: 32, color: colors.onSurface },
  moodTextSelected: { color: colors.onPrimary },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm, marginBottom: spacing.xl },
  end: { ...type.bodySmall, color: colors.onSurfaceVariant },
  label: { ...type.strong, color: colors.onSurface, marginBottom: spacing.sm },
  note: {
    ...type.body,
    minHeight: 112,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: shape.md,
    padding: spacing.md,
    color: colors.onSurface,
    textAlignVertical: 'top',
    marginBottom: spacing.lg,
  },
  summaryBlock: { marginBottom: spacing.xl },
  summary: { ...type.lead, color: colors.onSurface },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xl },
  suggestion: { ...card, padding: 20, marginBottom: spacing.md },
  suggestionTitle: { ...type.heading, color: colors.onSurface, marginBottom: spacing.xs },
  reason: { ...type.body, color: colors.onSurfaceVariant, marginBottom: spacing.md },
});
