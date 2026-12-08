import { daysUntilDue, parseDueDateInput } from './bills';
import type { SavingsGoal } from './savings-api';

/** Everything saved across all goals, in cents. */
export function totalSavedCents(goals: SavingsGoal[]): number {
  return goals.reduce((sum, goal) => sum + goal.savedCents, 0);
}

/** 0-1 for the progress bar. */
export function goalProgress(savedCents: number, targetCents: number): number {
  if (!Number.isFinite(savedCents) || !Number.isFinite(targetCents) || targetCents <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, savedCents / targetCents));
}

/** 0-100, rounded down like the backend, so 100 only means the goal is reached. */
export function goalPercent(savedCents: number, targetCents: number): number {
  if (!Number.isFinite(savedCents) || !Number.isFinite(targetCents) || targetCents <= 0) {
    return 0;
  }
  // Multiply first: 0.29 * 100 is 28.99... in JavaScript, which would show 28%.
  return Math.max(0, Math.min(100, Math.floor((savedCents * 100) / targetCents)));
}

export type GoalPlan =
  | { kind: 'weekly'; weeks: number; amountCents: number }
  | { kind: 'by-date'; amountCents: number }
  | { kind: 'late'; amountCents: number };

/**
 * How much to put aside to reach a goal on time, or null when there is
 * nothing to plan (no target date, or the goal is already reached).
 */
export function goalPlan(
  savedCents: number,
  targetCents: number,
  targetDate: string | null,
  today: Date = new Date(),
): GoalPlan | null {
  if (!targetDate) {
    return null;
  }
  if (!Number.isFinite(savedCents) || !Number.isFinite(targetCents) || targetCents <= 0) {
    return null;
  }
  const remainingCents = targetCents - savedCents;
  if (remainingCents <= 0) {
    return null;
  }
  const daysLeft = daysUntilDue(targetDate, today);
  if (!Number.isFinite(daysLeft)) {
    return null;
  }
  if (daysLeft < 0) {
    return { kind: 'late', amountCents: remainingCents };
  }
  if (daysLeft >= 7) {
    const weeks = Math.ceil(daysLeft / 7);
    // Whole cents, rounded up so the weekly amount is never short.
    return { kind: 'weekly', weeks, amountCents: Math.ceil(remainingCents / weeks) };
  }
  return { kind: 'by-date', amountCents: remainingCents };
}

export interface TargetDateResult {
  /** YYYY-MM-DD, or null when the field is empty. */
  dateKey: string | null;
  error: string | null;
}

/**
 * Checks the optional target date field (MM/DD/YYYY). The date must be real
 * and today or later. Uses the same date helpers as the bills form.
 */
export function parseTargetDateInput(input: string, today: Date = new Date()): TargetDateResult {
  const text = input.trim();
  if (!text) {
    return { dateKey: null, error: null };
  }
  const dateKey = parseDueDateInput(text);
  if (!dateKey) {
    return { dateKey: null, error: 'Enter a real date as MM/DD/YYYY.' };
  }
  if (daysUntilDue(dateKey, today) < 0) {
    return { dateKey: null, error: 'Choose today or a later date.' };
  }
  return { dateKey, error: null };
}

/** A problem with the amount in the add/take out form, or null when it is fine. */
export function goalAmountError(
  amountCents: number | null,
  savedCents: number,
  takingOut: boolean,
): string | null {
  if (amountCents === null || !Number.isFinite(amountCents) || amountCents <= 0) {
    return 'Enter an amount greater than $0.';
  }
  if (takingOut && amountCents > savedCents) {
    return 'You cannot take out more than you saved.';
  }
  return null;
}
