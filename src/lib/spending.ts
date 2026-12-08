import { format, isSameDay, subDays } from 'date-fns';

import type { CategoryAmounts, SpendingCategory, SpendingEntry } from '@/types';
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

export interface CategoryTotal {
  category: SpendingCategory;
  totalCents: number;
  percent: number;
}

/**
 * Totals per category for today and the 29 days before it, biggest first.
 * Categories with no spending are left out; percent is the category's share
 * of the 30-day total, rounded to a whole number.
 */
export function categoryTotalsLast30Days(
  entries: SpendingEntry[],
  today: Date,
): CategoryTotal[] {
  const endKey = toDateKey(today);
  const startKey = toDateKey(subDays(today, 29));
  const totals = new Map<SpendingCategory, number>();

  for (const entry of entries) {
    if (entry.dateKey < startKey || entry.dateKey > endKey) {
      continue;
    }
    for (const [category, amount] of Object.entries(entry.amounts) as [
      SpendingCategory,
      number | undefined,
    ][]) {
      if (!amount) {
        continue;
      }
      totals.set(category, (totals.get(category) ?? 0) + amount);
    }
  }

  const ranked = Array.from(totals.entries())
    .filter(([, totalCents]) => totalCents > 0)
    .sort((a, b) => b[1] - a[1]);
  const grandTotal = ranked.reduce((sum, [, totalCents]) => sum + totalCents, 0);

  return ranked.map(([category, totalCents]) => ({
    category,
    totalCents,
    percent: Math.round((totalCents / grandTotal) * 100),
  }));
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
