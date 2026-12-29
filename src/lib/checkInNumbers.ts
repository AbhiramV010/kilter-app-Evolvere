import { computeBaseline } from './baseline';
import { loadDays } from './data';
import { addDays, dateRange, todayKey } from './dates';
import { generateDemoDays } from './demoData';
import type { Baseline, DayMetrics, Profile } from './types';

/**
 * The numbers a check-in may send to Gemini: the 7 days up to the newest one, and the usual values
 * Today shows. Demo numbers are generated here rather than read back from storage, so real numbers
 * can never be sent as sample data.
 */
export async function loadCheckInNumbers(
  uid: string,
  { source, demoScenario }: Profile,
): Promise<{ last7: DayMetrics[]; baseline: Baseline }> {
  const today = todayKey();
  const days: DayMetrics[] =
    source === 'demo' ? generateDemoDays(demoScenario ?? 'exams', today) : await loadDays(uid, addDays(today, -40));
  const byDate = new Map(days.map((d) => [d.date, d]));
  const newest = days.at(-1)?.date ?? today;
  return {
    baseline: computeBaseline(days),
    last7: dateRange(addDays(newest, -6), newest).map(
      (date) => byDate.get(date) ?? { date, sleepMin: null, restingHr: null, hrv: null },
    ),
  };
}
