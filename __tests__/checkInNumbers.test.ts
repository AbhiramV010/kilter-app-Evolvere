jest.mock('../src/lib/data', () => ({ loadDays: jest.fn() }));

import { computeUsual } from '../src/lib/usual';
import { loadCheckInNumbers } from '../src/lib/checkInNumbers';
import { loadDays } from '../src/lib/data';
import { addDays, todayKey } from '../src/lib/dates';
import { generateDemoDays } from '../src/lib/demoData';

const today = todayKey();

describe('numbers for a check-in', () => {
  beforeEach(() => jest.resetAllMocks());

  it('uses generated numbers for demo data, never what is stored', async () => {
    const { last7, usual } = await loadCheckInNumbers('u1', { source: 'demo', demoScenario: 'recovery' });
    const demo = generateDemoDays('recovery', today);
    expect(loadDays).not.toHaveBeenCalled();
    expect(last7).toEqual(demo.slice(-7));
    expect(usual).toEqual(computeUsual(demo));
  });

  it('fills missing days so there are always 7, ending on the newest one', async () => {
    const newest = addDays(today, -1);
    jest.mocked(loadDays).mockResolvedValue([{ date: newest, sleepMin: 400, restingHr: null, hrv: null, source: 'manual' }]);
    const { last7 } = await loadCheckInNumbers('u1', { source: 'manual' });
    expect(last7).toHaveLength(7);
    expect(last7[6]).toMatchObject({ date: newest, sleepMin: 400 });
    expect(last7[0]).toEqual({ date: addDays(newest, -6), sleepMin: null, restingHr: null, hrv: null });
  });

  it('gives 7 empty days ending today when nothing is stored yet', async () => {
    jest.mocked(loadDays).mockResolvedValue([]);
    const { last7, usual } = await loadCheckInNumbers('u1', { source: 'manual' });
    expect(last7.map((d) => d.date)).toEqual([-6, -5, -4, -3, -2, -1, 0].map((n) => addDays(today, n)));
    expect(last7.every((d) => d.sleepMin === null && d.restingHr === null && d.hrv === null)).toBe(true);
    expect(usual).toEqual({ sleepMin: null, restingHr: null, hrv: null });
  });
});
