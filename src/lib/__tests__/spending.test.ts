import {
  categoryTotalsLast30Days,
  entriesForDate,
  entriesInPeriod,
  formatDayLabel,
  isValidDateKey,
  parseDateKeyOrDefault,
  sumAmounts,
  sumEntries,
} from '@/lib/spending';
import type { CategoryAmounts, SpendingEntry } from '@/types';

function entry(dateKey: string, totalCents: number): SpendingEntry {
  return {
    id: `entry-${dateKey}`,
    dateKey,
    amounts: { groceries: totalCents },
    totalCents,
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
  };
}

let entrySequence = 0;

function entryWithAmounts(dateKey: string, amounts: CategoryAmounts): SpendingEntry {
  entrySequence += 1;
  return {
    id: `entry-${entrySequence}`,
    dateKey,
    amounts,
    totalCents: Object.values(amounts).reduce((sum, value) => sum + (value ?? 0), 0),
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
  };
}

describe('spending helpers', () => {
  it('sums category amounts', () => {
    expect(sumAmounts({})).toBe(0);
    expect(sumAmounts({ groceries: 1500, rent: 120000 })).toBe(121500);
    expect(sumAmounts({ groceries: 1500, other: undefined })).toBe(1500);
  });

  it('sums entry totals', () => {
    const entries = [entry('2026-06-15', 1000), entry('2026-06-14', 2500)];
    expect(sumEntries(entries)).toBe(3500);
    expect(sumEntries([])).toBe(0);
  });

  it('filters entries by date and period', () => {
    const entries = [
      entry('2026-06-15', 1000),
      entry('2026-06-14', 2000),
      entry('2026-06-07', 3000),
    ];
    expect(entriesForDate(entries, '2026-06-14')).toHaveLength(1);
    expect(entriesForDate(entries, '2026-06-13')).toHaveLength(0);
    const week = entriesInPeriod(entries, '2026-06-14', '2026-06-20');
    expect(week).toHaveLength(2);
    expect(sumEntries(week)).toBe(3000);
  });

  it('validates date keys', () => {
    expect(isValidDateKey('2026-06-15')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('15/06/2026')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
  });

  it('labels days relative to today', () => {
    const now = new Date('2026-06-15T12:00:00');
    expect(formatDayLabel('2026-06-15', now)).toBe('Today');
    expect(formatDayLabel('2026-06-14', now)).toBe('Yesterday');
    expect(formatDayLabel('2026-06-12', now)).toBe('Fri, Jun 12');
    expect(formatDayLabel('2025-06-12', now)).toBe('Jun 12, 2025');
  });

  it('defaults invalid or future dates to today', () => {
    const now = new Date('2026-06-15T12:00:00');
    expect(parseDateKeyOrDefault(undefined, now)).toBe('2026-06-15');
    expect(parseDateKeyOrDefault('not-a-date', now)).toBe('2026-06-15');
    expect(parseDateKeyOrDefault('2026-06-20', now)).toBe('2026-06-15');
    expect(parseDateKeyOrDefault('2026-06-10', now)).toBe('2026-06-10');
    expect(parseDateKeyOrDefault(['2026-06-10', '2026-06-11'], now)).toBe('2026-06-10');
  });
});

describe('categoryTotalsLast30Days', () => {
  const today = new Date('2026-06-30T12:00:00');

  it('adds up the same category over several days', () => {
    const totals = categoryTotalsLast30Days(
      [
        entryWithAmounts('2026-06-30', { groceries: 1000 }),
        entryWithAmounts('2026-06-29', { groceries: 2500 }),
        entryWithAmounts('2026-06-01', { groceries: 500 }),
      ],
      today,
    );

    expect(totals).toEqual([{ category: 'groceries', totalCents: 4000, percent: 100 }]);
  });

  it('sorts categories biggest first and includes each percent of the total', () => {
    const totals = categoryTotalsLast30Days(
      [entryWithAmounts('2026-06-30', { groceries: 3000, rent: 6000 })],
      today,
    );

    expect(totals.map((item) => item.category)).toEqual(['rent', 'groceries']);
    expect(totals.map((item) => item.percent)).toEqual([67, 33]);
  });

  it('skips categories with $0', () => {
    const totals = categoryTotalsLast30Days(
      [entryWithAmounts('2026-06-30', { groceries: 1000, shopping: 0 })],
      today,
    );

    expect(totals).toEqual([{ category: 'groceries', totalCents: 1000, percent: 100 }]);
  });

  it('counts 29 days ago but not 30 days ago', () => {
    const totals = categoryTotalsLast30Days(
      [
        entryWithAmounts('2026-06-01', { groceries: 500 }),
        entryWithAmounts('2026-05-31', { rent: 9000 }),
      ],
      today,
    );

    expect(totals).toEqual([{ category: 'groceries', totalCents: 500, percent: 100 }]);
  });

  it('returns nothing when there is no spending', () => {
    expect(categoryTotalsLast30Days([], today)).toEqual([]);
    expect(
      categoryTotalsLast30Days([entryWithAmounts('2026-05-31', { rent: 1000 })], today),
    ).toEqual([]);
  });
});
