import type { Bill, BillPayment } from '../bills-api';
import {
  billStatus,
  billsDueSoon,
  daysUntilDue,
  formatDueDate,
  formatDueDateInput,
  formatPaidDate,
  isBillPaid,
  parseDueDateInput,
  paymentsThisMonthTotal,
  sortBillsByDue,
} from '../bills';

describe('parseDueDateInput', () => {
  it('turns MM/DD/YYYY into a date key', () => {
    expect(parseDueDateInput('12/08/2026')).toBe('2026-12-08');
    expect(parseDueDateInput('01/05/2027')).toBe('2027-01-05');
  });

  it('accepts one-digit months and days', () => {
    expect(parseDueDateInput('1/5/2027')).toBe('2027-01-05');
  });

  it('accepts a leap day in a leap year', () => {
    expect(parseDueDateInput('02/29/2028')).toBe('2028-02-29');
  });

  it('rejects dates that do not exist', () => {
    expect(parseDueDateInput('02/30/2026')).toBeNull();
    expect(parseDueDateInput('02/29/2026')).toBeNull();
    expect(parseDueDateInput('13/01/2026')).toBeNull();
    expect(parseDueDateInput('00/10/2026')).toBeNull();
    expect(parseDueDateInput('12/00/2026')).toBeNull();
  });

  it('rejects other formats and empty text', () => {
    expect(parseDueDateInput('2026-12-08')).toBeNull();
    expect(parseDueDateInput('12/08/26')).toBeNull();
    expect(parseDueDateInput('12-08-2026')).toBeNull();
    expect(parseDueDateInput('')).toBeNull();
  });
});

describe('formatDueDateInput', () => {
  it('turns a date key into MM/DD/YYYY', () => {
    expect(formatDueDateInput('2026-12-08')).toBe('12/08/2026');
    expect(formatDueDateInput('2027-01-05')).toBe('01/05/2027');
  });
});

describe('formatDueDate', () => {
  it('shows a friendly date', () => {
    expect(formatDueDate('2026-12-08')).toBe('Dec 8, 2026');
  });
});

describe('formatPaidDate', () => {
  it('shows a short paid date', () => {
    expect(formatPaidDate('2026-12-08')).toBe('Dec 8');
  });
});

describe('daysUntilDue', () => {
  const today = new Date(2026, 11, 8, 23, 59);

  it('is zero when the bill is due today', () => {
    expect(daysUntilDue('2026-12-08', today)).toBe(0);
  });

  it('counts the days until a future due date', () => {
    expect(daysUntilDue('2026-12-15', today)).toBe(7);
    expect(daysUntilDue('2027-01-01', today)).toBe(24);
  });

  it('is negative when the bill is overdue', () => {
    expect(daysUntilDue('2026-12-01', today)).toBe(-7);
  });

  it('ignores the time of day and daylight saving changes', () => {
    expect(daysUntilDue('2026-12-08', new Date(2026, 11, 8, 0, 1))).toBe(0);
    // US daylight saving starts on March 8, 2026.
    expect(daysUntilDue('2026-03-09', new Date(2026, 2, 7, 12))).toBe(2);
  });
});

describe('billStatus', () => {
  it('marks past due dates as overdue', () => {
    expect(billStatus(-1)).toEqual({ label: 'Overdue', tone: 'danger' });
    expect(billStatus(-30)).toEqual({ label: 'Overdue', tone: 'danger' });
  });

  it('marks today as due today', () => {
    expect(billStatus(0)).toEqual({ label: 'Due today', tone: 'warning' });
  });

  it('counts down to future due dates', () => {
    expect(billStatus(1)).toEqual({ label: 'Due in 1 day', tone: 'warning' });
    expect(billStatus(5)).toEqual({ label: 'Due in 5 days', tone: 'warning' });
    expect(billStatus(30)).toEqual({ label: 'Due in 30 days', tone: 'neutral' });
  });
});

