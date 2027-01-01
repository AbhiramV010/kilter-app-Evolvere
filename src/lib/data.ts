// Firestore reads and writes, kept in one place so screens stay simple.
// Only daily summaries are stored; raw heart rate samples never reach Firestore.
//
// Without a connection Firestore doesn't fail by itself. A plain read answers from the phone's
// cache, which is usually empty, and a write waits in silence. What gets deleted here depends on
// what is stored, so every read asks the server and every write has a time limit.

import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { SEED_RESOURCES } from '../config/resources';
import { computeUsual } from './usual';
import { consentScope } from './consent';
import { addDays, todayKey } from './dates';
import { db, reconnect } from './firebase';
import { keepManualSleep, type StoredDay } from './manualSleep';
import type { CheckIn, DataSource, DayMetrics, Profile, Resource } from './types';
import { withTimeout } from './withTimeout';

const BATCH_LIMIT = 450; // Firestore allows 500 writes per batch; stay under it.
const WRITE_LIMIT_MS = 10_000;
const RESOURCES_LIMIT_MS = 4_000;
const USUAL_DAYS = 35; // covers the 28-day window, even if the newest day is a week old

const userDoc = (uid: string) => doc(db, 'users', uid);
const daysCol = (uid: string) => collection(db, 'users', uid, 'days');
const checkinsCol = (uid: string) => collection(db, 'users', uid, 'checkins');

/** One document to save (merged with what is there), or to delete when there is no `data`. */
interface Change {
  ref: DocumentReference;
  data?: DocumentData;
}

/**
 * Applies changes in order. Up to BATCH_LIMIT of them (over a year of days) happen together or
 * not at all, so a lost connection can't leave a data source half switched.
 */
async function commit(changes: Change[]): Promise<void> {
  for (let i = 0; i < changes.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const { ref, data } of changes.slice(i, i + BATCH_LIMIT)) {
      if (data) batch.set(ref, data, { merge: true });
      else batch.delete(ref);
    }
    await withTimeout(batch.commit(), WRITE_LIMIT_MS);
  }
}

const profileChange = (uid: string, fields: Partial<Profile>): Change => ({
  ref: userDoc(uid),
  data: { ...fields, updatedAt: serverTimestamp() },
});

const dayChange = (uid: string, { date, sleepMin, restingHr, hrv, source }: StoredDay): Change => ({
  ref: doc(daysCol(uid), date),
  data: { date, sleepMin, restingHr, hrv, source },
});

export function updateUserDoc(uid: string, fields: Partial<Profile>): Promise<void> {
  return commit([profileChange(uid, fields)]);
}

export function recordConsent(uid: string, isAdult: boolean): Promise<void> {
  return updateUserDoc(uid, { consentedAt: serverTimestamp(), isAdult, consentScope: consentScope() });
}

/**
 * Runs a read. If Firestore says it is offline, connects again and runs it once more, because it
 * goes on refusing reads for a while after the phone is back online.
 */
export async function fromServer<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (e) {
    if ((e as { code?: string }).code !== 'unavailable') throw e;
    await reconnect();
    return read();
  }
}

function toDay(d: QueryDocumentSnapshot): StoredDay {
  const { sleepMin = null, restingHr = null, hrv = null, source } = d.data();
  return { date: d.id, sleepMin, restingHr, hrv, source };
}

/** Days from `sinceDate` (inclusive) onwards, oldest first. */
export async function loadDays(uid: string, sinceDate: string): Promise<StoredDay[]> {
  // Document IDs are YYYY-MM-DD, but we also store `date` as a field so it can be queried.
  const snap = await getDocsFromServer(query(daysCol(uid), where('date', '>=', sinceDate), orderBy('date')));
  return snap.docs.map(toDay);
}

const loadAllDays = async (uid: string) => (await fromServer(() => getDocsFromServer(daysCol(uid)))).docs.map(toDay);

const loadDaysForUsual = (uid: string) => fromServer(() => loadDays(uid, addDays(todayKey(), -USUAL_DAYS)));

const isManual = (day: StoredDay) => day.source === 'manual';

/** Adds or updates Fitbit days and the usual values. */
export async function saveFitbitDays(uid: string, imported: DayMetrics[]): Promise<void> {
  // Google can take a while to answer. Meanwhile the user may have disconnected, switched or deleted their data.
  const profile = (await getDocFromServer(userDoc(uid))).data() as Profile | undefined;
  if (profile?.source !== 'google-health') return;
  const stored = await loadDaysForUsual(uid);
  const days = keepManualSleep(imported, stored.filter(isManual));
  await commit([
    ...days.map((day) => dayChange(uid, day)),
    profileChange(uid, { baseline: computeUsual([...stored, ...days]) }),
  ]);
}

