// Moves data into Firestore from either source: Google Health or the demo generator.

import { hasDemoDays, replaceDays, saveFitbitDays, updateUserDoc } from './data';
import { addDays, todayKey } from './dates';
import { generateDemoDays } from './demoData';
import { connectGoogleHealth, fetchDailyMetrics } from './googleHealth';
import type { DemoScenario } from './types';
import { withTimeout } from './withTimeout';

const INITIAL_IMPORT_DAYS = 35; // a full 28-day window plus a week of history
const REFRESH_DAYS = 7; // later refreshes re-read the last week (late-syncing devices fill in)
const REFRESH_LIMIT_MS = 90_000;

/**
 * Connect button: Google consent, then import recent history. Stored days are only replaced
 * once new ones have arrived. Returns the number of days imported.
 */
export async function connectAndImportGoogleHealth(uid: string): Promise<number> {
  await connectGoogleHealth();
  const end = todayKey();
  const days = await fetchDailyMetrics(addDays(end, -(INITIAL_IMPORT_DAYS - 1)), end);
  if (days.length > 0) {
    await replaceDays(uid, days, 'google-health');
  } else if (!(await hasDemoDays(uid))) {
    // Nothing to import yet, but Fitbit is connected. Skipped while demo days are stored,
    // because they would then be labelled as Fitbit data.
    await updateUserDoc(uid, { source: 'google-health' });
  }
  return days.length;
}

let running: { uid: string; refresh: Promise<void> } | null = null;

/**
 * Today screen: pull the last week again. Throws GoogleHealthAuthError if the login expired.
 * A call made while one is running shares it, because Google's sign-in library fails the first
 * of two overlapping requests.
 */
export function refreshGoogleHealth(uid: string): Promise<void> {
  if (running?.uid === uid) return running.refresh;
  const refresh: Promise<void> = withTimeout(importLastWeek(uid), REFRESH_LIMIT_MS).finally(() => {
    if (running?.refresh === refresh) running = null;
  });
  running = { uid, refresh };
  return refresh;
}

async function importLastWeek(uid: string): Promise<void> {
  const end = todayKey();
  const days = await fetchDailyMetrics(addDays(end, -(REFRESH_DAYS - 1)), end);
  if (days.length) await saveFitbitDays(uid, days);
}

/** Loads one of the made-up months, ending today. No Google login needed. */
export async function loadDemoData(uid: string, scenario: DemoScenario): Promise<void> {
  // The month's name is saved too, so that Today rebuilds the right one on a later day.
  await replaceDays(uid, generateDemoDays(scenario), 'demo', { demoScenario: scenario });
}
