import type { SavingsGoal } from '../savings-api';
import {
  goalAmountError,
  goalPercent,
  goalPlan,
  goalProgress,
  goalsWithPlans,
  parseTargetDateInput,
  planMessage,
  totalSavedCents,
} from '../savings';

function goal(savedCents: number): SavingsGoal {
  return {
    id: `goal-${savedCents}`,
    title: 'Goal',
    targetCents: 10000,
    savedCents,
    targetDate: null,
    percent: 0,
  };
}

describe('totalSavedCents', () => {
  it('adds up every goal', () => {
    expect(totalSavedCents([goal(1000), goal(2500), goal(500)])).toBe(4000);
  });

  it('is zero with no goals', () => {
    expect(totalSavedCents([])).toBe(0);
  });
});

describe('goalProgress', () => {
  it('returns 0 to 1 for the progress bar', () => {
    expect(goalProgress(500, 1000)).toBe(0.5);
    expect(goalProgress(0, 1000)).toBe(0);
    expect(goalProgress(1000, 1000)).toBe(1);
  });

  it('caps at a full bar and never goes below zero', () => {
    expect(goalProgress(2000, 1000)).toBe(1);
    expect(goalProgress(-5, 1000)).toBe(0);
  });

  it('handles a zero or invalid target', () => {
    expect(goalProgress(500, 0)).toBe(0);
    expect(goalProgress(500, Number.NaN)).toBe(0);
  });
});

describe('goalPercent', () => {
  it('rounds down like the backend', () => {
    expect(goalPercent(999, 1000)).toBe(99);
    expect(goalPercent(1, 3)).toBe(33);
  });

  it('is 100 only when the goal is reached', () => {
    expect(goalPercent(1000, 1000)).toBe(100);
    expect(goalPercent(1500, 1000)).toBe(100);
  });

  it('handles a zero target', () => {
    expect(goalPercent(100, 0)).toBe(0);
  });
});

describe('parseTargetDateInput', () => {
  const today = new Date(2026, 11, 8, 23, 59);

  it('allows an empty date', () => {
    expect(parseTargetDateInput('', today)).toEqual({ dateKey: null, error: null });
    expect(parseTargetDateInput('   ', today)).toEqual({ dateKey: null, error: null });
  });

  it('accepts today and later dates', () => {
    expect(parseTargetDateInput('12/08/2026', today)).toEqual({
      dateKey: '2026-12-08',
      error: null,
    });
    expect(parseTargetDateInput('12/25/2026', today)).toEqual({
      dateKey: '2026-12-25',
      error: null,
    });
  });

  it('rejects past dates', () => {
    expect(parseTargetDateInput('12/07/2026', today)).toEqual({
      dateKey: null,
      error: 'Choose today or a later date.',
    });
  });

  it('rejects text that is not a real date', () => {
    expect(parseTargetDateInput('02/30/2026', today).error).toBe(
      'Enter a real date as MM/DD/YYYY.',
    );
    expect(parseTargetDateInput('2026-12-08', today).error).toBe(
      'Enter a real date as MM/DD/YYYY.',
    );
  });
});

