import type { CategoryLimit } from '../limits-api';
import { limitMessage } from '../limits';

function limit(overrides: Partial<CategoryLimit> = {}): CategoryLimit {
  return {
    category: 'groceries',
    period: 'weekly',
    limitCents: 10000,
    spentCents: 2500,
    leftCents: 7500,
    percent: 25,
    status: 'ok',
    start: '2026-12-06',
    end: '2026-12-12',
    ...overrides,
  };
}

describe('limitMessage', () => {
  it('shows what is left this week', () => {
    expect(limitMessage(limit())).toBe('$75.00 left this week');
  });

  it('uses the month for monthly limits', () => {
    expect(limitMessage(limit({ period: 'monthly' }))).toBe('$75.00 left this month');
  });

  it('warns when close to the limit', () => {
    expect(
      limitMessage(
        limit({ status: 'close', spentCents: 8500, leftCents: 1500, percent: 85 }),
      ),
    ).toBe('Almost at your limit: $15.00 left');
  });

  it('says how far over when over the limit', () => {
    expect(
      limitMessage(
        limit({ status: 'over', spentCents: 12000, leftCents: -2000, percent: 120 }),
      ),
    ).toBe('Over by $20.00');
  });
});