/**
 * Replaces all stored days with a new set (used when switching data source).
 * An empty set is refused: it would only delete.
 */
export async function replaceDays(
  uid: string,
  days: DayMetrics[],
  source: DataSource,
  otherFields: Partial<Profile> = {},
): Promise<void> {
  if (days.length === 0) throw new Error('replaceDays needs at least one day');
  const stored = await loadAllDays(uid);
  // Sleep the user typed in can't be fetched again, so a Fitbit import never removes it.
  const typedIn = source === 'google-health' ? stored.filter(isManual) : [];
  const added: StoredDay[] =
    source === 'google-health' ? keepManualSleep(days, typedIn) : days.map((day) => ({ ...day, source }));

  const newDates = new Set(days.map((d) => d.date));
  const kept = typedIn.filter((d) => !newDates.has(d.date));
  const keptDates = new Set(kept.map((d) => d.date));
  const removed = stored.filter((d) => !newDates.has(d.date) && !keptDates.has(d.date));

  await commit([
    ...added.map((day) => dayChange(uid, day)),
    ...removed.map((day) => ({ ref: doc(daysCol(uid), day.date) })),
    profileChange(uid, { ...otherFields, source, baseline: computeUsual([...kept, ...added]) }),
  ]);
}

/** Switches to typed-in sleep. Real days are kept; made-up ones are removed. */
export async function startManualEntry(uid: string): Promise<void> {
  const stored = await loadAllDays(uid);
  const isDemo = (day: StoredDay) => day.source === 'demo';
  await commit([
    ...stored.filter(isDemo).map((day) => ({ ref: doc(daysCol(uid), day.date) })),
    profileChange(uid, { source: 'manual', baseline: computeUsual(stored.filter((day) => !isDemo(day))) }),
  ]);
}

/** Saves one night's typed-in sleep, leaving any heart data already stored for that day. */
export async function saveManualSleep(uid: string, date: string, sleepMin: number): Promise<void> {
  const stored = await loadDaysForUsual(uid);
  const existing = stored.find((d) => d.date === date) ?? { date, restingHr: null, hrv: null };
  const day: StoredDay = { ...existing, sleepMin, source: 'manual' };
  await commit([dayChange(uid, day), profileChange(uid, { baseline: computeUsual([...stored, day]) })]);
}

const hasDaysFrom = async (uid: string, source: DataSource) =>
  !(await fromServer(() => getDocsFromServer(query(daysCol(uid), where('source', '==', source), limit(1))))).empty;

/** True when made-up days are stored, which must never be shown as the user's own. */
export const hasDemoDays = (uid: string) => hasDaysFrom(uid, 'demo');

/** True when typed-in sleep is stored, which can't be fetched again once it's gone. */
export const hasManualDays = (uid: string) => hasDaysFrom(uid, 'manual');

export async function loadCheckIns(uid: string, sinceDate: string): Promise<CheckIn[]> {
  const snap = await getDocsFromServer(
    query(checkinsCol(uid), where('date', '>=', sinceDate), orderBy('date', 'desc'), limit(100)),
  );
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CheckIn, 'id'>) }));
}

/**
 * The document ID is the time of saving. loadCheckIns sorts by date, and Firestore puts check-ins
 * from the same date in ID order, so they come out newest first without another field.
 */
export function saveCheckIn(uid: string, checkIn: Omit<CheckIn, 'id'>): Promise<void> {
  return commit([{ ref: doc(checkinsCol(uid), String(Date.now())), data: checkIn }]);
}

const isUsable = ({ title, url }: Resource) =>
  typeof title === 'string' && typeof url === 'string' && url.startsWith('https://');

/** The resource list from Firestore, or the bundled list if that is empty, broken or slow to arrive. */
export async function loadResources(): Promise<Resource[]> {
  try {
    const snap = await withTimeout(getDocsFromServer(collection(db, 'resources')), RESOURCES_LIMIT_MS);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Resource, 'id'>) })).filter(isUsable);
    if (list.length > 0) return list;
  } catch (e) {
    if (__DEV__) console.warn('Could not load resources from Firestore, using bundled list', e);
  }
  return SEED_RESOURCES;
}

/** Deletes users/{uid} and everything under it. */
export async function deleteAllUserData(uid: string): Promise<void> {
  const days = await getDocsFromServer(daysCol(uid));
  const checkIns = await getDocsFromServer(checkinsCol(uid));
  // The profile goes last, so that after a failure part-way the user can still get back here.
  await commit([...days.docs.map(({ ref }) => ({ ref })), ...checkIns.docs.map(({ ref }) => ({ ref })), { ref: userDoc(uid) }]);
}
