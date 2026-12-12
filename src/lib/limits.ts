import type { CategoryLimit } from './limits-api';
import { formatMoney } from './money';

/** A short status line for a category limit. */
export function limitMessage(limit: CategoryLimit): string {
  if (limit.status === 'over') {
    return `Over by ${formatMoney(Math.abs(limit.leftCents))}`;
  }
  const left = formatMoney(limit.leftCents);
  if (limit.status === 'close') {
    return `Almost at your limit: ${left} left`;
  }
  return `${left} left ${limit.period === 'weekly' ? 'this week' : 'this month'}`;
}
