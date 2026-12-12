import { apiRequest } from './api';
import { toDateKey } from './periods';

/** A savings goal as the backend sends it back. */
export interface SavingsGoal {
  id: string;
  title: string;
  targetCents: number;
  savedCents: number;
  /** YYYY-MM-DD, or null when the goal has no target date. */
  targetDate: string | null;
  /** 0-100, capped at 100 by the backend. */
  percent: number;
}

export interface SavingsInput {
  title: string;
  targetCents: number;
  /** YYYY-MM-DD */
  targetDate?: string;
}

/** The backend uses `today` so its day matches the user's device. */
function withToday(path: string): string {
  return `${path}?today=${toDateKey(new Date())}`;
}

function goalPath(id: string): string {
  return `/savings/${encodeURIComponent(id)}`;
}

export async function fetchSavings(): Promise<SavingsGoal[]> {
  return apiRequest<SavingsGoal[]>(withToday('/savings'));
}

export async function createSavingsGoal(input: SavingsInput): Promise<SavingsGoal> {
  return apiRequest<SavingsGoal>(withToday('/savings'), { method: 'POST', body: input });
}

/** Adds money to a goal, or takes it out when amountCents is negative. */
export async function addToSavingsGoal(id: string, amountCents: number): Promise<SavingsGoal> {
  return apiRequest<SavingsGoal>(withToday(`${goalPath(id)}/add`), {
    method: 'POST',
    body: { amountCents },
  });
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday(goalPath(id)), { method: 'DELETE' });
}
