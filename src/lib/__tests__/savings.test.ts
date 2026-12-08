import type { SavingsGoal } from '../savings-api';
import {
  goalAmountError,
  goalPercent,
  goalProgress,
  parseTargetDateInput,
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
