import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { createApp } from '../src/app.js';
import { getPeriod, isDateKey, nextDueDate, previousDueDate } from '../src/dates.js';

/** Starts the real backend on a spare port and calls it the way the app will. */
export function runSuite(openDatabase) {
  let db;
  let server;
  let base;
  let token;

  async function call(method, path, body, useToken = token) {
    const url = new URL(base + path);
    if (!url.searchParams.has('today')) url.searchParams.set('today', '2026-12-09'); // a Wednesday
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${useToken}` },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }

  before(async () => {
    db = await openDatabase();
    server = createApp(db, { corsOrigin: 'http://localhost:8081' });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    server?.closeAllConnections();
    server?.close();
    await db?.close();
  });

  test('dates: weeks, short months and leap years', () => {
    assert.deepEqual(getPeriod('2026-12-09', 'weekly', 0), { start: '2026-12-06', end: '2026-12-12' });
    assert.deepEqual(getPeriod('2026-12-06', 'weekly', 1), { start: '2026-11-30', end: '2026-12-06' });
    assert.equal(nextDueDate('2027-01-31', 'monthly', 31), '2027-02-28');
    assert.equal(nextDueDate('2027-02-28', 'monthly', 31), '2027-03-31');
    assert.equal(nextDueDate('2026-12-15', 'monthly', 15), '2027-01-15');
    assert.equal(nextDueDate('2028-02-29', 'yearly', 29), '2029-02-28');
    assert.equal(isDateKey('2026-02-30'), false);
    assert.equal(nextDueDate('2026-12-11', 'biweekly', 11), '2026-12-25');
    assert.equal(previousDueDate('2027-03-31', 'monthly', 31), '2027-02-28');
  });

  test('accounts: sign up, log in, reject bad input', async () => {
    const person = { fullName: 'Test User', email: 'Test@Example.com', password: 'password1' };
    assert.equal((await call('GET', '/me', undefined, '')).status, 401);
    const created = await call('POST', '/auth/signup', person);
    assert.equal(created.status, 200);
    assert.equal((await call('POST', '/auth/signup', person)).status, 409);
    assert.equal((await call('POST', '/auth/signup', { ...person, password: 'short' })).status, 400);
    assert.equal((await call('POST', '/auth/login', { email: person.email, password: 'wrong' })).status, 401);
    assert.equal((await call('POST', '/auth/login', '{bad json')).status, 400);
    const login = await call('POST', '/auth/login', { email: 'test@example.com', password: 'password1' });
    token = login.data.token;
    assert.equal((await call('GET', '/me')).data.email, 'test@example.com');
    const [row] = await db.all('SELECT password_hash FROM users');
    assert.ok(!row.password_hash.includes('password1'));
  });

  test('budget: check before spending', async () => {
    assert.equal((await call('GET', '/budget')).status, 409);
    assert.equal((await call('PUT', '/settings', { periodType: 'weekly', budgetCents: -5 })).status, 400);
    const saved = await call('PUT', '/settings', { periodType: 'weekly', budgetCents: 20000 });
    assert.equal(saved.data.trackingStart, '2026-12-09');
    await call('PUT', '/spending/2026-12-05', { amounts: { other: 9999 } }); // last week, not counted
    await call('PUT', '/spending/2026-12-08', { amounts: { groceries: 100 } });
    await call('PUT', '/spending/2026-12-08', { amounts: { groceries: 5000, restaurants: 1500 } });
    const yes = await call('POST', '/budget/check', { amountCents: 13500 });
    assert.equal(yes.data.spentCents, 6500);
    assert.equal(yes.data.leftAfterCents, 0);
    assert.equal(yes.data.withinBudget, true);
    const no = await call('POST', '/budget/check', { amountCents: 13501 });
    assert.equal(no.data.withinBudget, false);
    assert.equal((await call('GET', '/spending')).data.length, 2);
    assert.equal((await call('PUT', '/spending/2026-12-10', { amounts: { other: 1 } })).status, 400);
    assert.equal((await call('PUT', '/spending/2026-12-08', { amounts: { candy: 1 } })).status, 400);
    assert.equal((await call('GET', '/budget')).data.spentCents, 6500);
  });

  test('bills: due dates, paying once, budget impact', async () => {
    const music = { title: 'Music', amountCents: 1200, frequency: 'monthly', nextDue: '2026-12-11' };
    const bill = (await call('POST', '/bills', music)).data;
    await call('POST', '/bills', {
      title: 'Car insurance', category: 'transportation', amountCents: 60000, frequency: 'yearly', nextDue: '2027-03-01',
    });
    assert.equal(bill.daysUntilDue, 2);
    assert.equal(bill.lastPaidOn, null);
    const list = (await call('GET', '/bills')).data;
    assert.equal(list.monthlyTotalCents, 6200);
    assert.equal(list.bills[0].title, 'Music');
    // Bills do not count against the spending budget
    assert.equal((await call('GET', '/budget')).data.leftToSpendCents, 13500);

    const pay = () => call('POST', `/bills/${bill.id}/pay`, { dueDate: '2026-12-11' });
    const results = await Promise.all([pay(), pay()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const budget = (await call('GET', '/budget')).data;
    assert.equal(budget.spentCents, 6500); // paying a bill is not spending
    assert.equal(budget.leftToSpendCents, 13500);

    const next = await call('POST', `/bills/${bill.id}/pay`, { dueDate: '2027-01-11' });
    assert.equal(next.data.nextDue, '2027-02-11');
    assert.equal(next.data.lastPaidOn, '2026-12-09');
    assert.equal((await call('GET', '/bills')).data.bills.find((b) => b.id === bill.id).lastPaidOn, '2026-12-09');
    const payments = (await call('GET', '/bills/payments')).data;
    assert.equal(payments.length, 2);
    assert.deepEqual(payments.map((p) => p.dueDate).sort(), ['2026-12-11', '2027-01-11']);
    assert.equal(payments[0].title, 'Music');
    assert.equal(payments[0].amountCents, 1200);
    assert.equal(payments[0].paidOn, '2026-12-09');
    const edited = await call('PUT', `/bills/${bill.id}`, { ...music, amountCents: 1500, nextDue: '2026-12-01' });
    assert.equal(edited.data.daysUntilDue, -8);
    assert.equal((await call('DELETE', `/bills/${bill.id}`)).status, 200);
    assert.equal((await call('GET', '/bills')).data.bills.length, 1);
    assert.equal((await call('GET', '/bills/payments')).data.length, 2); // history stays after delete
  });

  test('savings: add, withdraw, never below zero', async () => {
    const goal = (await call('POST', '/savings', { title: 'Laptop', targetCents: 50000, targetDate: '2027-05-01' })).data;
    assert.equal(goal.targetDate, '2027-05-01');
    assert.equal((await call('POST', `/savings/${goal.id}/add`, { amountCents: 12500 })).data.percent, 25);
    assert.equal((await call('POST', `/savings/${goal.id}/add`, { amountCents: -2500 })).data.savedCents, 10000);
    assert.equal((await call('POST', `/savings/${goal.id}/add`, { amountCents: -10001 })).status, 400);
    assert.equal((await call('GET', '/savings')).data[0].savedCents, 10000);
  });

  test('privacy: another user cannot see or change your data', async () => {
    const other = (await call('POST', '/auth/signup', {
      fullName: 'Other', email: 'other@example.com', password: 'password2',
    })).data.token;
    const goal = (await call('GET', '/savings')).data[0];
    const bill = (await call('GET', '/bills')).data.bills[0];
    assert.deepEqual((await call('GET', '/savings', undefined, other)).data, []);
    assert.deepEqual((await call('GET', '/spending', undefined, other)).data, []);
    assert.equal((await call('POST', `/savings/${goal.id}/add`, { amountCents: 1 }, other)).status, 404);
    assert.equal((await call('POST', `/bills/${bill.id}/pay`, { dueDate: bill.nextDue }, other)).status, 404);
    assert.equal((await call('DELETE', `/bills/${bill.id}`, undefined, other)).status, 404);
    assert.deepEqual((await call('GET', '/bills/payments', undefined, other)).data, []);
  });

  test('reset: deletes only your own spending and budget', async () => {
    const person = { fullName: 'Third', email: 'third@example.com', password: 'password3' };
    const third = (await call('POST', '/auth/signup', person)).data.token;
    await call('PUT', '/settings', { periodType: 'daily', budgetCents: 1000 }, third);
    await call('PUT', '/spending/2026-12-09', { amounts: { other: 500 } }, third);
    assert.equal((await call('DELETE', '/spending', undefined, third)).status, 200);
    assert.deepEqual((await call('GET', '/spending', undefined, third)).data, []);
    assert.equal((await call('GET', '/settings', undefined, third)).data.budgetCents, 1000);
    assert.equal((await call('DELETE', '/settings', undefined, third)).status, 200);
    assert.equal((await call('GET', '/settings', undefined, third)).data, null);
    assert.ok((await call('GET', '/spending')).data.length > 0);
    assert.equal((await call('GET', '/settings')).data.budgetCents, 20000);
  });

  test('rewards: spins and claims are checked on the server', async () => {
    const empty = (await call('GET', '/rewards')).data;
    assert.deepEqual([empty.points, empty.spinsAvailable], [0, 0]);
    // Only 2 days logged so far, so a 3-day spin is refused
    await call('PUT', '/spending/2026-12-07', { amounts: { other: 100 } });
    const early = await call('POST', '/rewards/awards', { awards: [{ epochStart: '2026-12-07', streakLength: 3 }] });
    assert.equal(early.status, 400);
    await call('PUT', '/spending/2026-12-09', { amounts: { other: 100 } });
    const award = { epochStart: '2026-12-07', streakLength: 3 };
    const given = await call('POST', '/rewards/awards', { awards: [award, award] });
    assert.equal(given.data.spinsAvailable, 1); // the same spin is only given once
    assert.equal((await call('POST', '/rewards/awards', { awards: [award] })).data.spinsAvailable, 1);
    assert.equal((await call('POST', '/rewards/awards', { awards: [{ epochStart: '2026-12-08', streakLength: 4 }] })).status, 400);

    const spins = await Promise.all([call('POST', '/rewards/spin'), call('POST', '/rewards/spin')]);
    assert.deepEqual(spins.map((r) => r.status).sort(), [200, 409]); // one spin, used once
    const won = spins.find((r) => r.status === 200).data;
    assert.ok([15, 30, 50, 75, 100, 150].includes(won.prizePoints));
    assert.equal(won.rewards.points, won.prizePoints);
    assert.equal(won.rewards.spinResults.length, 1);

    assert.equal((await call('POST', '/rewards/claim', { rewardId: 'retail-coupon' })).status, 409);
    assert.equal((await call('POST', '/rewards/claim', { rewardId: 'free-car' })).status, 400);
    assert.equal((await call('DELETE', '/rewards')).status, 200);
    assert.equal((await call('GET', '/rewards')).data.spinAwards.length, 0);
  });

  test('profile: avatar and theme', async () => {
    const me = (await call('GET', '/me')).data;
    assert.equal(me.avatarIcon, null);
    assert.equal(me.theme, 'default');
    const saved = await call('PUT', '/profile', { avatarIcon: 'rocket', avatarColor: '#7C3AED', theme: 'ocean' });
    assert.equal(saved.data.avatarIcon, 'rocket');
    assert.equal((await call('GET', '/me')).data.theme, 'ocean');
    const login = await call('POST', '/auth/login', { email: 'test@example.com', password: 'password1' });
    assert.equal(login.data.user.avatarColor, '#7C3AED');
    token = login.data.token;
    assert.equal((await call('PUT', '/profile', { avatarIcon: 'dragon', avatarColor: null, theme: 'ocean' })).status, 400);
    assert.equal((await call('PUT', '/profile', { avatarIcon: null, avatarColor: '#000000', theme: 'ocean' })).status, 400);
    assert.equal((await call('PUT', '/profile', { avatarIcon: null, avatarColor: null, theme: 'neon' })).status, 400);
    const reset = await call('PUT', '/profile', { avatarIcon: null, avatarColor: null, theme: 'default' });
    assert.equal(reset.data.avatarIcon, null);
    assert.equal(reset.data.theme, 'default');
  });

  test('personal info: name, email and password', async () => {
    const updated = await call('PUT', '/account', { fullName: 'New Name', email: 'New@Example.com' });
    assert.equal(updated.data.fullName, 'New Name');
    assert.equal(updated.data.email, 'new@example.com');
    assert.equal((await call('PUT', '/account', { fullName: 'X', email: 'other@example.com' })).status, 409);
    assert.equal((await call('PUT', '/account', { fullName: '', email: 'new@example.com' })).status, 400);

    const other = (await call('POST', '/auth/login', { email: 'new@example.com', password: 'password1' })).data.token;
    const wrong = await call('PUT', '/account/password', { currentPassword: 'nope', newPassword: 'password9' });
    assert.equal(wrong.status, 400);
    const weak = await call('PUT', '/account/password', { currentPassword: 'password1', newPassword: 'short' });
    assert.equal(weak.status, 400);
    const ok = await call('PUT', '/account/password', { currentPassword: 'password1', newPassword: 'password9' });
    assert.equal(ok.status, 200);
    assert.equal((await call('GET', '/me')).status, 200); // this device stays signed in
    assert.equal((await call('GET', '/me', undefined, other)).status, 401); // other devices are signed out
    assert.equal((await call('POST', '/auth/login', { email: 'new@example.com', password: 'password1' })).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: 'new@example.com', password: 'password9' })).status, 200);
  });

  test('payday: countdown, rolls forward, start over clears it', async () => {
    assert.equal((await call('GET', '/payday')).data, null);
    assert.equal((await call('PUT', '/payday', { frequency: 'daily', nextPayday: '2026-12-11' })).status, 400);
    assert.equal((await call('PUT', '/payday', { frequency: 'weekly', nextPayday: '2026-02-30' })).status, 400);
    assert.equal((await call('PUT', '/payday', { frequency: 'weekly', nextPayday: '2029-01-01' })).status, 400);

    const saved = (await call('PUT', '/payday', { frequency: 'biweekly', nextPayday: '2026-12-11' })).data;
    assert.deepEqual(saved, {
      frequency: 'biweekly', nextPayday: '2026-12-11', lastPayday: '2026-11-27', daysUntil: 2, periodDays: 14,
    });
    assert.equal((await call('GET', '/payday?today=2026-12-11')).data.daysUntil, 0); // payday is today
    const later = (await call('GET', '/payday?today=2026-12-12')).data;
    assert.equal(later.nextPayday, '2026-12-25');
    assert.equal(later.daysUntil, 13);

    // Monthly on the 31st uses the last day of short months
    await call('PUT', '/payday', { frequency: 'monthly', nextPayday: '2026-12-31' });
    const feb = (await call('GET', '/payday?today=2027-02-10')).data;
    assert.equal(feb.nextPayday, '2027-02-28');
    assert.equal(feb.lastPayday, '2027-01-31');
    assert.equal((await call('GET', '/payday?today=2027-03-01')).data.nextPayday, '2027-03-31');

    const person = { fullName: 'Payday', email: 'payday@example.com', password: 'password4' };
    const other = (await call('POST', '/auth/signup', person)).data.token;
    assert.equal((await call('GET', '/payday', undefined, other)).data, null); // private to each user
    await call('PUT', '/payday', { frequency: 'weekly', nextPayday: '2026-12-11' }, other);
    await call('DELETE', '/settings', undefined, other);
    assert.equal((await call('GET', '/payday', undefined, other)).data, null);
    assert.equal((await call('GET', '/payday')).data.frequency, 'monthly');
    assert.equal((await call('DELETE', '/payday')).status, 200);
    assert.equal((await call('GET', '/payday')).data, null);
  });

  test('category limits: weekly and monthly, close and over', async () => {
    const person = { fullName: 'Limits', email: 'limits@example.com', password: 'password5' };
    const me = (await call('POST', '/auth/signup', person)).data.token;
    // Weeks start on Monday, so this week is Dec 7 to Dec 13
    await call('PUT', '/settings', { periodType: 'daily', budgetCents: 50000, weekStartDay: 1 }, me);
    await call('PUT', '/spending/2026-12-01', { amounts: { groceries: 30000 } }, me);
    await call('PUT', '/spending/2026-12-06', { amounts: { restaurants: 4000 } }, me); // last week
    await call('PUT', '/spending/2026-12-08', { amounts: { restaurants: 7000 } }, me);
    assert.deepEqual((await call('GET', '/limits', undefined, me)).data, []);

    assert.equal((await call('PUT', '/limits/candy', { limitCents: 100, period: 'weekly' }, me)).status, 400);
    assert.equal((await call('PUT', '/limits/restaurants', { limitCents: 0, period: 'weekly' }, me)).status, 400);
    assert.equal((await call('PUT', '/limits/restaurants', { limitCents: 100, period: 'daily' }, me)).status, 400);

    const food = (await call('PUT', '/limits/restaurants', { limitCents: 10000, period: 'weekly' }, me)).data;
    assert.deepEqual(food, {
      category: 'restaurants', period: 'weekly', limitCents: 10000, spentCents: 7000, leftCents: 3000,
      percent: 70, status: 'ok', start: '2026-12-07', end: '2026-12-13',
    });
    await call('PUT', '/spending/2026-12-09', { amounts: { restaurants: 1500, groceries: 2000 } }, me);
    const groceries = (await call('PUT', '/limits/groceries', { limitCents: 30000, period: 'monthly' }, me)).data;
    assert.equal(groceries.spentCents, 32000);
    assert.equal(groceries.leftCents, -2000);
    assert.equal(groceries.status, 'over');
    assert.equal(groceries.start, '2026-12-01');
    assert.equal(groceries.end, '2026-12-31');

    const list = (await call('GET', '/limits', undefined, me)).data;
    assert.deepEqual(list.map((l) => [l.category, l.status, l.percent]), [
      ['groceries', 'over', 107],
      ['restaurants', 'close', 85],
    ]);
    // Editing a limit replaces it
    const edited = (await call('PUT', '/limits/restaurants', { limitCents: 20000, period: 'monthly' }, me)).data;
    assert.equal(edited.spentCents, 12500);
    assert.equal((await call('GET', '/limits', undefined, me)).data.length, 2);

    assert.deepEqual((await call('GET', '/limits')).data, []); // private to each user
    assert.equal((await call('DELETE', '/limits/groceries', undefined, me)).status, 200);
    assert.equal((await call('GET', '/limits', undefined, me)).data.length, 1);
    await call('DELETE', '/settings', undefined, me); // start over clears limits
    assert.deepEqual((await call('GET', '/limits', undefined, me)).data, []);
  });

  test('log out ends the session', async () => {
    assert.equal((await call('POST', '/auth/logout')).status, 200);
    assert.equal((await call('GET', '/me')).status, 401);
  });
}
