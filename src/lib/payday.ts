import type { Payday } from './payday-api';

/** A short countdown label for the next payday. */
export function paydayHeadline(daysUntil: number): string {
  if (daysUntil === 0) {
    return 'Payday is today';
  }
  if (daysUntil === 1) {
    return 'Payday is tomorrow';
  }
  return `Payday in ${daysUntil} days`;
}

/** How far through the pay period we are, from 0 (just paid) to 1 (payday). */
export function paydayProgress(payday: Payday): number {
  if (payday.periodDays <= 0) {
    return 0;
  }
  const progress = (payday.periodDays - payday.daysUntil) / payday.periodDays;
  return Math.max(0, Math.min(1, progress));
}
