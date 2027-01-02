// Expo Go doesn't have the native half of Google sign-in or of the Firebase packages behind Gemini, and
// loading either one there crashes the app. jest-expo behaves like Expo Go, so neither is mocked here:
// a screen that loads one fails to open, as it would on a phone.

jest.mock('../src/lib/firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({}));
jest.mock('firebase/firestore', () => ({}));
jest.mock('expo-font', () => ({})); // Expo Go has this one, but Jest can't find the expo-asset package it uses

import { askGemini } from '../src/lib/gemini';
import {
  GoogleHealthAuthError,
  GoogleHealthError,
  connectGoogleHealth,
  disconnectGoogleHealth,
  fetchDailyMetrics,
  forgetGoogleAccount,
} from '../src/lib/googleHealth';
import { HAS_NATIVE_MODULES } from '../src/lib/nativeModules';

// Read from the folder, so a new screen is checked without being added here.
declare const __dirname: string;
const appFolder = `${__dirname}/../app`;
const screens: string[] = jest
  .requireActual('node:fs')
  .readdirSync(appFolder, { recursive: true })
  .filter((file: string) => file.endsWith('.tsx'));

it('is set up like Expo Go', () => {
  expect(HAS_NATIVE_MODULES).toBe(false);
  expect(screens.length).toBeGreaterThan(15);
});

it.each(screens)('opens %s', (file) => {
  expect(typeof require(`${appFolder}/${file}`).default).toBe('function');
});

it('says where a Fitbit can be connected instead', async () => {
  await expect(connectGoogleHealth()).rejects.toThrow(GoogleHealthError);
  await expect(connectGoogleHealth()).rejects.toThrow(/installed Android app/);
});

it('does not call a Fitbit login expired when it just cannot refresh here', async () => {
  const error = await fetchDailyMetrics('2027-01-01', '2027-01-01').catch((e) => e);
  expect(error).toBeInstanceOf(GoogleHealthError);
  expect(error).not.toBeInstanceOf(GoogleHealthAuthError);
});

it('signing out and disconnecting still work', async () => {
  await expect(forgetGoogleAccount()).resolves.toBeUndefined();
  expect(await disconnectGoogleHealth()).toBe(false); // so the user is told how to remove the access
});

it('a check-in never tries to load Gemini', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const usual = { sleepMin: null, restingHr: null, hrv: null };
  expect(await askGemini({ mood: 3, options: [], last7: [], usual })).toBeNull();
  expect(warn).not.toHaveBeenCalled(); // it warns when loading fails
  warn.mockRestore();
});
