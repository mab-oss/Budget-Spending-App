import { daysUntilDue, formatDueDate, parseDueDateInput } from './bills';
import { formatMoney } from './money';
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

/** The one-line plan shown on the Savings page and the Home reminder. */
export function planMessage(plan: GoalPlan, targetDate: string, currency: string): string {
  const amount = formatMoney(plan.amountCents, currency);
  if (plan.kind === 'weekly') {
    return `Save ${amount} a week to reach this by ${formatDueDate(targetDate)}.`;
  }
  if (plan.kind === 'by-date') {
    return `Save ${amount} by ${formatDueDate(targetDate)} to reach this.`;
  }
  return `Target date passed. ${amount} to go.`;
}

export interface GoalWithPlan {
  goal: SavingsGoal;
  plan: GoalPlan;
  /** Always set, because a goal only gets a plan when it has a target date. */
  targetDate: string;
}

/** Goals that have a plan, most urgent first: late goals, then nearest date. */
export function goalsWithPlans(
  goals: SavingsGoal[],
  today: Date = new Date(),
): GoalWithPlan[] {
  const items: GoalWithPlan[] = [];
  for (const goal of goals) {
    if (!goal.targetDate) {
      continue;
    }
    const plan = goalPlan(goal.savedCents, goal.targetCents, goal.targetDate, today);
    if (plan) {
      items.push({ goal, plan, targetDate: goal.targetDate });
    }
  }
  return items.sort((a, b) => {
    const lateA = a.plan.kind === 'late' ? 0 : 1;
    const lateB = b.plan.kind === 'late' ? 0 : 1;
    return lateA - lateB || a.targetDate.localeCompare(b.targetDate);
  });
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
