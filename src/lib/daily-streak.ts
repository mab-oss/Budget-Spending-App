import { differenceInCalendarDays, subDays } from 'date-fns';

import type { SpendingEntry } from '@/types';
import { fromDateKey, toDateKey } from './periods';

export interface LoggingStreakSummary {
  current: number;
  best: number;
  currentStartKey: string | null;
}

export const EMPTY_LOGGING_STREAK: LoggingStreakSummary = {
  current: 0,
  best: 0,
  currentStartKey: null,
};

/**
 * Computes the consecutive-day logging streak from spending entries.
 * A calendar day counts once (device local date) no matter how many
 * saves happened that day. A missed past day breaks the streak; an
 * unlogged today does not. Editing old entries never creates new
 * logged days, so it cannot earn streak credit.
 */
export function computeLoggingStreak(
  entries: SpendingEntry[],
  now: Date,
): LoggingStreakSummary {
  const loggedDays = new Set(entries.map((entry) => entry.dateKey));
  if (loggedDays.size === 0) {
    return { ...EMPTY_LOGGING_STREAK };
  }

  const todayKey = toDateKey(now);
  const yesterdayKey = toDateKey(subDays(now, 1));

  let current = 0;
  let anchor: Date | null = null;
  if (loggedDays.has(todayKey)) {
    anchor = now;
  } else if (loggedDays.has(yesterdayKey)) {
    anchor = subDays(now, 1);
  }
  if (anchor) {
    let cursor = anchor;
    while (loggedDays.has(toDateKey(cursor))) {
      current += 1;
      cursor = subDays(cursor, 1);
    }
  }

  const sortedKeys = Array.from(loggedDays).sort();
  let best = 0;
  let run = 0;
  let previous: Date | null = null;
  for (const key of sortedKeys) {
    const date = fromDateKey(key);
    if (previous && differenceInCalendarDays(date, previous) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) {
      best = run;
    }
    previous = date;
  }

  const currentStartKey =
    current > 0 && anchor ? toDateKey(subDays(anchor, current - 1)) : null;

  return { current, best, currentStartKey };
}
