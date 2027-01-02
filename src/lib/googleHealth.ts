// Google Health API: OAuth and data fetching for Fitbit data.
// (The Fitbit Web API at api.fitbit.com is shut down; this uses its replacement.)
//
// OAuth: Google's Android sign-in library asks the user for read-only access.
// There is no client secret in the app. Google identifies the app by its package
// name + signing certificate (SHA-1), registered as an "Android" OAuth client in
// Google Cloud. Play services keeps the access token fresh for us.
//
// Data: three daily summaries, read with
//   GET https://health.googleapis.com/v4/users/me/dataTypes/{type}/dataPoints?filter=...
// - sleep (dataPoints:reconcile)   -> sleep.summary.minutesAsleep, dated by when the sleep ended
// - daily-resting-heart-rate       -> dailyRestingHeartRate.beatsPerMinute
// - daily-heart-rate-variability   -> dailyHeartRateVariability.averageHeartRateVariabilityMilliseconds (RMSSD)
// Only these per-day numbers are kept. No raw heart rate samples are requested or stored.
// Docs: https://developers.google.com/health/data-types, /health/filters,
//       /health/reference/rest/v4/users.dataTypes.dataPoints

import { addDays, dateRange } from './dates';
import { HAS_NATIVE_MODULES } from './nativeModules';
import type { DayMetrics } from './types';
import { withTimeout } from './withTimeout';

/** Read-only scopes: sleep, and health metrics (resting heart rate + HRV). Nothing else. */
export const HEALTH_SCOPES = [
  'https://www.googleapis.com/auth/googlehealth.sleep.readonly',
  'https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly',
];

const API_BASE = 'https://health.googleapis.com/v4/users/me/dataTypes';
const PAGE_SIZE = 100;
const MAX_PAGES = 20; // safety stop so a bad nextPageToken can't loop forever
const REQUEST_LIMIT_MS = 20_000;

/** A problem with a message that is written for the user. */
export class GoogleHealthError extends Error {}

/** The connection is gone (expired, revoked, or never made): send the user back to Connect. */
export class GoogleHealthAuthError extends GoogleHealthError {
  constructor(message = 'Your Fitbit connection has expired. Please connect again.') {
    super(message);
  }
}

const NEEDS_PERMISSION = 'Kilter needs permission to read your sleep and heart data. Please connect again.';

/** For when disconnectGoogleHealth returns false. */
export const REMOVE_ACCESS_YOURSELF =
  "Google didn't confirm that Kilter's access was removed. You can remove it yourself at myaccount.google.com/connections.";

type GoogleLibrary = typeof import('@react-native-google-signin/google-signin');
let library: GoogleLibrary | null = null;

/**
 * Google's sign-in library, loaded and set up the first time it is needed. Importing it at the top of
 * this file would crash Expo Go at startup, because almost every screen loads this file. Only call this
 * when HAS_NATIVE_MODULES is true.
 */
function google(): GoogleLibrary {
  if (!library) {
    const loaded: GoogleLibrary = require('@react-native-google-signin/google-signin');
    // No webClientId / offlineAccess: we never send tokens to a server, so none is needed.
    loaded.GoogleSignin.configure({ scopes: HEALTH_SCOPES });
    library = loaded;
  }
  return library;
}

/** Interactive: shows Google's account picker and consent screen. Call from a button press. */
export async function connectGoogleHealth(): Promise<void> {
  if (!HAS_NATIVE_MODULES) {
    throw new GoogleHealthError(
      'Fitbit only connects in the installed Android app, not in Expo Go or a browser. Here, enter sleep yourself or use a demo month.',
    );
  }
  const { GoogleSignin, isCancelledResponse } = google();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true }).catch(() => {
    throw new GoogleHealthError('Connecting a Fitbit needs an up-to-date Google Play services on this phone.');
  });
  // Start clean so a previous (possibly expired) grant doesn't get in the way.
  await forgetGoogleAccount();
  const response = await GoogleSignin.signIn();
  if (isCancelledResponse(response)) {
    // Google also ends here after refusing an account that isn't a listed test user.
    throw new GoogleHealthError(
      'Fitbit not connected. While Kilter is in testing, Google only lets approved accounts in. You can try again, or use a demo month.',
    );
  }
  // The user can untick scopes on the consent screen; ask again for any that are missing.
  const granted = response.data.scopes ?? [];
  if (!HEALTH_SCOPES.every((s) => granted.includes(s))) {
    const retry = await GoogleSignin.addScopes({ scopes: HEALTH_SCOPES }).catch(() => null); // rejects when the user says no
    if (!retry || isCancelledResponse(retry)) throw new GoogleHealthAuthError(NEEDS_PERMISSION);
  }
}

