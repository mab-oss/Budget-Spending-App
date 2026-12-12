import type { SpendingCategory } from '@/types';

import { apiRequest } from './api';
import { toDateKey } from './periods';

export type BillFrequency = 'weekly' | 'monthly' | 'yearly';

/** A bill as the backend sends it back. */
export interface Bill {
  id: string;
  title: string;
  category: SpendingCategory;
  amountCents: number;
  frequency: BillFrequency;
  /** YYYY-MM-DD */
  nextDue: string;
  /** Negative when the bill is overdue. */
  daysUntilDue: number;
  /** YYYY-MM-DD of the last payment, or null when it was never paid. */
  lastPaidOn: string | null;
}

export interface BillsResponse {
  monthlyTotalCents: number;
  bills: Bill[];
}

/** One bill payment from the backend's history. */
export interface BillPayment {
  id: string;
  billId: string;
  title: string;
  category: SpendingCategory;
  amountCents: number;
  /** YYYY-MM-DD */
  dueDate: string;
  /** YYYY-MM-DD */
  paidOn: string;
}

export interface BillInput {
  title: string;
  category: SpendingCategory;
  amountCents: number;
  frequency: BillFrequency;
  nextDue: string;
}

/** The backend uses `today` so its day matches the user's device. */
function withToday(path: string): string {
  return `${path}?today=${toDateKey(new Date())}`;
}

function billPath(id: string): string {
  return `/bills/${encodeURIComponent(id)}`;
}

export async function fetchBills(): Promise<BillsResponse> {
  return apiRequest<BillsResponse>(withToday('/bills'));
}

/** Every bill marked as paid, newest first. */
export async function fetchPayments(): Promise<BillPayment[]> {
  return apiRequest<BillPayment[]>(withToday('/bills/payments'));
}

export async function createBill(input: BillInput): Promise<Bill> {
  return apiRequest<Bill>(withToday('/bills'), { method: 'POST', body: input });
}

export async function updateBill(id: string, input: BillInput): Promise<Bill> {
  return apiRequest<Bill>(withToday(billPath(id)), { method: 'PUT', body: input });
}

export async function deleteBill(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(withToday(billPath(id)), { method: 'DELETE' });
}

/**
 * Marks a bill as paid. The backend moves it to its next due date and saves the
 * payment to the bill's history. It never adds to spending.
 */
export async function payBill(id: string, dueDate: string): Promise<Bill> {
  return apiRequest<Bill>(withToday(`${billPath(id)}/pay`), {
    method: 'POST',
    body: { dueDate },
  });
}
