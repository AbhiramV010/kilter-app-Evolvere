// Runs the real data.ts against a small stand-in for Firestore that records each batch.

interface Doc {
  path: string;
  fields: Record<string, unknown>;
}
type Change = { path: string; fields?: Record<string, unknown> };

let mockStored: Doc[] = [];
let mockOnline = true;
let mockCanReconnect = false;
const mockBatches: Change[][] = [];

jest.mock('../src/lib/firebase', () => ({
  db: {},
  reconnect: async () => {
    if (mockCanReconnect) mockOnline = true;
  },
}));
jest.mock('firebase/firestore', () => {
  const path = (...parts: unknown[]) => parts.filter((p) => typeof p === 'string').join('/');
  return {
    collection: (_db: unknown, ...parts: string[]) => ({ path: path(...parts) }),
    doc: (parent: { path?: string }, ...parts: string[]) => ({ path: path(parent.path, ...(parts.length ? parts : ['new-id'])) }),
    query: (col: { path: string }, ...filters: object[]) => Object.assign({ path: col.path }, ...filters),
    where: (field: string, op: string, value: string) => ({ field, op, value }),
    orderBy: () => ({}),
    limit: () => ({}),
    serverTimestamp: () => 'now',
    getDocFromServer: async (ref: { path: string }) => {
      const found = mockStored.find((d) => d.path === ref.path);
      return { data: () => found?.fields };
    },
    getDocsFromServer: async (q: { path: string; field?: string; op?: string; value?: string }) => {
      if (!mockOnline) throw Object.assign(new Error('offline'), { code: 'unavailable' });
      const docs = mockStored
        .filter((d) => d.path.startsWith(`${q.path}/`))
        .filter((d) => !q.field || (q.op === '==' ? d.fields[q.field] === q.value : String(d.fields[q.field]) >= q.value!))
        .map((d) => ({ id: d.path.split('/').at(-1), ref: { path: d.path }, data: () => d.fields }));
      return { docs, empty: docs.length === 0 };
    },
    writeBatch: () => {
      const changes: Change[] = [];
      return {
        set: (ref: { path: string }, fields: Record<string, unknown>) => changes.push({ path: ref.path, fields }),
        delete: (ref: { path: string }) => changes.push({ path: ref.path }),
        commit: async () => void mockBatches.push(changes),
      };
    },
  };
});

import {
  deleteAllUserData,
  hasManualDays,
  replaceDays,
  saveCheckIn,
  saveFitbitDays,
  saveManualSleep,
  startManualEntry,
} from '../src/lib/data';
import { addDays, todayKey } from '../src/lib/dates';
import type { CheckIn, DataSource } from '../src/lib/types';

const today = todayKey();
const daysAgo = (n: number) => addDays(today, -n);
const stored = (date: string, source: DataSource, sleepMin = 400): Doc => ({
  path: `users/u1/days/${date}`,
  fields: { date, sleepMin, restingHr: 60, hrv: 50, source },
});
const day = (date: string, sleepMin: number | null = 450) => ({ date, sleepMin, restingHr: 62, hrv: 45 });
const change = (path: string) => mockBatches.flat().find((c) => c.path === path);

beforeEach(() => {
  mockStored = [];
  mockOnline = true;
  mockCanReconnect = false;
  mockBatches.length = 0;
});