/** Signs Google out of Kilter on this phone. Kilter's permission stays on Google's side. */
export async function forgetGoogleAccount(): Promise<void> {
  if (!HAS_NATIVE_MODULES) return;
  const { GoogleSignin } = google();
  try {
    if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
  } catch (e) {
    if (__DEV__) console.warn('Google sign-out failed (continuing)', e);
  }
}

/**
 * Removes Kilter's permission to read Google Health data, and signs Google out on this phone.
 * Returns false if Google didn't confirm it (no connection, or no Google account on this phone),
 * so that the user can be told how to remove it themselves.
 */
export async function disconnectGoogleHealth(): Promise<boolean> {
  if (!HAS_NATIVE_MODULES) return false;
  const { GoogleSignin } = google();
  let revoked = false;
  try {
    if (GoogleSignin.hasPreviousSignIn()) {
      await withTimeout(GoogleSignin.revokeAccess(), REQUEST_LIMIT_MS);
      revoked = true;
    }
  } catch (e) {
    if (__DEV__) console.warn('Google did not revoke access (continuing)', e);
  }
  await forgetGoogleAccount();
  return revoked;
}

// Play services codes for: no network, internal error, interrupted, timed out.
const TEMPORARY_CODES = ['7', '8', '14', '15'];

/** True for failures that say nothing about the login, so they must not be reported as an expired one. */
function isTemporary(e: unknown): boolean {
  const { isErrorWithCode, statusCodes } = google();
  if (!isErrorWithCode(e)) return false;
  if (e.code === statusCodes.IN_PROGRESS || TEMPORARY_CODES.includes(e.code)) return true;
  return /network|unavailable|internal|time(d )?out/i.test(e.message); // getTokens() only says it in words
}

/**
 * A current access token. Google may open its own screen to ask for permission again. Throws
 * GoogleHealthAuthError when the grant is gone. In Google's "testing" mode that happens every 7 days.
 */
async function getAccessToken(): Promise<string> {
  // Not a GoogleHealthAuthError: nothing has expired, so Today stays open with the stored numbers.
  if (!HAS_NATIVE_MODULES) {
    throw new GoogleHealthError('New Fitbit numbers only load in the installed Android app, not in Expo Go or a browser.');
  }
  const { GoogleSignin } = google();
  try {
    const silent = await GoogleSignin.signInSilently();
    if (silent.type !== 'success') throw new GoogleHealthAuthError();
    const { accessToken } = await GoogleSignin.getTokens();
    if (!accessToken) throw new GoogleHealthAuthError();
    return accessToken;
  } catch (e) {
    if (e instanceof GoogleHealthAuthError || isTemporary(e)) throw e;
    if (__DEV__) console.warn('Google token refresh failed', e);
    throw new GoogleHealthAuthError();
  }
}

