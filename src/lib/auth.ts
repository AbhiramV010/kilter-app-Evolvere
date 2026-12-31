// Sign up, sign in, sign out, password reset and "stay signed in".
// Staying signed in is handled in firebase.ts (AsyncStorage persistence);
// this file just exposes the actions and turns Firebase errors into plain English.

import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

const BAD_EMAIL = "That email address doesn't look right.";

export async function signUp(email: string, password: string, displayName: string): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const name = displayName.trim() || null;
  if (name) await updateProfile(user, { displayName: name });
  // Create users/{uid} right away so the rest of the app can rely on it existing.
  await setDoc(doc(db, 'users', user.uid), { displayName: name, updatedAt: serverTimestamp() }, { merge: true });
  return user;
}

export async function signIn(email: string, password: string): Promise<User> {
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  return user;
}

export function signOut(): Promise<void> {
  return firebaseSignOut(auth);
}

/** Succeeds even when no account uses the email, so the form can't be used to find out who has one. */
export async function sendPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (e) {
    if (errorCode(e) !== 'auth/user-not-found') throw e;
  }
}

/**
 * Checks the signed-in user's password with Firebase. This also counts as a fresh sign-in,
 * which Firebase requires before it will delete an account.
 */
export async function confirmPassword(password: string): Promise<void> {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Nobody is signed in');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
}

/** Deletes the sign-in account (email and name), which also signs out. Call confirmPassword first. */
export async function deleteAccount(): Promise<void> {
  if (!auth.currentUser) throw new Error('Nobody is signed in');
  await deleteUser(auth.currentUser);
}

/** Calls back with the signed-in user (or null). Firebase restores the saved session on app start. */
export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

/** What is wrong with an email, checked before calling Firebase, or null if it looks fine. */
export function emailProblem(email: string): string | null {
  if (!email.trim()) return 'Enter your email address.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : BAD_EMAIL;
}

export const errorCode = (error: unknown): string =>
  typeof error === 'object' && error && 'code' in error ? String(error.code) : '';

/** Turns a Firebase Auth error into a message a person can act on. */
export function authErrorMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'auth/wrong-password':
      return 'Wrong password. Try again, or reset it below.';
    // Newer Firebase projects return this one code for both a wrong password and an
    // unknown email (so attackers can't check which emails have accounts).
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
      return 'Wrong email or password. Try again, or reset your password below.';
    case 'auth/user-not-found':
      return 'No account uses that email. Check it, or create an account.';
    case 'auth/email-already-in-use':
      return 'That email is already in use. Try signing in instead.';
    case 'auth/invalid-email':
      return BAD_EMAIL;
    case 'auth/missing-email':
      return 'Enter your email address.';
    case 'auth/missing-password':
      return 'Enter your password.';
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.';
    case 'auth/password-does-not-meet-requirements': // only if the Firebase project sets a password policy
      return 'That password is too simple. Try a longer one with numbers and symbols.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return "Can't reach the server. Check your internet connection.";
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found': // a new Firebase project where this setup step was missed
      return 'Email sign-in is turned off for this app. Turn on Email/Password in the Firebase console.';
    case 'auth/user-disabled':
      return 'This account has been turned off.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
