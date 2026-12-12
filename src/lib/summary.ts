import { subMonths } from 'date-fns';

import type { Checkin, SpendingEntry } from '@/types';
import type { BillPayment } from './bills-api';
import { toDateKey } from './periods';

export interface MonthlySummary {
  spentThisMonthCents: number;
  spentLastMonthCents: number;
  /** This month minus last month. Negative means less was spent. */
  spentDifferenceCents: number;
  daysLoggedThisMonth: number;
  winsThisMonth: number;
  billsPaidThisMonthCents: number;
}

/**
 * Totals for the month today is in: spending, logged days, winning check-ins
 * and bill payments. Weeks count as wins for weekly budgets because each
 * check-in is one period; the caller labels the count by period type.
 */
export function monthlySummary(
  entries: SpendingEntry[],
  checkins: Checkin[],
  payments: BillPayment[],
  today: Date,
): MonthlySummary {
  const monthKey = toDateKey(today).slice(0, 7);
  const lastMonthKey = toDateKey(subMonths(today, 1)).slice(0, 7);

  let spentThisMonthCents = 0;
  let spentLastMonthCents = 0;
  const loggedDays = new Set<string>();

  for (const entry of entries) {
    const entryMonth = entry.dateKey.slice(0, 7);
    if (entryMonth === monthKey) {
      spentThisMonthCents += entry.totalCents;
      loggedDays.add(entry.dateKey);
    } else if (entryMonth === lastMonthKey) {
      spentLastMonthCents += entry.totalCents;
    }
  }

  const winsThisMonth = checkins.filter(
    (checkin) =>
      checkin.status === 'win' && checkin.periodStart.slice(0, 7) === monthKey,
  ).length;

  const billsPaidThisMonthCents = payments.reduce(
    (sum, payment) =>
      payment.paidOn.slice(0, 7) === monthKey ? sum + payment.amountCents : sum,
    0,
  );

  return {
    spentThisMonthCents,
    spentLastMonthCents,
    spentDifferenceCents: spentThisMonthCents - spentLastMonthCents,
    daysLoggedThisMonth: loggedDays.size,
    winsThisMonth,
    billsPaidThisMonthCents,
  };
}
