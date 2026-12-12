import type {
  Checkin,
  CheckinStatus,
  PeriodType,
  Settings,
  SpendingEntry,
} from '@/types';

import { computeStreakSummary } from '../streak';
import { computeWinCheckins } from '../wins';

function settings(overrides: Partial<Settings> = {}): Settings {
  return {
    periodType: 'daily',
    budgetCents: 4000,
    currency: 'USD',
    weekStartDay: 0,
    trackingStart: '2026-01-01',
    onboardingComplete: true,
    ...overrides,
  };
}

function entry(dateKey: string, totalCents: number): SpendingEntry {
  return {
    id: `entry-${dateKey}-${totalCents}`,
    dateKey,
    amounts: { groceries: totalCents },
    totalCents,
    createdAt: `${dateKey}T12:00:00.000Z`,
    updatedAt: `${dateKey}T12:00:00.000Z`,
  };
}

function checkin(
  periodStart: string,
  status: CheckinStatus,
  periodType: PeriodType = 'daily',
  spentCents = status === 'win' ? 3000 : 5000,
): Checkin {
  return {
    id: `stored-${periodType}-${periodStart}`,
    periodStart,
    periodEnd: periodStart,
    periodType,
    budgetCents: 4000,
    spentCents,
    status,
    createdAt: `${periodStart}T12:00:00.000Z`,
  };
}

function localDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0);
}

describe('computeWinCheckins', () => {
  it('marks a period under budget as a win', () => {
    const result = computeWinCheckins([entry('2026-01-10', 3999)], [], settings());
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      periodStart: '2026-01-10',
      budgetCents: 4000,
      spentCents: 3999,
      status: 'win',
    });
  });

  it('marks a period exactly on budget as a win', () => {
    const result = computeWinCheckins([entry('2026-01-10', 4000)], [], settings());
    expect(result[0]).toMatchObject({ spentCents: 4000, status: 'win' });
  });

  it('marks a period over budget as a loss', () => {
    const result = computeWinCheckins([entry('2026-01-10', 4001)], [], settings());
    expect(result[0]).toMatchObject({ spentCents: 4001, status: 'lose' });
  });

  it('ends the win streak on a missed day', () => {
    const entries = [
      entry('2026-01-08', 1000),
      entry('2026-01-09', 1000),
      entry('2026-01-10', 1000),
      entry('2026-01-12', 1000),
    ];
    const checkins = computeWinCheckins(entries, [], settings());
    expect(
      computeStreakSummary(checkins, 'daily', 0, localDate(2026, 1, 12), '2026-01-08'),
    ).toEqual({ current: 1, best: 3 });
  });

  it('adds several days of spending into one weekly period', () => {
    const weekly = settings({ periodType: 'weekly', budgetCents: 10000 });
    const result = computeWinCheckins(
      [
        entry('2026-01-05', 3000),
        entry('2026-01-06', 4000),
        entry('2026-01-07', 2000),
        entry('2026-01-12', 10001),
      ],
      [],
      weekly,
    );
    expect(result).toHaveLength(2);
    expect(result.find((item) => item.periodStart === '2026-01-04')).toMatchObject({
      periodEnd: '2026-01-10',
      spentCents: 9000,
      status: 'win',
    });
    expect(result.find((item) => item.periodStart === '2026-01-11')).toMatchObject({
      spentCents: 10001,
      status: 'lose',
    });
  });

  it('keeps stored check-ins for periods without spending', () => {
    const stored = [checkin('2026-01-08', 'win'), checkin('2026-01-09', 'lose')];
    const result = computeWinCheckins([entry('2026-01-10', 1000)], stored, settings());
    expect(result.map((item) => item.periodStart)).toEqual([
      '2026-01-10',
      '2026-01-09',
      '2026-01-08',
    ]);
    expect(result.find((item) => item.periodStart === '2026-01-08')).toBe(stored[0]);
    expect(result.find((item) => item.periodStart === '2026-01-09')).toBe(stored[1]);
  });

  it('lets spending replace a stored check-in for the same period', () => {
    const stored = checkin('2026-01-10', 'win', 'daily', 1000);
    const result = computeWinCheckins([entry('2026-01-10', 5000)], [stored], settings());
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: stored.id,
      periodStart: '2026-01-10',
      budgetCents: 4000,
      spentCents: 5000,
      status: 'lose',
    });
  });

  it('ignores stored check-ins from another period type', () => {
    const stored = [checkin('2026-01-04', 'win', 'weekly')];
    const result = computeWinCheckins(
      [entry('2026-01-10', 1000)],
      stored,
      settings({ periodType: 'daily' }),
    );
    expect(result).toHaveLength(1);
    expect(result[0].periodType).toBe('daily');
  });
});