describe('sortBillsByDue', () => {
  const bill = (id: string, title: string, nextDue: string): Bill => ({
    id,
    title,
    category: 'subscriptions',
    amountCents: 1000,
    frequency: 'monthly',
    nextDue,
    daysUntilDue: 0,
    lastPaidOn: null,
  });

  it('puts the soonest bill first and does not change the input', () => {
    const bills = [
      bill('c', 'Cable', '2026-12-20'),
      bill('a', 'Rent', '2026-12-01'),
      bill('b', 'Phone', '2026-12-10'),
    ];
    expect(sortBillsByDue(bills).map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(bills.map((item) => item.id)).toEqual(['c', 'a', 'b']);
  });

  it('breaks ties by title', () => {
    const bills = [bill('b', 'Zeta', '2026-12-10'), bill('a', 'Alpha', '2026-12-10')];
    expect(sortBillsByDue(bills).map((item) => item.title)).toEqual(['Alpha', 'Zeta']);
  });
});

describe('isBillPaid', () => {
  const today = new Date(2026, 11, 8, 12);
  const bill = (lastPaidOn: string | null, nextDue: string): Bill => ({
    id: 'bill',
    title: 'Netflix',
    category: 'subscriptions',
    amountCents: 1000,
    frequency: 'monthly',
    nextDue,
    daysUntilDue: 0,
    lastPaidOn,
  });

  it('is paid when it was marked paid and the next due date is ahead', () => {
    expect(isBillPaid(bill('2026-12-08', '2027-01-08'), today)).toBe(true);
  });

  it('is not paid when it was never paid', () => {
    expect(isBillPaid(bill(null, '2027-01-08'), today)).toBe(false);
  });

  it('is not paid when the next due date is today or past', () => {
    expect(isBillPaid(bill('2026-12-08', '2026-12-08'), today)).toBe(false);
    expect(isBillPaid(bill('2026-12-08', '2026-12-01'), today)).toBe(false);
  });
});

describe('paymentsThisMonthTotal', () => {
  const today = new Date(2026, 11, 12, 12);
  const payment = (paidOn: string, amountCents: number): BillPayment => ({
    id: paidOn,
    billId: 'bill',
    title: 'Netflix',
    category: 'subscriptions',
    amountCents,
    dueDate: paidOn,
    paidOn,
  });

  it('adds up payments from this month', () => {
    expect(
      paymentsThisMonthTotal(
        [payment('2026-12-01', 1000), payment('2026-12-31', 500)],
        today,
      ),
    ).toBe(1500);
  });

  it('leaves out last month', () => {
    expect(paymentsThisMonthTotal([payment('2026-11-30', 1000)], today)).toBe(0);
  });

  it('leaves out the same day last year', () => {
    expect(paymentsThisMonthTotal([payment('2025-12-12', 1000)], today)).toBe(0);
  });

  it('is zero with no payments', () => {
    expect(paymentsThisMonthTotal([], today)).toBe(0);
  });
});

describe('billsDueSoon', () => {
  const today = new Date(2026, 11, 8, 12);
  const bill = (id: string, nextDue: string): Bill => ({
    id,
    title: id,
    category: 'subscriptions',
    amountCents: 1000,
    frequency: 'monthly',
    nextDue,
    daysUntilDue: 0,
    lastPaidOn: null,
  });

  it('includes overdue bills', () => {
    expect(billsDueSoon([bill('overdue', '2026-12-01')], today).map((item) => item.id)).toEqual([
      'overdue',
    ]);
  });

  it('includes bills due today', () => {
    expect(billsDueSoon([bill('today', '2026-12-08')], today).map((item) => item.id)).toEqual([
      'today',
    ]);
  });

  it('includes bills due in 7 days', () => {
    expect(billsDueSoon([bill('week', '2026-12-15')], today).map((item) => item.id)).toEqual([
      'week',
    ]);
  });

  it('leaves out bills due in 8 days or later', () => {
    expect(billsDueSoon([bill('later', '2026-12-16')], today)).toEqual([]);
  });

  it('sorts soonest first and does not change the input', () => {
    const bills = [
      bill('week', '2026-12-15'),
      bill('overdue', '2026-12-01'),
      bill('today', '2026-12-08'),
      bill('soon', '2026-12-10'),
      bill('later', '2026-12-20'),
    ];
    expect(billsDueSoon(bills, today).map((item) => item.id)).toEqual([
      'overdue',
      'today',
      'soon',
      'week',
    ]);
    expect(bills.map((item) => item.id)).toEqual(['week', 'overdue', 'today', 'soon', 'later']);
  });
});
