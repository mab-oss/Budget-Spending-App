import type {
  CategoryAmounts,
  PeriodType,
  Settings,
  SpendingEntry,
} from '@/types';

import { apiRequest } from './api';
import { toDateKey } from './periods';

/** What the backend sends back for settings and spending. */
interface ApiSettings {
  periodType: PeriodType;
  budgetCents: number;
  currency: string;
  weekStartDay: number;
  trackingStart: string;
  onboardingComplete: boolean;
}

interface ApiSpendingEntry {
  dateKey: string;
  amounts: CategoryAmounts;
  totalCents: number;
}

/** The backend uses `today` so its day/week matches the user's device. */
function withToday(path: string): string {
  return `${path}?today=${toDateKey(new Date())}`;
}

export async function fetchSettings(): Promise<Settings | null> {
  return apiRequest<ApiSettings | null>(withToday('/settings'));
}

/** Replaces the settings, so every field is sent. */
export async function saveSettings(settings: Settings): Promise<Settings> {
  return apiRequest<ApiSettings>(withToday('/settings'), {
    method: 'PUT',
    body: {
      periodType: settings.periodType,
      budgetCents: settings.budgetCents,
      currency: settings.currency,
      weekStartDay: settings.weekStartDay,
    },
  });
}

export async function deleteSettings(): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday('/settings'), { method: 'DELETE' });
}

function toSpendingEntry(entry: ApiSpendingEntry): SpendingEntry {
  // The API has no id or timestamps, so the day itself identifies the entry.
  const now = new Date().toISOString();
  return {
    id: entry.dateKey,
    dateKey: entry.dateKey,
    amounts: entry.amounts,
    totalCents: entry.totalCents,
    createdAt: now,
    updatedAt: now,
  };
}

export async function fetchSpending(): Promise<SpendingEntry[]> {
  const entries = await apiRequest<ApiSpendingEntry[]>(withToday('/spending'));
  return entries
    .map(toSpendingEntry)
    .sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0));
}

export async function saveSpending(
  dateKey: string,
  amounts: CategoryAmounts,
): Promise<SpendingEntry> {
  const entry = await apiRequest<ApiSpendingEntry>(withToday(`/spending/${dateKey}`), {
    method: 'PUT',
    body: { amounts },
  });
  return toSpendingEntry(entry);
}

export async function deleteSpending(): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday('/spending'), { method: 'DELETE' });
}

/** What the backend sends back for "can I afford this?". */
export interface BudgetCheckResult {
  periodType: PeriodType;
  periodStart: string;
  periodEnd: string;
  budgetCents: number;
  spentCents: number;
  billsDueCents: number;
  leftToSpendCents: number;
  amountCents: number;
  leftAfterCents: number;
  withinBudget: boolean;
}

/** Answers "can I afford this?" without saving anything. */
export async function checkBudget(amountCents: number): Promise<BudgetCheckResult> {
  return apiRequest<BudgetCheckResult>(withToday('/budget/check'), {
    method: 'POST',
    body: { amountCents },
  });
}
