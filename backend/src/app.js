import { Buffer } from 'node:buffer';
import { randomInt, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

import { hashPassword, hashToken, newToken, passwordMatches } from './auth.js';
import {
  addDays, daysBetween, getPeriod, isDateKey, localToday, nextDueDate, previousDueDate,
} from './dates.js';

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_CENTS = 100_000_000; // $1,000,000
const MAX_BODY_BYTES = 100_000;
const PERIOD_TYPES = ['daily', 'weekly'];
const FREQUENCIES = ['weekly', 'monthly', 'yearly'];
const PAY_FREQUENCIES = ['weekly', 'biweekly', 'monthly'];
const LIMIT_PERIODS = ['weekly', 'monthly'];
const CLOSE_PERCENT = 80; // a limit is "close" from 80% spent
// Same list as SpendingCategory in the app's src/types.ts
const CATEGORIES = [
  'rent', 'groceries', 'restaurants', 'transportation', 'utilities',
  'subscriptions', 'shopping', 'entertainment', 'health', 'other',
];

// ---------- Input checks ----------

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function text(value, label, max = 100) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (!result || result.length > max) throw new ApiError(400, `Enter a valid ${label}.`);
  return result;
}

function cents(value, label, min = 1) {
  if (!Number.isInteger(value) || value < min || value > MAX_CENTS) {
    throw new ApiError(400, `${label} must be a whole number of cents.`);
  }
  return value;
}

function oneOf(value, options, label) {
  if (!options.includes(value)) throw new ApiError(400, `${label} must be one of: ${options.join(', ')}.`);
  return value;
}

function dateKey(value, label) {
  if (!isDateKey(value)) throw new ApiError(400, `${label} must be a real date like 2026-12-31.`);
  return value;
}

// ---------- Accounts ----------

// Choices for the profile. The app shows these same lists.
const AVATAR_ICONS = [
  'person', 'happy', 'rocket', 'paw', 'leaf', 'planet',
  'game-controller', 'musical-notes', 'basketball', 'heart', 'star', 'cafe',
];
const AVATAR_COLORS = ['#208AEF', '#16A34A', '#D97706', '#7C3AED', '#DB2777', '#0891B2'];
const THEMES = ['default', 'ocean', 'forest', 'sunset'];

/** The user's avatar and theme. null avatar values mean "use initials and the default color". */
async function loadProfile(db, userId) {
  const [row] = await db.all('SELECT * FROM profiles WHERE user_id = ?', [userId]);
  return {
    avatarIcon: row?.avatar_icon ?? null,
    avatarColor: row?.avatar_color ?? null,
    theme: row?.theme ?? 'default',
  };
}

async function showUser(db, user) {
  return { id: user.id, fullName: user.full_name, email: user.email, ...(await loadProfile(db, user.id)) };
}

async function startSession(db, user) {
  const token = newToken();
  await db.run('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
  await db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [
    hashToken(token), user.id, Date.now() + SESSION_MS,
  ]);
  return { token, user: await showUser(db, user) };
}

function readEmail(value) {
  const email = text(value, 'email address', 190).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Enter a valid email address.');
  return email;
}

function readNewPassword(value) {
  const password = typeof value === 'string' ? value : '';
  // Same rules as src/lib/signup.ts in the app
  if (password.length < 8 || password.length > 200 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    throw new ApiError(400, 'Password needs at least 8 characters, one letter and one number.');
  }
  return password;
}

async function signup({ db, body }) {
  const fullName = text(body.fullName, 'full name');
  const email = readEmail(body.email);
  const password = readNewPassword(body.password);
  const user = { id: randomUUID(), full_name: fullName, email };
  try {
    await db.run('INSERT INTO users (id, full_name, email, password_hash) VALUES (?, ?, ?, ?)', [
      user.id, fullName, email, await hashPassword(password),
    ]);
  } catch (error) {
    if (db.isDuplicate(error)) throw new ApiError(409, 'That email already has an account.');
    throw error;
  }
  return startSession(db, user);
}

async function login({ db, body }) {
  const email = text(body.email, 'email address', 190).toLowerCase();
  const password = text(body.password, 'password', 200) && body.password;
  const [user] = await db.all('SELECT * FROM users WHERE email = ?', [email]);
  if (!user || !(await passwordMatches(password, user.password_hash))) {
    throw new ApiError(401, 'Incorrect email or password.');
  }
  return startSession(db, user);
}

