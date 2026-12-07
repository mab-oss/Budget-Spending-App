import { format, isSameDay, subDays } from 'date-fns';

import type { CategoryAmounts, SpendingEntry } from '@/types';
import { fromDateKey, toDateKey } from './periods';

export function sumAmounts(amounts: CategoryAmounts): number {
  return Object.values(amounts).reduce((sum, value) => sum + (value ?? 0), 0);
}

export function sumEntries(entries: SpendingEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.totalCents, 0);
}

export function entriesForDate(entries: SpendingEntry[], dateKey: string): SpendingEntry[] {
  return entries.filter((entry) => entry.dateKey === dateKey);
}

export function entriesInPeriod(
  entries: SpendingEntry[],
  startKey: string,
  endKey: string,
): SpendingEntry[] {
  return entries.filter((entry) => entry.dateKey >= startKey && entry.dateKey <= endKey);
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) {
    return false;
  }
  try {
    return toDateKey(fromDateKey(value)) === value;
  } catch {
    return false;
  }
}

/** "Today" / "Yesterday" / "Mon, Mar 5" (with year when not the current year). */
export function formatDayLabel(dateKey: string, now: Date = new Date()): string {
  const date = fromDateKey(dateKey);
  const today = startOfDayDate(now);
  if (isSameDay(date, today)) {
    return 'Today';
  }
  if (isSameDay(date, subDays(today, 1))) {
    return 'Yesterday';
  }
  const pattern = date.getFullYear() === today.getFullYear() ? 'EEE, MMM d' : 'MMM d, yyyy';
  return format(date, pattern);
}

function startOfDayDate(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function parseDateKeyOrDefault(value: string | string[] | undefined, now: Date): string {
  const raw = Array.isArray(value) ? value[0] : value;
  const todayKey = toDateKey(now);
  if (!raw || !isValidDateKey(raw)) {
    return todayKey;
  }
  if (raw > todayKey) {
    return todayKey;
  }
  return raw;
}