describe('goalPlan', () => {
  const today = new Date(2026, 11, 8, 23, 59);

  function dateKeyInDays(days: number): string {
    const date = new Date(2026, 11, 8, 12);
    date.setDate(date.getDate() + days);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  it('has no plan without a target date', () => {
    expect(goalPlan(1000, 10000, null, today)).toBeNull();
  });

  it('has no plan when the goal is already reached', () => {
    expect(goalPlan(10000, 10000, dateKeyInDays(30), today)).toBeNull();
    expect(goalPlan(12000, 10000, dateKeyInDays(30), today)).toBeNull();
  });

  it('splits 28 days into 4 weeks', () => {
    expect(goalPlan(0, 10000, dateKeyInDays(28), today)).toEqual({
      kind: 'weekly',
      weeks: 4,
      amountCents: 2500,
    });
  });

  it('rounds 8 days up to 2 weeks', () => {
    expect(goalPlan(0, 10000, dateKeyInDays(8), today)).toEqual({
      kind: 'weekly',
      weeks: 2,
      amountCents: 5000,
    });
  });

  it('treats 7 days as 1 week', () => {
    expect(goalPlan(0, 10000, dateKeyInDays(7), today)).toEqual({
      kind: 'weekly',
      weeks: 1,
      amountCents: 10000,
    });
  });

  it('asks for the full amount with 3 days left', () => {
    expect(goalPlan(2500, 10000, dateKeyInDays(3), today)).toEqual({
      kind: 'by-date',
      amountCents: 7500,
    });
  });

  it('asks for the full amount when the date is today', () => {
    expect(goalPlan(2500, 10000, dateKeyInDays(0), today)).toEqual({
      kind: 'by-date',
      amountCents: 7500,
    });
  });

  it('marks a passed date as late', () => {
    expect(goalPlan(2500, 10000, dateKeyInDays(-1), today)).toEqual({
      kind: 'late',
      amountCents: 7500,
    });
  });

  it('rounds the weekly amount up to the next cent', () => {
    // 1000 cents over 3 weeks is 333.33..., so 334 a week is enough.
    expect(goalPlan(0, 1000, dateKeyInDays(21), today)).toEqual({
      kind: 'weekly',
      weeks: 3,
      amountCents: 334,
    });
  });
});

describe('planMessage', () => {
  it('describes a weekly plan', () => {
    expect(
      planMessage({ kind: 'weekly', weeks: 4, amountCents: 2000 }, '2027-01-05', 'USD'),
    ).toBe('Save $20.00 a week to reach this by Jan 5, 2027.');
  });

  it('describes a by-date plan', () => {
    expect(planMessage({ kind: 'by-date', amountCents: 7500 }, '2026-12-15', 'USD')).toBe(
      'Save $75.00 by Dec 15, 2026 to reach this.',
    );
  });

  it('describes a late plan', () => {
    expect(planMessage({ kind: 'late', amountCents: 7500 }, '2026-12-01', 'USD')).toBe(
      'Target date passed. $75.00 to go.',
    );
  });
});

describe('goalsWithPlans', () => {
  const today = new Date(2026, 11, 12, 12);

  function savingsGoal(
    id: string,
    targetDate: string | null,
    savedCents = 0,
  ): SavingsGoal {
    return {
      id,
      title: id,
      targetCents: 10000,
      savedCents,
      targetDate,
      percent: 0,
    };
  }

  it('keeps only goals with a plan', () => {
    const result = goalsWithPlans(
      [
        savingsGoal('no-date', null),
        savingsGoal('reached', '2026-12-20', 10000),
        savingsGoal('planned', '2026-12-20'),
      ],
      today,
    );
    expect(result.map((item) => item.goal.id)).toEqual(['planned']);
  });

  it('puts late goals before future ones', () => {
    const result = goalsWithPlans(
      [savingsGoal('future', '2026-12-13'), savingsGoal('late', '2026-12-01')],
      today,
    );
    expect(result.map((item) => item.goal.id)).toEqual(['late', 'future']);
  });

  it('sorts the rest by the nearest target date', () => {
    const result = goalsWithPlans(
      [
        savingsGoal('later', '2027-02-01'),
        savingsGoal('soon', '2026-12-20'),
        savingsGoal('next', '2026-12-25'),
      ],
      today,
    );
    expect(result.map((item) => item.goal.id)).toEqual(['soon', 'next', 'later']);
  });
});

describe('goalAmountError', () => {
  it('requires an amount greater than zero', () => {
    expect(goalAmountError(null, 1000, false)).toBe('Enter an amount greater than $0.');
    expect(goalAmountError(0, 1000, false)).toBe('Enter an amount greater than $0.');
    expect(goalAmountError(-5, 1000, false)).toBe('Enter an amount greater than $0.');
  });

  it('allows adding any positive amount', () => {
    expect(goalAmountError(5000, 1000, false)).toBeNull();
  });

  it('allows taking out up to the saved amount', () => {
    expect(goalAmountError(500, 1000, true)).toBeNull();
    expect(goalAmountError(1000, 1000, true)).toBeNull();
  });

  it('blocks taking out more than was saved', () => {
    expect(goalAmountError(1001, 1000, true)).toBe(
      'You cannot take out more than you saved.',
    );
  });
});

it('does not lose a percent to rounding', () => {
  expect(goalPercent(2900, 10000)).toBe(29);
  expect(goalPercent(9999, 10000)).toBe(99);
});
