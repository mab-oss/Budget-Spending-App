/** Where a getting started step sends the user. */
export type GettingStartedPage = '/checkin' | '/bills' | '/savings';

export interface GettingStartedCounts {
  /** Number of saved spending entries. */
  spendingEntries: number;
  /** Number of bills on the account. */
  bills: number;
  /** Number of savings goals. */
  savingsGoals: number;
  /** Best win streak from the app context. */
  bestWinStreak: number;
}

export interface GettingStartedStep {
  id: 'spending' | 'bill' | 'savings' | 'win';
  label: string;
  page: GettingStartedPage;
  done: boolean;
}

/**
 * The four first-run steps, in order. A step is done as soon as the user has
 * one of the thing it asks for, or a single win for the last step.
 */
export function getGettingStartedSteps(
  counts: GettingStartedCounts,
): GettingStartedStep[] {
  return [
    {
      id: 'spending',
      label: 'Log your first day of spending',
      page: '/checkin',
      done: counts.spendingEntries >= 1,
    },
    {
      id: 'bill',
      label: 'Add a bill',
      page: '/bills',
      done: counts.bills >= 1,
    },
    {
      id: 'savings',
      label: 'Create a savings goal',
      page: '/savings',
      done: counts.savingsGoals >= 1,
    },
    {
      id: 'win',
      label: 'Earn your first win',
      page: '/checkin',
      done: counts.bestWinStreak >= 1,
    },
  ];
}
