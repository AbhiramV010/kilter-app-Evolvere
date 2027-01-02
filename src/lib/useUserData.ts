// Loads the signed-in user's days and check-ins whenever a screen comes into focus.
// For Fitbit users it also pulls fresh numbers from Google Health (at most every 15 min).

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { THRESHOLDS } from '../config/thresholds';
import { fromServer, loadCheckIns, loadDays } from './data';
import { addDays, todayKey } from './dates';
import { GoogleHealthAuthError, GoogleHealthError } from './googleHealth';
import { useSession } from './session';
import { loadDemoData, refreshGoogleHealth } from './sync';
import type { CheckIn, DayMetrics } from './types';

const REFRESH_EVERY_MS = 15 * 60 * 1000;
// Outside the hook so switching tabs doesn't re-fetch, and per user because people can share a phone.
let lastRefresh = { uid: '', at: 0 };
const isRefreshDue = (uid: string) => lastRefresh.uid !== uid || Date.now() - lastRefresh.at > REFRESH_EVERY_MS;

// The 30 days History shows, and a full window for the usual values even if the newest day is a month old.
const LOOKBACK_DAYS = THRESHOLDS.windowDays + 35;

// One retry for both reads: with one each, reconnecting for the second would cut off the first.
const readStored = (uid: string) =>
  fromServer(() =>
    Promise.all([loadDays(uid, addDays(todayKey(), -LOOKBACK_DAYS)), loadCheckIns(uid, addDays(todayKey(), -35))]),
  );

export function useUserData({ syncGoogle = false }: { syncGoogle?: boolean } = {}) {
  const { user, profile } = useSession();
  const uid = user?.uid ?? null;
  const source = profile?.source ?? null;
  const scenario = profile?.demoScenario ?? 'exams'; // demo data saved before scenarios existed was closest to this one
  // Whose numbers these are and where they come from. When it changes, the old ones are hidden at once,
  // so that demo numbers never show up as the user's own.
  const key = `${uid}/${source}/${scenario}`;
  const [data, setData] = useState<{ key: string; days: DayMetrics[]; checkIns: CheckIn[] } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownKey = useRef('');
  const focused = useRef(false);
  const latestLoad = useRef(0);

  const load = useCallback(
    async (force = false) => {
      if (!uid) return;
      // Once a newer load starts, this one stops touching the screen.
      const thisLoad = ++latestLoad.current;
      const isLatest = () => thisLoad === latestLoad.current;
      const hasNumbers = () => shownKey.current === key;
      const show = ([days, checkIns]: [DayMetrics[], CheckIn[]]) => {
        if (!isLatest()) return;
        shownKey.current = key;
        setData({ key, days, checkIns });
      };

      setError(null);
      if (hasNumbers()) setRefreshing(true);
      try {
        let stored = await readStored(uid);
        const newest = stored[0].at(-1)?.date;
        // Keep demo data ending today, so each scenario looks the same whatever day the app is opened.
        if (syncGoogle && source === 'demo' && (!newest || newest < todayKey())) {
          await loadDemoData(uid, scenario);
          stored = await readStored(uid);
        }
        show(stored);

        // Google can be slow or down, so the stored numbers are already on screen by now.
        if (syncGoogle && source === 'google-health' && isLatest() && (force || isRefreshDue(uid))) {
          setRefreshing(true);
          await refreshGoogleHealth(uid);
          lastRefresh = { uid, at: Date.now() };
          show(await readStored(uid));
        }
      } catch (e) {
        if (!isLatest()) return;
        if (e instanceof GoogleHealthAuthError) {
          // Never pull someone out of another screen, such as a check-in they are writing.
          if (!focused.current) return;
          // Counts as a refresh, so "Go to Today" on Connect shows the stored numbers instead of bouncing back.
          lastRefresh = { uid, at: Date.now() };
          // Login expired (every 7 days in Google's testing mode): explain on the Connect screen.
          router.replace({ pathname: '/connect', params: { reason: 'expired' } });
          return;
        }
        if (__DEV__) console.warn('Loading data failed', e);
        setError(
          e instanceof GoogleHealthError
            ? e.message // already written for the user
            : hasNumbers()
              ? "Couldn't get your newest numbers. Pull down to try again."
              : "Couldn't load your data. Check your connection, then pull down to try again.",
        );
      } finally {
        if (isLatest()) setRefreshing(false);
      }
    },
    [uid, source, scenario, key, syncGoogle],
  );

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      load();
      // Reopening the app doesn't count as focus, and by then it may be the next day.
      const appState = AppState.addEventListener('change', (state) => {
        if (state === 'active') load();
      });
      return () => {
        focused.current = false;
        appState.remove();
      };
    }, [load]),
  );

  const current = data?.key === key ? data : null;
  return {
    days: current?.days ?? [],
    checkIns: current?.checkIns ?? [],
    loaded: !!current,
    loading: !current && !error,
    refreshing,
    error,
    reload: () => load(true),
  };
}
