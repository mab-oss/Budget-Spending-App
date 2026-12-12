// Dates are plain 'YYYY-MM-DD' strings, the same as dateKey in the app.

const DAY_MS = 24 * 60 * 60 * 1000;

function toKey(date) {
  return date.toISOString().slice(0, 10);
}

export function isDateKey(value) {
  if (typeof value !== 'string' || !/^[12]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && toKey(date) === value;
}

/** Today's date on this computer. */
export function localToday() {
  const now = new Date();
  return toKey(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function addDays(key, days) {
  return toKey(new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS));
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Same day/week rules as src/lib/periods.ts in the app. */
export function getPeriod(today, periodType, weekStartDay) {
  if (periodType === 'daily') return { start: today, end: today };
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = addDays(today, -((weekday - weekStartDay + 7) % 7));
  return { start, end: addDays(start, 6) };
}

function moveDate(current, frequency, dueDay, direction) {
  if (frequency === 'weekly') return addDays(current, 7 * direction);
  if (frequency === 'biweekly') return addDays(current, 14 * direction);
  const [year, month] = current.split('-').map(Number);
  const monthIndex = month - 1 + (frequency === 'yearly' ? 12 : 1) * direction;
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return toKey(new Date(Date.UTC(year, monthIndex, Math.min(dueDay, lastDay))));
}

/** The due date after this one. Short months use their last day. */
export function nextDueDate(current, frequency, dueDay) {
  return moveDate(current, frequency, dueDay, 1);
}

/** The due date before this one. Short months use their last day. */
export function previousDueDate(current, frequency, dueDay) {
  return moveDate(current, frequency, dueDay, -1);
}
