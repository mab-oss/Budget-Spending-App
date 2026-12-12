import type { SpendingCategory } from '@/types';

import { apiRequest } from './api';
import { toDateKey } from './periods';

export type LimitPeriod = 'weekly' | 'monthly';

export type LimitStatus = 'ok' | 'close' | 'over';

/** A category limit as the backend sends it back, with this period's spending. */
export interface CategoryLimit {
  category: SpendingCategory;
  period: LimitPeriod;
  limitCents: number;
  spentCents: number;
  /** Negative when the spending is over the limit. */
  leftCents: number;
  /** 0-100 or more; rounded by the backend. */
  percent: number;
  status: LimitStatus;
  /** YYYY-MM-DD */
  start: string;
  /** YYYY-MM-DD */
  end: string;
}

export interface LimitInput {
  limitCents: number;
  period: LimitPeriod;
}

/** The backend uses `today` so its day matches the user's device. */
function withToday(path: string): string {
  return `${path}?today=${toDateKey(new Date())}`;
}

function limitPath(category: SpendingCategory): string {
  return `/limits/${encodeURIComponent(category)}`;
}

export async function fetchLimits(): Promise<CategoryLimit[]> {
  return apiRequest<CategoryLimit[]>(withToday('/limits'));
}

/** Adds a limit, or replaces the one already saved for this category. */
export async function saveLimit(
  category: SpendingCategory,
  input: LimitInput,
): Promise<CategoryLimit> {
  return apiRequest<CategoryLimit>(withToday(limitPath(category)), {
    method: 'PUT',
    body: input,
  });
}

export async function deleteLimit(category: SpendingCategory): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday(limitPath(category)), { method: 'DELETE' });
}
