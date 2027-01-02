import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Body, Button, CloseBar, Field, Notice, Screen, Title } from '../src/components/ui';
import { authErrorMessage, errorCode } from '../src/lib/auth';
import { deleteEverything } from '../src/lib/deleteEverything';
import { REMOVE_ACCESS_YOURSELF } from '../src/lib/googleHealth';
import { useHome, useSession } from '../src/lib/session';

function passwordError(e: unknown): string {
  const code = errorCode(e);
  // Firebase uses the same code for a wrong password and an unknown email; here the email is known.
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Wrong password. Nothing was deleted.';
  return `${authErrorMessage(e)} Nothing was deleted.`;
}

export default function DeleteAccount() {
  const { user, profile, setLeaving } = useSession();
  const home = useHome();
  const close = () => (router.canGoBack() ? router.back() : router.replace(home));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  async function onDelete() {
    if (!user || !password) return;
    setBusy(true);
    setError(null);
    const usedFitbit = profile?.source === 'google-health';
    let confirmed = false;
    try {
      const googleRevoked = await deleteEverything(user.uid, password, () => {
        // Closing this screen while the password is being checked means "no". Nothing is deleted yet.
        if (closed.current) throw new Error('Closed before anything was deleted');
        confirmed = true;
        setLeaving(true); // show a spinner instead of screens reacting to the half-deleted profile
      });
      // The sign-in guard then shows the sign-in screen.
      if (usedFitbit && !googleRevoked) Alert.alert('Your data and account are deleted', REMOVE_ACCESS_YOURSELF);
    } catch (e) {
      if (__DEV__) console.warn('Delete failed', e);
      if (confirmed) {
        // The spinner replaced this screen, so its own error message would never be seen.
        setLeaving(false);
        Alert.alert("Couldn't delete everything", 'Check your connection, then delete your data again to finish.');
      } else {
        setError(passwordError(e));
        setPassword('');
        setBusy(false);
      }
    }
  }

  return (
    <Screen top={<CloseBar onClose={close} />}>
      <Title>Delete my data</Title>
      <Body>
        This permanently deletes your daily numbers, your check-ins and your Kilter account ({user?.email}). It cannot be
        undone.
      </Body>
      {error && <Notice>{error}</Notice>}
      <Field
        label="Enter your password to confirm"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      <Button title="Delete everything" variant="danger" onPress={onDelete} loading={busy} disabled={!password} />
      <Button title="Cancel" variant="link" onPress={close} disabled={busy} />
    </Screen>
  );
}
