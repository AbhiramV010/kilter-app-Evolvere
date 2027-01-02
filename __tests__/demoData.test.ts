import { computeUsual, evaluate, isDayOff, offMetrics } from '../src/lib/usual';
import { DEMO_DAYS, generateDemoDays } from '../src/lib/demoData';
import type { DemoScenario } from '../src/lib/types';

const END = '2026-12-20';
const SCENARIOS: DemoScenario[] = ['steady', 'exams', 'recovery'];

describe.each(SCENARIOS)('demo data: %s', (scenario) => {
  const days = generateDemoDays(scenario, END);

  it('makes 30 consecutive days ending on the given date', () => {
    expect(days).toHaveLength(DEMO_DAYS);
    expect(days[0].date).toBe('2026-11-21');
    expect(days[days.length - 1].date).toBe(END);
  });

  it('is centred on realistic values', () => {
    const usual = computeUsual(days);
    expect(usual.sleepMin).toBeGreaterThan(420);
    expect(usual.sleepMin).toBeLessThan(460);
    expect(usual.restingHr).toBeGreaterThanOrEqual(60);
    expect(usual.restingHr).toBeLessThanOrEqual(64);
    expect(usual.hrv).toBeGreaterThan(41);
    expect(usual.hrv).toBeLessThan(49);
  });

  it('is the same every time for the same date', () => {
    expect(generateDemoDays(scenario, END)).toEqual(days);
  });
});

/** Checks that exactly days[from..to) are off, each on all three metrics. */
function expectOffDays(scenario: DemoScenario, from: number, to: number) {
  const days = generateDemoDays(scenario, END);
  const { usual } = evaluate(days, END);
  days.forEach((day, i) => {
    if (i >= from && i < to) expect(offMetrics(day, usual)).toEqual(['sleepMin', 'restingHr', 'hrv']);
    else expect(isDayOff(day, usual)).toBe(false);
  });
}

describe('Steady month', () => {
  it('never flags and has no off days', () => {
    expect(evaluate(generateDemoDays('steady', END), END)).toMatchObject({ flagged: false, offStreak: 0 });
    expectOffDays('steady', 0, 0);
  });
});

describe('Exam crunch', () => {
  it('flags, with only the last 4 days off', () => {
    expect(evaluate(generateDemoDays('exams', END), END)).toMatchObject({ flagged: true, offStreak: 4 });
    expectOffDays('exams', 26, 30);
  });
});

describe('Bouncing back', () => {
  const days = generateDemoDays('recovery', END);

  it('has 5 off days followed by 5 usual days, and no current flag', () => {
    expect(evaluate(days, END)).toMatchObject({ flagged: false, offStreak: 0 });
    expectOffDays('recovery', 20, 25);
  });

  it('would have flagged during the off stretch', () => {
    expect(evaluate(days.slice(0, 25), days[24].date).flagged).toBe(true);
  });
});
