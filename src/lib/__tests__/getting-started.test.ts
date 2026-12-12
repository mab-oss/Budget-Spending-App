import { getGettingStartedSteps } from '../getting-started';

describe('getGettingStartedSteps', () => {
  it('returns all four steps in order when nothing is done', () => {
    const steps = getGettingStartedSteps({
      spendingEntries: 0,
      bills: 0,
      savingsGoals: 0,
      bestWinStreak: 0,
    });

    expect(steps).toHaveLength(4);
    expect(steps.map((step) => step.label)).toEqual([
      'Log your first day of spending',
      'Add a bill',
      'Create a savings goal',
      'Earn your first win',
    ]);
    expect(steps.map((step) => step.page)).toEqual([
      '/checkin',
      '/bills',
      '/savings',
      '/checkin',
    ]);
    expect(steps.map((step) => step.done)).toEqual([false, false, false, false]);
  });

  it('marks only the steps the user has finished', () => {
    const steps = getGettingStartedSteps({
      spendingEntries: 2,
      bills: 1,
      savingsGoals: 0,
      bestWinStreak: 0,
    });

    expect(steps.map((step) => step.done)).toEqual([true, true, false, false]);
  });

  it('marks every step done once the user has one of each', () => {
    const steps = getGettingStartedSteps({
      spendingEntries: 1,
      bills: 1,
      savingsGoals: 1,
      bestWinStreak: 1,
    });

    expect(steps.map((step) => step.done)).toEqual([true, true, true, true]);
  });
});
