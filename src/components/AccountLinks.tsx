import { router } from 'expo-router';
import { useState } from 'react';
import { signOut } from '../lib/auth';
import { Button, Notice } from './ui';

/**
 * Ways out for the screens shown before Settings can be reached. Nobody should have to agree to
 * something, or connect data, before they can sign out or delete their account.
 */
export function AccountLinks({ disabled }: { disabled?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      {failed && <Notice>Couldn't sign out. Try again.</Notice>}
      <Button title="Sign out" variant="link" onPress={() => signOut().catch(() => setFailed(true))} disabled={disabled} />
      <Button title="Delete my account" variant="link" onPress={() => router.push('/delete-account')} disabled={disabled} />
    </>
  );
}
