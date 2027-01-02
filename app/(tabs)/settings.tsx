import { router } from 'expo-router';
import { useState } from 'react';
import { List, ListRow, Notice, Screen, Title } from '../../src/components/ui';
import { signOut } from '../../src/lib/auth';
import { updateUserDoc } from '../../src/lib/data';
import { REMOVE_ACCESS_YOURSELF, disconnectGoogleHealth } from '../../src/lib/googleHealth';
import { useMessage } from '../../src/lib/message';
import { useSession } from '../../src/lib/session';
import type { DataSource } from '../../src/lib/types';

const SOURCE_LABELS: Record<DataSource, string> = {
  'google-health': 'Fitbit (Google Health)',
  manual: 'Sleep you enter yourself',
  demo: 'Demo data',
};

export default function Settings() {
  const { user, profile } = useSession();
  const { showMessage } = useMessage();
  const uid = user?.uid;
  const [busy, setBusy] = useState<'disconnect' | 'signout' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isFitbit = profile?.source === 'google-health';

  async function onDisconnect() {
    if (!uid) return;
    setBusy('disconnect');
    setError(null);
    showMessage(null);
    try {
      const revoked = await disconnectGoogleHealth();
      // Shown before the write, which closes this screen. The message stays open on Connect.
      if (!revoked) {
        showMessage({
          title: 'Fitbit disconnected',
          text: `Kilter has stopped reading your Fitbit data. ${REMOVE_ACCESS_YOURSELF}`,
          tone: 'info',
        });
      }
      // Clearing the source closes the tabs; the guards in _layout.tsx then open Connect.
      await updateUserDoc(uid, { source: null });
    } catch {
      setError("Couldn't disconnect. Check your connection and try again.");
      setBusy(null);
    }
  }

  async function onSignOut() {
    setBusy('signout');
    try {
      await signOut();
    } catch {
      setError("Couldn't sign out. Try again.");
      setBusy(null);
    }
  }

  const sourceLabel = profile?.source ? SOURCE_LABELS[profile.source] : 'Not connected';

  return (
    <Screen edges={['top']}>
      <Title>Settings</Title>
      {error && <Notice>{error}</Notice>}

      <List>
        <ListRow title="Data source" supporting={sourceLabel} />
        <ListRow
          title={isFitbit ? 'Disconnect Fitbit' : 'Change data source'}
          supporting={
            isFitbit
              ? 'Stops Kilter reading your Fitbit data and removes its access. Your past daily numbers stay until you delete them or load new ones.'
              : 'Connect a Fitbit, enter sleep yourself, or load a demo month.'
          }
          onPress={isFitbit ? onDisconnect : () => router.push('/connect')}
          loading={busy === 'disconnect'}
          disabled={!!busy}
        />
      </List>

      <List>
        <ListRow title="Signed in as" supporting={[profile?.displayName, user?.email].filter(Boolean).join(', ')} />
        <ListRow title="Sign out" icon="logout" onPress={onSignOut} loading={busy === 'signout'} disabled={!!busy} />
      </List>

      <List>
        <ListRow
          title="Delete my data"
          supporting="Permanently deletes your daily numbers, check-ins and Kilter account. Asks for your password first."
          icon="delete"
          onPress={() => router.push('/delete-account')}
          disabled={!!busy}
        />
      </List>
    </Screen>
  );
}
