jest.mock('../src/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({ sendPasswordResetEmail: jest.fn() }));
jest.mock('firebase/firestore', () => ({}));

import { sendPasswordResetEmail } from 'firebase/auth';
import { authErrorMessage, sendPasswordReset } from '../src/lib/auth';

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

it('turns unknown errors into a general message', () => {
  expect(authErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
});
