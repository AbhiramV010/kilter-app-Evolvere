// The installed Android app, where Google's sign-in library is there to load.

const mockGoogle = {
  configure: jest.fn(),
  hasPlayServices: jest.fn(async () => true),
  hasPreviousSignIn: jest.fn(() => true),
  signIn: jest.fn(),
  signOut: jest.fn(async () => null),
  revokeAccess: jest.fn(async () => null),
};
jest.mock('expo', () => ({ isRunningInExpoGo: () => false }));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogle,
  isCancelledResponse: (response: { type: string }) => response.type === 'cancelled',
}));

import { HEALTH_SCOPES, connectGoogleHealth, disconnectGoogleHealth } from '../src/lib/googleHealth';

it('asks for the two read-only scopes, and sets Google up only once', async () => {
  expect(mockGoogle.configure).not.toHaveBeenCalled(); // nothing loads until it's needed
  mockGoogle.signIn.mockResolvedValue({ type: 'success', data: { scopes: HEALTH_SCOPES } });
  await connectGoogleHealth();
  await connectGoogleHealth();
  expect(mockGoogle.configure.mock.calls).toEqual([[{ scopes: HEALTH_SCOPES }]]);
});

it('explains a cancelled login', async () => {
  mockGoogle.signIn.mockResolvedValue({ type: 'cancelled', data: null });
  await expect(connectGoogleHealth()).rejects.toThrow(/Fitbit not connected/);
});

it('disconnecting removes the access and signs Google out', async () => {
  expect(await disconnectGoogleHealth()).toBe(true);
  expect(mockGoogle.revokeAccess).toHaveBeenCalledTimes(1);
  expect(mockGoogle.signOut).toHaveBeenCalled();
});