async function logout({ db, tokenHash }) {
  await db.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
  return { ok: true };
}

async function getMe({ db, user }) {
  return showUser(db, user);
}

/** Changes the name and email. */
async function updateAccount({ db, user, body }) {
  const fullName = text(body.fullName, 'full name');
  const email = readEmail(body.email);
  try {
    await db.run('UPDATE users SET full_name = ?, email = ? WHERE id = ?', [fullName, email, user.id]);
  } catch (error) {
    if (db.isDuplicate(error)) throw new ApiError(409, 'That email already has an account.');
    throw error;
  }
  return showUser(db, { id: user.id, full_name: fullName, email });
}

/** Changes the password. Other devices are signed out; this one stays signed in. */
async function changePassword({ db, user, body, tokenHash }) {
  const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const [row] = await db.all('SELECT password_hash FROM users WHERE id = ?', [user.id]);
  if (!current || !(await passwordMatches(current, row.password_hash))) {
    throw new ApiError(400, 'Your current password is not correct.');
  }
  const password = readNewPassword(body.newPassword);
  await db.transaction(async (tx) => {
    await tx.run('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(password), user.id]);
    await tx.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [user.id, tokenHash]);
  });
  return { ok: true };
}

/** Saves the avatar and theme. Send null for avatarIcon or avatarColor to go back to the default. */
async function saveProfile({ db, user, body }) {
  const avatarIcon = body.avatarIcon === null ? null : oneOf(body.avatarIcon, AVATAR_ICONS, 'avatarIcon');
  const avatarColor = body.avatarColor === null ? null : oneOf(body.avatarColor, AVATAR_COLORS, 'avatarColor');
  const theme = oneOf(body.theme, THEMES, 'theme');
  const changed = await db.run(
    'UPDATE profiles SET avatar_icon = ?, avatar_color = ?, theme = ? WHERE user_id = ?',
    [avatarIcon, avatarColor, theme, user.id],
  );
  if (changed === 0) {
    await db.run('INSERT INTO profiles (avatar_icon, avatar_color, theme, user_id) VALUES (?, ?, ?, ?)', [
      avatarIcon, avatarColor, theme, user.id,
    ]);
  }
  return showUser(db, user);
}

// ---------- Budget settings ----------

async function getSettings({ db, user }) {
  const [row] = await db.all('SELECT * FROM settings WHERE user_id = ?', [user.id]);
  if (!row) return null;
  return {
    periodType: row.period_type,
    budgetCents: row.budget_cents,
    currency: row.currency,
    weekStartDay: row.week_start_day,
    trackingStart: row.tracking_start,
    onboardingComplete: true,
  };
}

