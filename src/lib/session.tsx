// Shares "who is signed in" and their users/{uid} document with every screen.
// `undefined` means still loading; `null` means signed out / no document yet.

import type { User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { subscribeToAuth } from './auth';
import { hasConsented } from './consent';
import { auth, db, reconnect } from './firebase';
import { forgetGoogleAccount } from './googleHealth';
import type { Profile } from './types';

interface Session {
  user: User | null | undefined;
  profile: Profile | null | undefined;
  /** True when the profile can't be loaded (offline, or refused by Firestore), so screens can say so. */
  unreachable: boolean;
  /** Tries to load the profile again. */
  retry: () => void;
  /** True while deleting data and signing out, so the app shows a spinner instead of half-deleted screens. */
  leaving: boolean;
  setLeaving: (leaving: boolean) => void;
}

const SessionContext = createContext<Session>({
  user: undefined,
  profile: undefined,
  unreachable: false,
  retry: () => {},
  leaving: false,
  setLeaving: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  // Remember whose document this is, so a new sign-in never briefly sees the previous user's profile.
  const [profileState, setProfileState] = useState<{ uid: string; profile: Profile | null } | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => subscribeToAuth(setUser), []);

  useEffect(() => {
    setUnreachable(false);
    if (!user) {
      setProfileState(null);
      setLeaving(false); // sign-out finished
      // Google sign-in belongs to the phone, not to a Kilter account. Without this, the next
      // person to sign in here could import the last person's Fitbit data.
      if (user === null) forgetGoogleAccount();
      return;
    }
    // Live listener, so consent / connect / delete changes reach every screen at once.
    return onSnapshot(
      doc(db, 'users', user.uid),
      { includeMetadataChanges: true }, // so that this runs again once the server has answered
      (snap) => {
        // Offline, a profile that isn't cached looks as if it doesn't exist. Only believe that from the
        // server, or someone who already agreed would be sent back to the consent screen.
        const unconfirmed = !snap.exists() && snap.metadata.fromCache;
        setUnreachable(unconfirmed);
        if (!unconfirmed) setProfileState({ uid: user.uid, profile: snap.exists() ? (snap.data() as Profile) : null });
      },
      (error) => {
        // Signing out briefly leaves this listener running without permission; ignore that.
        if (!auth.currentUser) return;
        if (__DEV__) console.warn('Profile listener error', error);
        setUnreachable(true);
      },
    );
  }, [user, attempt]);

  // "Try again". After the effect above, because the new listener has to be waiting when this connects.
  useEffect(() => {
    if (attempt > 0) reconnect().catch(() => {});
  }, [attempt]);

  const profile =
    user === undefined ? undefined : user === null ? null : profileState?.uid === user.uid ? profileState.profile : undefined;

  return (
    <SessionContext.Provider
      value={{ user, profile, unreachable, retry: () => setAttempt((n) => n + 1), leaving, setLeaving }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  return useContext(SessionContext);
}

/**
 * The signed-in user's id. Screens behind the sign-in guard can still render once
 * with null while signing out, so callers should skip work when it's null.
 */
export function useUid(): string | null {
  return useSession().user?.uid ?? null;
}

/** The screen someone belongs on when there is nothing to go back to. Same order as the guards in app/_layout.tsx. */
export function useHome() {
  const { user, profile } = useSession();
  if (!user) return '/sign-in';
  if (!hasConsented(profile)) return '/consent';
  return profile?.source ? '/today' : '/connect';
}