describe('replaceDays', () => {
  it('adds the new days, removes the old ones and switches source in one batch', async () => {
    mockStored = [stored(daysAgo(40), 'google-health'), stored(daysAgo(1), 'google-health')];
    await replaceDays('u1', [day(daysAgo(1)), day(today)], 'demo', { demoScenario: 'steady' });

    expect(mockBatches).toHaveLength(1);
    expect(change(`users/u1/days/${daysAgo(40)}`)).toEqual({ path: `users/u1/days/${daysAgo(40)}` }); // deleted
    expect(change(`users/u1/days/${today}`)?.fields).toEqual({ ...day(today), source: 'demo' });
    expect(change('users/u1')?.fields).toMatchObject({
      source: 'demo',
      demoScenario: 'steady',
      baseline: { sleepMin: 450, restingHr: 62, hrv: 45 },
    });
  });

  it('keeps typed-in sleep when a Fitbit is connected', async () => {
    mockStored = [stored(daysAgo(40), 'manual'), stored(today, 'manual', 390)];
    await replaceDays('u1', [day(today, null)], 'google-health');

    expect(change(`users/u1/days/${daysAgo(40)}`)).toBeUndefined();
    expect(change(`users/u1/days/${today}`)?.fields).toMatchObject({ sleepMin: 390, restingHr: 62, source: 'manual' });
  });

  it('refuses an empty set, which would only delete', async () => {
    mockStored = [stored(today, 'google-health')];
    await expect(replaceDays('u1', [], 'google-health')).rejects.toThrow();
    expect(mockBatches).toHaveLength(0);
  });
});

describe('saving a Fitbit refresh', () => {
  const profile = (source: DataSource | null): Doc => ({ path: 'users/u1', fields: { source } });

  it('stores the days and the new usual values', async () => {
    mockStored = [profile('google-health')];
    await saveFitbitDays('u1', [day(today)]);
    expect(change(`users/u1/days/${today}`)?.fields).toEqual({ ...day(today), source: 'google-health' });
    expect(change('users/u1')?.fields).toMatchObject({ baseline: { sleepMin: 450, restingHr: 62, hrv: 45 } });
  });

  it.each([
    ['disconnected', [profile(null)]],
    ['switched to demo data', [profile('demo')]],
    ['deleted their data', []],
  ])('writes nothing if the user has %s meanwhile', async (_, docs) => {
    mockStored = docs;
    await saveFitbitDays('u1', [day(today)]);
    expect(mockBatches).toHaveLength(0);
  });
});

it('names each check-in by the time, so those from one day stay in order', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValueOnce(1_800_000_000_000).mockReturnValueOnce(1_800_000_060_000);
  const checkIn = { date: today, mood: 3 } as Omit<CheckIn, 'id'>;
  await saveCheckIn('u1', checkIn);
  await saveCheckIn('u1', checkIn);
  now.mockRestore();

  expect(mockBatches.flat().map((c) => c.path)).toEqual([
    'users/u1/checkins/1800000000000',
    'users/u1/checkins/1800000060000',
  ]);
});

it("saving typed-in sleep keeps that day's heart data", async () => {
  mockStored = [stored(today, 'google-health')];
  await saveManualSleep('u1', today, 420);
  expect(change(`users/u1/days/${today}`)?.fields).toEqual({ date: today, sleepMin: 420, restingHr: 60, hrv: 50, source: 'manual' });
});

it('starting manual entry removes demo days only', async () => {
  mockStored = [stored(daysAgo(1), 'demo'), stored(today, 'manual')];
  await startManualEntry('u1');
  expect(change(`users/u1/days/${daysAgo(1)}`)).toEqual({ path: `users/u1/days/${daysAgo(1)}` });
  expect(change(`users/u1/days/${today}`)).toBeUndefined();
});

describe('without a connection', () => {
  beforeEach(() => {
    mockOnline = false;
  });

  it('does not report that there is no typed-in sleep to lose', async () => {
    await expect(hasManualDays('u1')).rejects.toThrow();
  });

  it('connects again and retries, for when the phone is already back online', async () => {
    mockStored = [stored(today, 'manual')];
    mockCanReconnect = true;
    expect(await hasManualDays('u1')).toBe(true);
  });

  it('does not delete the profile while days and check-ins may still be stored', async () => {
    await expect(deleteAllUserData('u1')).rejects.toThrow();
    expect(mockBatches).toHaveLength(0);
  });
});

it('deleting removes every day and check-in, and the profile last', async () => {
  mockStored = [stored(today, 'manual'), { path: 'users/u1/checkins/c1', fields: {} }];
  await deleteAllUserData('u1');
  expect(mockBatches.flat()).toEqual([
    { path: `users/u1/days/${today}` },
    { path: 'users/u1/checkins/c1' },
    { path: 'users/u1' },
  ]);
});
