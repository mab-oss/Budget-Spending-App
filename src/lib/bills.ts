import { format } from 'date-fns';

import type { Bill, BillFrequency, BillPayment } from './bills-api';
import { fromDateKey, toDateKey } from './periods';

const DAY_MS = 24 * 60 * 60 * 1000;
const DUE_DATE_INPUT = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

export const FREQUENCY_LABELS: Record<BillFrequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

/**
 * Turns a MM/DD/YYYY input into the backend's YYYY-MM-DD date key.
 * Returns null when the text is not a real calendar date.
 */
export function parseDueDateInput(input: string): string | null {
  const match = DUE_DATE_INPUT.exec(input.trim());
  if (!match) {
    return null;
  }
  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  // Noon avoids daylight-saving shifts around midnight.
  const date = new Date(year, month - 1, day, 12);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return toDateKey(date);
}

/** YYYY-MM-DD to the MM/DD/YYYY shown in the form. */
export function formatDueDateInput(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  return `${month}/${day}/${year}`;
}

/** YYYY-MM-DD to a friendly label like "Dec 8, 2026". */
export function formatDueDate(dateKey: string): string {
  return format(fromDateKey(dateKey), 'MMM d, yyyy');
}

/** Whole days from today to a due date. Negative means overdue. */
export function daysUntilDue(nextDue: string, today: Date = new Date()): number {
  const from = Date.parse(`${toDateKey(today)}T00:00:00Z`);
  const to = Date.parse(`${nextDue}T00:00:00Z`);
  return Math.round((to - from) / DAY_MS);
}

/** YYYY-MM-DD to a short label like "Dec 12". */
export function formatPaidDate(dateKey: string): string {
  return format(fromDateKey(dateKey), 'MMM d');
}

/** Paid means it was marked paid and the next due date is still in the future. */
export function isBillPaid(bill: Bill, today: Date = new Date()): boolean {
  return Boolean(bill.lastPaidOn) && daysUntilDue(bill.nextDue, today) > 0;
}

/** Total of the payments whose paidOn date falls in today's month. */
export function paymentsThisMonthTotal(
  payments: BillPayment[],
  today: Date = new Date(),
): number {
  const monthKey = toDateKey(today).slice(0, 7);
  return payments.reduce(
    (sum, payment) =>
      payment.paidOn.slice(0, 7) === monthKey ? sum + payment.amountCents : sum,
    0,
  );
}

export type BillStatusTone = 'danger' | 'warning' | 'neutral';

export interface BillStatus {
  label: string;
  tone: BillStatusTone;
}

/** Overdue, Due today, or Due in X days, with a color hint. */
export function billStatus(days: number): BillStatus {
  if (days < 0) {
    return { label: 'Overdue', tone: 'danger' };
  }
  if (days === 0) {
    return { label: 'Due today', tone: 'warning' };
  }
  return {
    label: `Due in ${days} ${days === 1 ? 'day' : 'days'}`,
    tone: days <= 7 ? 'warning' : 'neutral',
  };
}

/** Soonest first, with the title breaking ties. */
export function sortBillsByDue(bills: Bill[]): Bill[] {
  return [...bills].sort(
    (a, b) => a.nextDue.localeCompare(b.nextDue) || a.title.localeCompare(b.title),
  );
}

/** Bills that are overdue or due within the next 7 days, soonest first. */
export function billsDueSoon(bills: Bill[], today: Date = new Date()): Bill[] {
  return sortBillsByDue(
    bills.filter((bill) => daysUntilDue(bill.nextDue, today) <= 7),
  );
}
