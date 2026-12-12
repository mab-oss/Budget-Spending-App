import { apiRequest } from './api';
import { toDateKey } from './periods';

export type PaydayFrequency = 'weekly' | 'biweekly' | 'monthly';

/** A payday schedule as the backend sends it back. */
export interface Payday {
  frequency: PaydayFrequency;
  /** YYYY-MM-DD */
  nextPayday: string;
  /** YYYY-MM-DD of the payday before nextPayday. */
  lastPayday: string;
  /** 0 means payday is today. */
  daysUntil: number;
  /** Days between lastPayday and nextPayday. */
  periodDays: number;
}

export interface PaydayInput {
  frequency: PaydayFrequency;
  /** YYYY-MM-DD */
  nextPayday: string;
}

/** The backend uses `today` so its day matches the user's device. */
function withToday(path: string): string {
  return `${path}?today=${toDateKey(new Date())}`;
}

export async function fetchPayday(): Promise<Payday | null> {
  return apiRequest<Payday | null>(withToday('/payday'));
}

export async function savePayday(input: PaydayInput): Promise<Payday> {
  return apiRequest<Payday>(withToday('/payday'), { method: 'PUT', body: input });
}

export async function deletePayday(): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday('/payday'), { method: 'DELETE' });
}