/** One page-by-page list call. Retries once with a fresh token if Google says 401. */
async function fetchDataPoints(path: string, filter: string): Promise<any[]> {
  let token = await getAccessToken();
  let retried = false;
  const points: any[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    // Built by hand: React Native's URLSearchParams is incomplete.
    let url = `${API_BASE}/${path}?pageSize=${PAGE_SIZE}&filter=${encodeURIComponent(filter)}`;
    if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;

    const res = await withTimeout(fetch(url, { headers: { Authorization: `Bearer ${token}` } }), REQUEST_LIMIT_MS);

    if (res.status === 401) {
      // The cached token may be stale. Clear it, get a new one, and try this page again once.
      if (retried) throw new GoogleHealthAuthError();
      retried = true;
      await google().GoogleSignin.clearCachedAccessToken(token);
      token = await getAccessToken();
      page--;
      continue;
    }
    if (!res.ok) {
      const body = await res.text();
      // 403 with a scope error means the user didn't grant (or no longer grants) access.
      if (res.status === 403 && /SCOPE|PERMISSION_DENIED/i.test(body) && !/has not been used|is disabled/i.test(body)) {
        throw new GoogleHealthAuthError(NEEDS_PERMISSION);
      }
      throw new Error(`Google Health API error ${res.status} for ${path}: ${body.slice(0, 300)}`);
    }

    const json = await res.json();
    points.push(...(json.dataPoints ?? []));
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return points;
}

/** Google's Date objects look like {year, month, day}; turn one into YYYY-MM-DD. */
export function dateObjectToKey(date: unknown): string | null {
  if (typeof date === 'string') return date.slice(0, 10);
  if (date && typeof date === 'object') {
    const { year, month, day } = date as { year?: number; month?: number; day?: number };
    if (year && month && day) return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}

/**
 * The local calendar date a sleep ended on. Google gives the end time in UTC plus the
 * user's UTC offset at that moment (e.g. "-18000s"), so add the offset before taking the date.
 */
export function localEndDate(endTime: string, endUtcOffset?: string): string | null {
  const ms = Date.parse(endTime);
  if (Number.isNaN(ms)) return null;
  const offsetSeconds = endUtcOffset ? parseFloat(endUtcOffset) : 0;
  return new Date(ms + (Number.isFinite(offsetSeconds) ? offsetSeconds : 0) * 1000).toISOString().slice(0, 10);
}

/** Pure parser (unit tested): API responses -> one DayMetrics per date in the range. */
export function toDailyMetrics(
  start: string,
  end: string,
  sleepPoints: any[],
  restingHrPoints: any[],
  hrvPoints: any[],
): DayMetrics[] {
  const sleep = new Map<string, number>();
  for (const point of sleepPoints) {
    const s = point?.sleep;
    const minutes = Number(s?.summary?.minutesAsleep); // int64 values arrive as strings
    const date = s?.interval?.endTime ? localEndDate(s.interval.endTime, s.interval.endUtcOffset) : null;
    if (!date || !Number.isFinite(minutes)) continue;
    // A day can have more than one sleep (e.g. a nap); add them up like Fitbit does.
    sleep.set(date, (sleep.get(date) ?? 0) + minutes);
  }

  const restingHr = new Map<string, number>();
  for (const point of restingHrPoints) {
    const r = point?.dailyRestingHeartRate;
    const date = dateObjectToKey(r?.date);
    const bpm = Number(r?.beatsPerMinute);
    if (date && Number.isFinite(bpm) && bpm > 0) restingHr.set(date, bpm);
  }

  const hrv = new Map<string, number>();
  for (const point of hrvPoints) {
    const h = point?.dailyHeartRateVariability;
    const date = dateObjectToKey(h?.date);
    const ms = Number(h?.averageHeartRateVariabilityMilliseconds);
    if (date && Number.isFinite(ms) && ms > 0) hrv.set(date, Math.round(ms * 10) / 10);
  }

  return dateRange(start, end)
    .map((date) => ({
      date,
      sleepMin: sleep.has(date) ? Math.round(sleep.get(date)!) : null,
      restingHr: restingHr.get(date) ?? null,
      hrv: hrv.get(date) ?? null,
    }))
    .filter((d) => d.sleepMin != null || d.restingHr != null || d.hrv != null);
}

/** Fetches daily values for start..end (inclusive, YYYY-MM-DD). Throws GoogleHealthAuthError if not connected. */
export async function fetchDailyMetrics(start: string, end: string): Promise<DayMetrics[]> {
  const endExclusive = addDays(end, 1);
  // Filters use snake_case type names and only >= / < comparisons (closed-open ranges).
  // Sleep is filtered on its UTC end time, padded a day each side for time zones;
  // toDailyMetrics then keeps only the dates we asked for.
  const sleepFilter = `sleep.interval.end_time >= "${addDays(start, -1)}T00:00:00Z" AND sleep.interval.end_time < "${addDays(end, 2)}T00:00:00Z"`;
  const rhrFilter = `daily_resting_heart_rate.date >= "${start}" AND daily_resting_heart_rate.date < "${endExclusive}"`;
  const hrvFilter = `daily_heart_rate_variability.date >= "${start}" AND daily_heart_rate_variability.date < "${endExclusive}"`;

  // One at a time rather than in parallel, so a token refresh happens only once.
  // "reconcile" merges the copies of one night that several devices or apps recorded; adding up the
  // plain list would count that night more than once.
  const sleepPoints = await fetchDataPoints('sleep/dataPoints:reconcile', sleepFilter);
  const rhrPoints = await fetchDataPoints('daily-resting-heart-rate/dataPoints', rhrFilter);
  const hrvPoints = await fetchDataPoints('daily-heart-rate-variability/dataPoints', hrvFilter);

  if (__DEV__) {
    console.log(`Google Health: ${sleepPoints.length} sleep, ${rhrPoints.length} resting HR, ${hrvPoints.length} HRV points`);
  }
  return toDailyMetrics(start, end, sleepPoints, rhrPoints, hrvPoints);
}
