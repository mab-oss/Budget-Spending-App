import type { Checkin, Settings, SpendingEntry } from '@/types';

import { fromDateKey, getPeriodForDate } from './periods';

type WinSettings = Pick<Settings, 'periodType' | 'weekStartDay' | 'budgetCents'>;

interface SpendingPeriod {
  periodStart: string;
  periodEnd: string;
  spentCents: number;
  latestAt: string;
}

/**
 * Builds the win/loss history for the current budget from dated spending.
 *
 * Spending is grouped into the user's day or week periods. A period with
 * spending is a win when its total is at or under the current budget, and a
 * loss when it is over. Stored check-ins of the same period type are kept for
 * periods without spending so demo history survives; when a period has both,
 * the spending entries decide. The result is never saved.
 */
export function computeWinCheckins(
  spendingEntries: SpendingEntry[],
  storedCheckins: Checkin[],
  settings: WinSettings,
): Checkin[] {
  const { periodType, weekStartDay, budgetCents } = settings;

  const spendingByPeriod = new Map<string, SpendingPeriod>();
  for (const entry of spendingEntries) {
    const period = getPeriodForDate(fromDateKey(entry.dateKey), periodType, weekStartDay);
    const existing = spendingByPeriod.get(period.startKey);
    const entryAt = entry.updatedAt || entry.createdAt;
    if (existing) {
      existing.spentCents += entry.totalCents;
      if (entryAt > existing.latestAt) {
        existing.latestAt = entryAt;
      }
    } else {
      spendingByPeriod.set(period.startKey, {
        periodStart: period.startKey,
        periodEnd: period.endKey,
        spentCents: entry.totalCents,
        latestAt: entryAt,
      });
    }
  }

  const storedByPeriod = new Map<string, Checkin>();
  for (const checkin of storedCheckins) {
    if (checkin.periodType !== periodType || storedByPeriod.has(checkin.periodStart)) {
      continue;
    }
    storedByPeriod.set(checkin.periodStart, checkin);
  }

  const result: Checkin[] = [];
  for (const [periodStart, spending] of spendingByPeriod) {
    const stored = storedByPeriod.get(periodStart);
    result.push({
      id: stored?.id ?? `spending-${periodType}-${periodStart}`,
      periodStart,
      periodEnd: spending.periodEnd,
      periodType,
      budgetCents,
      spentCents: spending.spentCents,
      status: spending.spentCents <= budgetCents ? 'win' : 'lose',
      createdAt: stored?.createdAt ?? spending.latestAt,
    });
  }

  for (const [periodStart, checkin] of storedByPeriod) {
    if (!spendingByPeriod.has(periodStart)) {
      result.push(checkin);
    }
  }

  return result.sort((a, b) =>
    a.periodStart < b.periodStart ? 1 : a.periodStart > b.periodStart ? -1 : 0,
  );
}
