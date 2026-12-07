import { computeLoggingStreak } from '@/lib/daily-streak';
import type { SpendingEntry } from '@/types';

function entry(dateKey: string, totalCents = 1000): SpendingEntry {
  return {
    id: `entry-${dateKey}`,
    dateKey,
    amounts: { groceries: totalCents },
    totalCents,
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
  };
}

describe('computeLoggingStreak', () => {
  const now = new Date('2026-06-15T12:00:00');

  it('returns zeros when there are no entries', () => {
    expect(computeLoggingStreak([], now)).toEqual({
      current: 0,
      best: 0,
      currentStartKey: null,
    });
  });

  it('counts a single day logged today', () => {
    const result = computeLoggingStreak([entry('2026-06-15')], now);
    expect(result.current).toBe(1);
    expect(result.best).toBe(1);
    expect(result.currentStartKey).toBe('2026-06-15');
  });

  it('counts three consecutive days including today', () => {
    const result = computeLoggingStreak(
      [entry('2026-06-15'), entry('2026-06-14'), entry('2026-06-13')],
      now,
    );
    expect(result.current).toBe(3);
    expect(result.best).toBe(3);
    expect(result.currentStartKey).toBe('2026-06-13');
  });

  it('counts a calendar day once even with several saves that day', () => {
    const result = computeLoggingStreak(
      [entry('2026-06-15', 500), entry('2026-06-15', 1500), entry('2026-06-15', 2500)],
      now,
    );
    expect(result.current).toBe(1);
    expect(result.best).toBe(1);
  });

  it('does not break the streak when today is not logged yet', () => {
    const result = computeLoggingStreak([entry('2026-06-14'), entry('2026-06-13')], now);
    expect(result.current).toBe(2);
    expect(result.currentStartKey).toBe('2026-06-13');
  });

  it('breaks the streak after a missed day', () => {
    const result = computeLoggingStreak(
      [
        entry('2026-06-15'),
        entry('2026-06-13'),
        entry('2026-06-12'),
        entry('2026-06-11'),
      ],
      now,
    );
    expect(result.current).toBe(1);
    expect(result.best).toBe(3);
  });

  it('returns zero current streak when the last log was more than a day ago', () => {
    const result = computeLoggingStreak([entry('2026-06-10'), entry('2026-06-09')], now);
    expect(result.current).toBe(0);
    expect(result.currentStartKey).toBeNull();
    expect(result.best).toBe(2);
  });

  it('keeps the best streak from an earlier run', () => {
    const result = computeLoggingStreak(
      [
        entry('2026-06-15'),
        entry('2026-06-05'),
        entry('2026-06-04'),
        entry('2026-06-03'),
        entry('2026-06-02'),
        entry('2026-06-01'),
      ],
      now,
    );
    expect(result.current).toBe(1);
    expect(result.best).toBe(5);
  });

  it('does not earn streak credit from editing an old entry', () => {
    const before = computeLoggingStreak([entry('2026-06-12')], now);
    expect(before.current).toBe(0);

    const edited = computeLoggingStreak([entry('2026-06-12', 9999)], now);
    expect(edited.current).toBe(0);
    expect(edited.best).toBe(1);
  });
});
