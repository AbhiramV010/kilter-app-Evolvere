jest.mock('../src/lib/data', () => ({ loadDays: jest.fn() }));

import { computeBaseline } from '../src/lib/baseline';
import { loadCheckInNumbers } from '../src/lib/checkInNumbers';
import { loadDays } from '../src/lib/data';
import { addDays, todayKey } from '../src/lib/dates';
import { generateDemoDays } from '../src/lib/demoData';

const today = todayKey();

describe('numbers for a check-in', () => {
  beforeEach(() => jest.resetAllMocks());

  it('uses generated numbers for demo data, never what is stored', async () => {
    const { last7, baseline } = await loadCheckInNumbers('u1', { source: 'demo', demoScenario: 'recovery' });
    const demo = generateDemoDays('recovery', today);
    expect(loadDays).not.toHaveBeenCalled();
    expect(last7).toEqual(demo.slice(-7));
    expect(baseline).toEqual(computeBaseline(demo));
  });

  it('fills missing days so there are always 7, ending on the newest one', async () => {
    const newest = addDays(today, -1);
    jest.mocked(loadDays).mockResolvedValue([{ date: newest, sleepMin: 400, restingHr: null, hrv: null, source: 'manual' }]);
    const { last7 } = await loadCheckInNumbers('u1', { source: 'manual' });
    expect(last7).toHaveLength(7);
    expect(last7[6]).toMatchObject({ date: newest, sleepMin: 400 });
    expect(last7[0]).toEqual({ date: addDays(newest, -6), sleepMin: null, restingHr: null, hrv: null });
  });
});