async function saveSettings(ctx) {
  const { db, user, body, today } = ctx;
  const periodType = oneOf(body.periodType, PERIOD_TYPES, 'periodType');
  const budgetCents = cents(body.budgetCents, 'Budget');
  const currency = body.currency ?? 'USD';
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
    throw new ApiError(400, 'currency must be a code like USD.');
  }
  const weekStartDay = oneOf(body.weekStartDay ?? 0, [0, 1, 2, 3, 4, 5, 6], 'weekStartDay');
  const values = [periodType, budgetCents, currency, weekStartDay];
  if (await getSettings(ctx)) {
    await db.run(
      'UPDATE settings SET period_type = ?, budget_cents = ?, currency = ?, week_start_day = ? WHERE user_id = ?',
      [...values, user.id],
    );
  } else {
    await db.run(
      `INSERT INTO settings (period_type, budget_cents, currency, week_start_day, user_id, tracking_start)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [...values, user.id, today],
    );
  }
  return getSettings(ctx);
}

async function deleteSettings({ db, user }) {
  await db.run('DELETE FROM settings WHERE user_id = ?', [user.id]);
  // Starting over clears payday and category limits too
  await db.run('DELETE FROM paydays WHERE user_id = ?', [user.id]);
  await db.run('DELETE FROM category_limits WHERE user_id = ?', [user.id]);
  return { ok: true };
}

// ---------- Payday ----------

/**
 * Shows the next payday on or after today, how many days are left,
 * and the payday before it (for the progress bar).
 */
async function getPayday({ db, user, today }) {
  const [row] = await db.all('SELECT * FROM paydays WHERE user_id = ?', [user.id]);
  if (!row) return null;
  let next = row.next_payday;
  while (next < today) next = nextDueDate(next, row.frequency, row.pay_day);
  const last = previousDueDate(next, row.frequency, row.pay_day);
  return {
    frequency: row.frequency,
    nextPayday: next,
    lastPayday: last,
    daysUntil: daysBetween(today, next), // 0 = payday is today
    periodDays: daysBetween(last, next),
  };
}

async function savePayday(ctx) {
  const { db, user, body, today } = ctx;
  const frequency = oneOf(body.frequency, PAY_FREQUENCIES, 'frequency');
  const nextPayday = dateKey(body.nextPayday, 'nextPayday');
  if (Math.abs(daysBetween(today, nextPayday)) > 366) {
    throw new ApiError(400, 'Pick a payday within a year of today.');
  }
  const values = [nextPayday, frequency, Number(nextPayday.slice(8)), user.id];
  const changed = await db.run(
    'UPDATE paydays SET next_payday = ?, frequency = ?, pay_day = ? WHERE user_id = ?',
    values,
  );
  if (!changed) {
    await db.run('INSERT INTO paydays (next_payday, frequency, pay_day, user_id) VALUES (?, ?, ?, ?)', values);
  }
  return getPayday(ctx);
}

async function deletePayday({ db, user }) {
  await db.run('DELETE FROM paydays WHERE user_id = ?', [user.id]);
  return { ok: true };
}

// ---------- Category limits ----------

/** The current week (using the budget's week start day) or calendar month. */
function limitPeriod(today, period, weekStartDay) {
  if (period === 'weekly') return getPeriod(today, 'weekly', weekStartDay);
  const start = `${today.slice(0, 8)}01`;
  const [year, month] = today.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start, end: `${today.slice(0, 8)}${String(lastDay).padStart(2, '0')}` };
}

/**
 * Lists each limit with how much was spent in that category this week or month.
 * status: 'ok', 'close' (80% or more) or 'over' (more than the limit).
 */
async function listLimits({ db, user, today }) {
  const rows = await db.all('SELECT * FROM category_limits WHERE user_id = ? ORDER BY category', [user.id]);
  const [settings] = await db.all('SELECT week_start_day FROM settings WHERE user_id = ?', [user.id]);
  const weekStartDay = settings?.week_start_day ?? 0;
  const limits = [];
  for (const row of rows) {
    const { start, end } = limitPeriod(today, row.period, weekStartDay);
    const [sum] = await db.all(
      `SELECT COALESCE(SUM(amount_cents), 0) AS spent FROM spending
       WHERE user_id = ? AND category = ? AND spent_on BETWEEN ? AND ?`,
      [user.id, row.category, start, end],
    );
    const spentCents = Number(sum.spent);
    const percent = Math.round((spentCents * 100) / row.limit_cents);
    let status = 'ok';
    if (spentCents > row.limit_cents) status = 'over';
    else if (percent >= CLOSE_PERCENT) status = 'close';
    limits.push({
      category: row.category,
      period: row.period,
      limitCents: row.limit_cents,
      spentCents,
      leftCents: row.limit_cents - spentCents, // negative = over the limit
      percent,
      status,
      start,
      end,
    });
  }
  return limits;
}

async function saveLimit(ctx) {
  const { db, user, body, params } = ctx;
  const category = oneOf(params[0], CATEGORIES, 'Category');
  const values = [cents(body.limitCents, 'Limit'), oneOf(body.period, LIMIT_PERIODS, 'period'), user.id, category];
  const changed = await db.run(
    'UPDATE category_limits SET limit_cents = ?, period = ? WHERE user_id = ? AND category = ?',
    values,
  );
  if (!changed) {
    await db.run('INSERT INTO category_limits (limit_cents, period, user_id, category) VALUES (?, ?, ?, ?)', values);
  }
  return (await listLimits(ctx)).find((limit) => limit.category === category);
}

async function deleteLimit({ db, user, params }) {
  const category = oneOf(params[0], CATEGORIES, 'Category');
  await db.run('DELETE FROM category_limits WHERE user_id = ? AND category = ?', [user.id, category]);
  return { ok: true };
}

// ---------- Spending ----------

async function listSpending({ db, user, query, today }) {
  const from = dateKey(query.get('from') ?? addDays(today, -365), 'from');
  const to = dateKey(query.get('to') ?? today, 'to');
  const rows = await db.all(
    `SELECT spent_on, category, amount_cents FROM spending
     WHERE user_id = ? AND spent_on >= ? AND spent_on <= ? ORDER BY spent_on DESC`,
    [user.id, from, to],
  );
  const days = new Map();
  for (const row of rows) {
    const day = days.get(row.spent_on) ?? { dateKey: row.spent_on, amounts: {}, totalCents: 0 };
    day.amounts[row.category] = row.amount_cents;
    day.totalCents += row.amount_cents;
    days.set(row.spent_on, day);
  }
  return [...days.values()];
}

/** Replaces everything logged for one day, like the app's check-in screen. */
async function saveSpending({ db, user, body, params, today }) {
  const day = dateKey(params[0], 'Date');
  if (day > today) throw new ApiError(400, 'You cannot log spending for a future date.');
  const amounts = Object.entries(body.amounts ?? {}).filter(([category, amount]) => {
    oneOf(category, CATEGORIES, 'Category');
    return cents(amount, 'Amount', 0) > 0;
  });
  if (amounts.length === 0) throw new ApiError(400, 'Enter at least one amount.');
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM spending WHERE user_id = ? AND spent_on = ?', [user.id, day]);
    for (const [category, amount] of amounts) {
      await tx.run('INSERT INTO spending (user_id, spent_on, category, amount_cents) VALUES (?, ?, ?, ?)', [
        user.id, day, category, amount,
      ]);
    }
  });
  return {
    dateKey: day,
    amounts: Object.fromEntries(amounts),
    totalCents: amounts.reduce((sum, [, amount]) => sum + amount, 0),
  };
}

async function deleteSpending({ db, user }) {
  await db.run('DELETE FROM spending WHERE user_id = ?', [user.id]);
  return { ok: true };
}

// ---------- Rewards: points, spins and claims ----------

// Same as WHEEL_PRIZES and CLAIMABLE_REWARDS in the app's src/constants
const WHEEL_POINTS = [15, 30, 50, 75, 100, 150];
const CLAIMABLE = {
  'coffee-perk': { title: 'Coffee shop perk', costPoints: 100 },
  'fast-food-discount': { title: 'Fast-food discount', costPoints: 250 },
  'retail-coupon': { title: 'Retail coupon', costPoints: 500 },
};
const SPIN_MILESTONE = 3; // a spin for every 3 days logged in a row

async function ensureBalance(db, userId) {
  try {
    await db.run('INSERT INTO reward_balances (user_id, points, spins_available) VALUES (?, 0, 0)', [userId]);
  } catch (error) {
    if (!db.isDuplicate(error)) throw error;
  }
}

/** Points, spins, earned spins, spin results and claims, in the app's QuestProgress shape. */
async function getRewards({ db, user }) {
  const [balance] = await db.all('SELECT * FROM reward_balances WHERE user_id = ?', [user.id]);
  const awards = await db.all(
    'SELECT * FROM reward_spin_awards WHERE user_id = ? ORDER BY awarded_at, epoch_start, streak_length',
    [user.id],
  );
  const history = await db.all('SELECT * FROM reward_history WHERE user_id = ? ORDER BY created_at, id', [user.id]);
  return {
    points: balance?.points ?? 0,
    spinsAvailable: balance?.spins_available ?? 0,
    spinAwards: awards.map((row) => ({
      epochStart: row.epoch_start,
      streakLength: row.streak_length,
      awardedAt: row.awarded_at,
    })),
    spinResults: history
      .filter((row) => row.kind === 'spin')
      .map((row) => ({ id: row.id, prizePoints: row.points, spunAt: row.created_at })),
    claims: history
      .filter((row) => row.kind === 'claim')
      .map((row) => ({
        id: row.id, rewardId: row.reward_id, title: row.title, costPoints: row.points, claimedAt: row.created_at,
      })),
  };
}

/**
 * Gives the spins the app says are earned. Each one is checked: every day in
 * that streak must really have spending logged. Spins already given are skipped.
 */
async function awardSpins(ctx) {
  const { db, user, body, today } = ctx;
  const awards = Array.isArray(body.awards) ? body.awards.slice(0, 20) : [];
  await ensureBalance(db, user.id);
  for (const award of awards) {
    const start = dateKey(award?.epochStart, 'epochStart');
    const length = award?.streakLength;
    if (!Number.isInteger(length) || length < SPIN_MILESTONE || length % SPIN_MILESTONE !== 0 || length > 3650) {
      throw new ApiError(400, 'streakLength must be a multiple of 3.');
    }
    const end = addDays(start, length - 1);
    if (end > today) throw new ApiError(400, 'That streak has not happened yet.');
    const [logged] = await db.all(
      'SELECT COUNT(DISTINCT spent_on) AS days FROM spending WHERE user_id = ? AND spent_on >= ? AND spent_on <= ?',
      [user.id, start, end],
    );
    if (Number(logged.days) !== length) throw new ApiError(400, 'Spending was not logged every day of that streak.');
    try {
      await db.transaction(async (tx) => {
        await tx.run(
          'INSERT INTO reward_spin_awards (user_id, epoch_start, streak_length, awarded_at) VALUES (?, ?, ?, ?)',
          [user.id, start, length, new Date().toISOString()],
        );
        await tx.run('UPDATE reward_balances SET spins_available = spins_available + 1 WHERE user_id = ?', [user.id]);
      });
    } catch (error) {
      if (!db.isDuplicate(error)) throw error; // already given
    }
  }
  return getRewards(ctx);
}

/** Uses one spin. The server picks the prize, so it cannot be changed in the browser. */
async function spin(ctx) {
  const { db, user } = ctx;
  await ensureBalance(db, user.id);
  const prizePoints = WHEEL_POINTS[randomInt(WHEEL_POINTS.length)];
  await db.transaction(async (tx) => {
    const changed = await tx.run(
      `UPDATE reward_balances SET spins_available = spins_available - 1, points = points + ?
       WHERE user_id = ? AND spins_available > 0`,
      [prizePoints, user.id],
    );
    if (changed === 0) throw new ApiError(409, 'You have no spins left.');
    await tx.run(
      'INSERT INTO reward_history (id, user_id, kind, reward_id, title, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [randomUUID(), user.id, 'spin', null, null, prizePoints, new Date().toISOString()],
    );
  });
  return { prizePoints, rewards: await getRewards(ctx) };
}

/** Spends points on a reward. */
async function claim(ctx) {
  const { db, user, body } = ctx;
  const rewardId = oneOf(body.rewardId, Object.keys(CLAIMABLE), 'rewardId');
  const reward = CLAIMABLE[rewardId];
  await ensureBalance(db, user.id);
  await db.transaction(async (tx) => {
    const changed = await tx.run(
      'UPDATE reward_balances SET points = points - ? WHERE user_id = ? AND points >= ?',
      [reward.costPoints, user.id, reward.costPoints],
    );
    if (changed === 0) throw new ApiError(409, 'You do not have enough points yet.');
    await tx.run(
      'INSERT INTO reward_history (id, user_id, kind, reward_id, title, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [randomUUID(), user.id, 'claim', rewardId, reward.title, reward.costPoints, new Date().toISOString()],
    );
  });
  return getRewards(ctx);
}

/** Used by "Reset progress" and "Start over" in Settings. */
async function deleteRewards({ db, user }) {
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM reward_history WHERE user_id = ?', [user.id]);
    await tx.run('DELETE FROM reward_spin_awards WHERE user_id = ?', [user.id]);
    await tx.run('DELETE FROM reward_balances WHERE user_id = ?', [user.id]);
  });
  return { ok: true };
}

// ---------- Check your budget before spending ----------

/** Left to spend = budget - already spent this day or week. Bills are tracked separately. */
async function getBudget(ctx) {
  const { db, user, today } = ctx;
  const settings = await getSettings(ctx);
  if (!settings) throw new ApiError(409, 'Set up your budget first.');
  const period = getPeriod(today, settings.periodType, settings.weekStartDay);
  const [spent] = await db.all(
    'SELECT COALESCE(SUM(amount_cents), 0) AS total FROM spending WHERE user_id = ? AND spent_on >= ? AND spent_on <= ?',
    [user.id, period.start, period.end],
  );
  const spentCents = Number(spent.total);
  return {
    periodType: settings.periodType,
    periodStart: period.start,
    periodEnd: period.end,
    budgetCents: settings.budgetCents,
    spentCents,
    leftToSpendCents: settings.budgetCents - spentCents,
  };
}

/** Answers "can I afford this?" without saving anything. */
async function checkBudget(ctx) {
  const amountCents = cents(ctx.body.amountCents, 'Amount');
  const budget = await getBudget(ctx);
  const leftAfterCents = budget.leftToSpendCents - amountCents;
  return { ...budget, amountCents, leftAfterCents, withinBudget: leftAfterCents >= 0 };
}

// ---------- Savings goals ----------

function showGoal(row) {
  return {
    id: row.id,
    title: row.title,
    targetCents: row.target_cents,
    savedCents: row.saved_cents,
    targetDate: row.target_date,
    percent: Math.min(100, Math.floor((row.saved_cents * 100) / row.target_cents)),
  };
}

async function findGoal(db, user, id) {
  const [row] = await db.all('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?', [id, user.id]);
  if (!row) throw new ApiError(404, 'Savings goal not found.');
  return row;
}

async function listGoals({ db, user }) {
  const rows = await db.all('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY title', [user.id]);
  return rows.map(showGoal);
}

async function createGoal({ db, user, body }) {
  const id = randomUUID();
  await db.run('INSERT INTO savings_goals (id, user_id, title, target_cents, target_date) VALUES (?, ?, ?, ?, ?)', [
    id,
    user.id,
    text(body.title, 'goal name'),
    cents(body.targetCents, 'Target'),
    body.targetDate ? dateKey(body.targetDate, 'targetDate') : null,
  ]);
  return showGoal(await findGoal(db, user, id));
}

/** A positive amount adds money to the goal, a negative amount takes it out. */
async function addToGoal({ db, user, body, params }) {
  const amount = cents(body.amountCents, 'Amount', -MAX_CENTS);
  if (amount === 0) throw new ApiError(400, 'Enter an amount.');
  await findGoal(db, user, params[0]);
  const changed = await db.run(
    `UPDATE savings_goals SET saved_cents = saved_cents + ?
     WHERE id = ? AND user_id = ? AND saved_cents + ? >= 0 AND saved_cents + ? <= ?`,
    [amount, params[0], user.id, amount, amount, MAX_CENTS],
  );
  if (changed === 0) {
    throw new ApiError(400, amount < 0 ? 'You have not saved that much yet.' : 'That is more than a goal can hold.');
  }
  return showGoal(await findGoal(db, user, params[0]));
}

async function deleteGoal({ db, user, params }) {
  await findGoal(db, user, params[0]);
  await db.run('DELETE FROM savings_goals WHERE id = ? AND user_id = ?', [params[0], user.id]);
  return { ok: true };
}

// ---------- Subscriptions and bills ----------

// Every bill column, plus the date it was last marked as paid
const BILL_COLUMNS = `bills.*, (SELECT MAX(paid_on) FROM bill_payments
  WHERE bill_payments.bill_id = bills.id AND bill_payments.user_id = bills.user_id) AS last_paid_on`;

function showBill(row, today) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    amountCents: row.amount_cents,
    frequency: row.frequency,
    nextDue: row.next_due,
    daysUntilDue: daysBetween(today, row.next_due), // negative = overdue
    lastPaidOn: row.last_paid_on ?? null, // when it was last marked as paid, or null
  };
}

function readBill(body) {
  const nextDue = dateKey(body.nextDue, 'nextDue');
  return [
    text(body.title, 'bill name'),
    oneOf(body.category ?? 'subscriptions', CATEGORIES, 'Category'),
    cents(body.amountCents, 'Amount'),
    oneOf(body.frequency, FREQUENCIES, 'frequency'),
    nextDue,
    Number(nextDue.slice(8)),
  ];
}

async function findBill(db, user, id) {
  const [row] = await db.all(`SELECT ${BILL_COLUMNS} FROM bills WHERE id = ? AND user_id = ?`, [id, user.id]);
  if (!row) throw new ApiError(404, 'Bill not found.');
  return row;
}

async function listBills({ db, user, today }) {
  const rows = await db.all(`SELECT ${BILL_COLUMNS} FROM bills WHERE user_id = ? ORDER BY next_due, title`, [user.id]);
  const perYear = { weekly: 52, monthly: 12, yearly: 1 };
  const yearly = rows.reduce((sum, row) => sum + row.amount_cents * perYear[row.frequency], 0);
  return { monthlyTotalCents: Math.round(yearly / 12), bills: rows.map((row) => showBill(row, today)) };
}

async function createBill({ db, user, body, today }) {
  const id = randomUUID();
  await db.run(
    `INSERT INTO bills (title, category, amount_cents, frequency, next_due, due_day, id, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [...readBill(body), id, user.id],
  );
  return showBill(await findBill(db, user, id), today);
}

async function updateBill({ db, user, body, params, today }) {
  const old = await findBill(db, user, params[0]);
  const values = readBill(body);
  // Keep the original day (like the 31st) when the due date was not changed
  if (body.nextDue === old.next_due) values[5] = old.due_day;
  await db.run(
    `UPDATE bills SET title = ?, category = ?, amount_cents = ?, frequency = ?, next_due = ?, due_day = ?
     WHERE id = ? AND user_id = ?`,
    [...values, params[0], user.id],
  );
  return showBill(await findBill(db, user, params[0]), today);
}

/**
 * Marks a bill as paid: moves it to the next due date and saves it in the payment history.
 * Bills are not spending, so this never changes the budget or the win streak.
 * This only updates the app. It does not send any real money.
 */
async function payBill({ db, user, body, params, today }) {
  const bill = await findBill(db, user, params[0]);
  const alreadyPaid = new ApiError(409, 'That payment was already marked as paid.');
  // dueDate must match, so tapping the button twice cannot pay two months
  if (dateKey(body.dueDate, 'dueDate') !== bill.next_due) throw alreadyPaid;
  await db.transaction(async (tx) => {
    const changed = await tx.run('UPDATE bills SET next_due = ? WHERE id = ? AND user_id = ? AND next_due = ?', [
      nextDueDate(bill.next_due, bill.frequency, bill.due_day), bill.id, user.id, bill.next_due,
    ]);
    if (changed === 0) throw alreadyPaid;
    await tx.run(
      `INSERT INTO bill_payments (id, user_id, bill_id, title, category, amount_cents, due_date, paid_on)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [randomUUID(), user.id, bill.id, bill.title, bill.category, bill.amount_cents, bill.next_due, today],
    );
  });
  return showBill(await findBill(db, user, bill.id), today);
}

/** Every bill marked as paid, newest first. */
async function listPayments({ db, user }) {
  const rows = await db.all(
    'SELECT * FROM bill_payments WHERE user_id = ? ORDER BY paid_on DESC, due_date DESC, title',
    [user.id],
  );
  return rows.map((row) => ({
    id: row.id,
    billId: row.bill_id,
    title: row.title,
    category: row.category,
    amountCents: row.amount_cents,
    dueDate: row.due_date,
    paidOn: row.paid_on,
  }));
}

async function deleteBill({ db, user, params }) {
  await findBill(db, user, params[0]);
  await db.run('DELETE FROM bills WHERE id = ? AND user_id = ?', [params[0], user.id]);
  return { ok: true };
}

// ---------- Routes ----------

async function health({ db }) {
  await db.all('SELECT 1 AS ok');
  return { ok: true, database: 'connected' };
}

const PUBLIC_ROUTES = [
  ['GET', /^\/api\/health$/, health],
  ['POST', /^\/api\/auth\/signup$/, signup],
  ['POST', /^\/api\/auth\/login$/, login],
];

// These need the header: Authorization: Bearer <token>
const PRIVATE_ROUTES = [
  ['POST', /^\/api\/auth\/logout$/, logout],
  ['GET', /^\/api\/me$/, getMe],
  ['PUT', /^\/api\/profile$/, saveProfile],
  ['PUT', /^\/api\/account$/, updateAccount],
  ['PUT', /^\/api\/account\/password$/, changePassword],
  ['GET', /^\/api\/settings$/, getSettings],
  ['PUT', /^\/api\/settings$/, saveSettings],
  ['DELETE', /^\/api\/settings$/, deleteSettings],
  ['GET', /^\/api\/payday$/, getPayday],
  ['PUT', /^\/api\/payday$/, savePayday],
  ['DELETE', /^\/api\/payday$/, deletePayday],
  ['GET', /^\/api\/limits$/, listLimits],
  ['PUT', /^\/api\/limits\/(\w+)$/, saveLimit],
  ['DELETE', /^\/api\/limits\/(\w+)$/, deleteLimit],
  ['GET', /^\/api\/spending$/, listSpending],
  ['DELETE', /^\/api\/spending$/, deleteSpending],
  ['PUT', /^\/api\/spending\/([\d-]+)$/, saveSpending],
  ['GET', /^\/api\/rewards$/, getRewards],
  ['POST', /^\/api\/rewards\/awards$/, awardSpins],
  ['POST', /^\/api\/rewards\/spin$/, spin],
  ['POST', /^\/api\/rewards\/claim$/, claim],
  ['DELETE', /^\/api\/rewards$/, deleteRewards],
  ['GET', /^\/api\/budget$/, getBudget],
  ['POST', /^\/api\/budget\/check$/, checkBudget],
  ['GET', /^\/api\/savings$/, listGoals],
  ['POST', /^\/api\/savings$/, createGoal],
  ['POST', /^\/api\/savings\/([\w-]+)\/add$/, addToGoal],
  ['DELETE', /^\/api\/savings\/([\w-]+)$/, deleteGoal],
  ['GET', /^\/api\/bills$/, listBills],
  ['POST', /^\/api\/bills$/, createBill],
  ['GET', /^\/api\/bills\/payments$/, listPayments],
  ['PUT', /^\/api\/bills\/([\w-]+)$/, updateBill],
  ['POST', /^\/api\/bills\/([\w-]+)\/pay$/, payBill],
  ['DELETE', /^\/api\/bills\/([\w-]+)$/, deleteBill],
];

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ApiError(400, 'Request body must be JSON.');
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError(400, 'Request body must be a JSON object.');
  }
  return body;
}

async function handle(db, req) {
  const url = new URL(req.url, 'http://localhost');
  const match = (routes) =>
    routes.find(([method, pattern]) => method === req.method && pattern.test(url.pathname));
  const ctx = { db, query: url.searchParams };
  let route = match(PUBLIC_ROUTES);

  if (!route) {
    route = match(PRIVATE_ROUTES);
    if (!route) throw new ApiError(404, 'Not found.');
    const token = /^Bearer (\w+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
    ctx.tokenHash = hashToken(token);
    [ctx.user] = await db.all(
      `SELECT users.id, users.full_name, users.email FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
      [ctx.tokenHash, Date.now()],
    );
    if (!ctx.user) throw new ApiError(401, 'Sign in first.');
  }

  // The app can send ?today=YYYY-MM-DD so "today" matches the user's own device
  ctx.today = dateKey(url.searchParams.get('today') ?? localToday(), 'today');
  ctx.params = route[1].exec(url.pathname).slice(1);
  ctx.body = await readBody(req);
  return route[2](ctx);
}

// ---------- Web app ----------

const FILE_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/**
 * Sends a file from the built web app (backend/public). Any page that is not a file,
 * like /settings, gets index.html so the app can open that page itself.
 */
async function serveWeb(webDir, req, res) {
  const root = resolve(webDir);
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(join(root, path));
  const inside = file.startsWith(root + sep);
  try {
    if (!inside) throw new Error('outside');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': FILE_TYPES[extname(file)] ?? 'application/octet-stream' }).end(data);
  } catch {
    try {
      const html = await readFile(join(root, 'index.html'));
      res.writeHead(200, { 'Content-Type': FILE_TYPES['.html'] }).end(html);
    } catch {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Not found.' }));
    }
  }
}

/** webDir is optional. When set, the backend also hands out the web app. */
export function createApp(db, { corsOrigin, webDir }) {
  return createServer(async (req, res) => {
    const isApi = new URL(req.url, 'http://localhost').pathname.startsWith('/api');
    if (webDir && !isApi && req.method === 'GET') {
      await serveWeb(webDir, req, res);
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    let status = 200;
    let result;
    try {
      result = await handle(db, req);
    } catch (error) {
      status = error instanceof ApiError ? error.status : 500;
      if (status === 500) console.error(error);
      result = { error: status === 500 ? 'Something went wrong on the server.' : error.message };
    }
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
  });
}
