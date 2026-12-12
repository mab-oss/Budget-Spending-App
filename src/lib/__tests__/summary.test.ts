import type { Checkin, CheckinStatus, PeriodType, SpendingEntry } from '@/types';

import type { BillPayment } from '../bills-api';
import { monthlySummary } from '../summary';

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
): Checkin {
  return {
    id: `checkin-${periodType}-${periodStart}-${status}`,
    periodStart,
    periodEnd: periodStart,
    periodType,
    budgetCents: 4000,
    spentCents: status === 'win' ? 3000 : 5000,
    status,
    createdAt: `${periodStart}T12:00:00.000Z`,
  };
}

function payment(paidOn: string, amountCents: number): BillPayment {
  return {
    id: `payment-${paidOn}-${amountCents}`,
    billId: 'bill',
    title: 'Rent',
    category: 'rent',
    amountCents,
    dueDate: paidOn,
    paidOn,
  };
}

function localDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0);
}

describe('monthlySummary', () => {
  it('adds up this month and last month, and counts logged days', () => {
    const today = localDate(2026, 12, 12);
    const summary = monthlySummary(
      [
        entry('2026-12-01', 1000),
        entry('2026-12-12', 2500),
        entry('2026-12-12', 500),
        entry('2026-11-30', 2000),
        entry('2026-11-01', 500),
        entry('2026-10-31', 9999),
      ],
      [],
      [],
      today,
    );

    expect(summary.spentThisMonthCents).toBe(4000);
    expect(summary.spentLastMonthCents).toBe(2500);
    expect(summary.spentDifferenceCents).toBe(1500);
    // Two entries on the same day still count as one logged day.
    expect(summary.daysLoggedThisMonth).toBe(2);
  });

  it('reports a negative difference when last month was higher', () => {
    const summary = monthlySummary(
      [entry('2026-12-01', 1000), entry('2026-11-01', 2500)],
      [],
      [],
      localDate(2026, 12, 12),
    );

    expect(summary.spentDifferenceCents).toBe(-1500);
  });

  it('handles a month boundary and leaves out the same month last year', () => {
    const today = localDate(2027, 1, 1);
    const summary = monthlySummary(
      [
        entry('2027-01-01', 800),
        entry('2026-12-31', 1200),
        entry('2026-01-15', 5000),
      ],
      [],
      [],
      today,
    );

    expect(summary.spentThisMonthCents).toBe(800);
    expect(summary.spentLastMonthCents).toBe(1200);
    expect(summary.spentDifferenceCents).toBe(-400);
    expect(summary.daysLoggedThisMonth).toBe(1);
  });

  it('counts daily wins in this month only', () => {
    const summary = monthlySummary(
      [],
      [
        checkin('2026-12-01', 'win'),
        checkin('2026-12-05', 'win'),
        checkin('2026-12-06', 'lose'),
        checkin('2026-11-30', 'win'),
        checkin('2027-01-01', 'win'),
      ],
      [],
      localDate(2026, 12, 12),
    );

    expect(summary.winsThisMonth).toBe(2);
  });

  it('counts weekly wins by period start', () => {
    const summary = monthlySummary(
      [],
      [
        checkin('2026-12-07', 'win', 'weekly'),
        checkin('2026-12-14', 'win', 'weekly'),
        checkin('2026-12-21', 'lose', 'weekly'),
        // Starts in November, even though the week ends in December.
        checkin('2026-11-30', 'win', 'weekly'),
      ],
      [],
      localDate(2026, 12, 12),
    );

    expect(summary.winsThisMonth).toBe(2);
  });

  it('adds up bill payments paid this month', () => {
    const summary = monthlySummary(
      [],
      [],
      [
        payment('2026-12-01', 1000),
        payment('2026-12-31', 500),
        payment('2026-11-30', 1000),
        payment('2025-12-12', 1000),
      ],
      localDate(2026, 12, 12),
    );

    expect(summary.billsPaidThisMonthCents).toBe(1500);
  });

  it('returns zeros when there is no data', () => {
    expect(monthlySummary([], [], [], localDate(2026, 12, 12))).toEqual({
      spentThisMonthCents: 0,
      spentLastMonthCents: 0,
      spentDifferenceCents: 0,
      daysLoggedThisMonth: 0,
      winsThisMonth: 0,
      billsPaidThisMonthCents: 0,
    });
  });
});
