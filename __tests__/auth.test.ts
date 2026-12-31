jest.mock('../src/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({ sendPasswordResetEmail: jest.fn() }));
jest.mock('firebase/firestore', () => ({}));

import { sendPasswordResetEmail } from 'firebase/auth';
import { authErrorMessage, emailProblem, sendPasswordReset } from '../src/lib/auth';

describe('password reset', () => {
  it('does not reveal that an email has no account', async () => {
    jest.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: 'auth/user-not-found' });
    await expect(sendPasswordReset('nobody@example.com')).resolves.toBeUndefined();
  });

  it('still reports other problems', async () => {
    jest.mocked(sendPasswordResetEmail).mockRejectedValueOnce({ code: 'auth/network-request-failed' });
    await expect(sendPasswordReset('a@example.com')).rejects.toEqual({ code: 'auth/network-request-failed' });
  });
});

it.each([
  ['auth/wrong-password', /wrong password/i],
  ['auth/invalid-credential', /wrong email or password/i],
  ['auth/user-not-found', /no account/i],
  ['auth/email-already-in-use', /already in use/i],
  ['auth/weak-password', /at least 6 characters/i],
  ['auth/invalid-email', /doesn't look right/i],
  ['auth/network-request-failed', /internet connection/i],
  ['auth/operation-not-allowed', /turned off/i],
])('explains %s', (code, message) => {
  expect(authErrorMessage({ code })).toMatch(message);
});

it('checks the email before calling Firebase', () => {
  expect(emailProblem(' maya@example.com ')).toBeNull();
  expect(emailProblem('  ')).toMatch(/enter your email/i);
  for (const bad of ['maya', 'maya@', 'maya@example', '@example.com', 'ma ya@example.com']) {
    expect(emailProblem(bad)).toMatch(/doesn't look right/i);
  }
});

it('turns unknown errors into a general message', () => {
  expect(authErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
});
