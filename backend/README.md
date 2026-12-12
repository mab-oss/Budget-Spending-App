# BudgetQuest backend

Node.js + MySQL. Send and receive JSON. Money is always in cents.

## Run it (from the `backend` folder)

1. `npm install`
2. `Copy-Item .env.example .env`, then put your MySQL password in `.env`
3. `npm run db:setup` creates the database and tables
4. `npm run test:mysql` tests everything on your MySQL server (uses a separate `budgetquest_test` database)
5. `npm start`, then open http://localhost:3000/api/health

### Use it from a phone

1. In `.env`, change `HOST=127.0.0.1` to `HOST=0.0.0.0` and restart with `npm start`.
2. If Windows asks about Node.js, allow it on **Private networks** only.
3. Keep the phone on the same Wi-Fi as the laptop.

`npm test` runs the same tests without MySQL (needs Node 22.13 or newer).

## Endpoints

All except health, signup and login need the header `Authorization: Bearer <token>`.
Add `?today=YYYY-MM-DD` to any request so "today" matches the user's device.

| Request | Send | What it does |
|---|---|---|
| GET /api/health | | Is the backend and database working? |
| POST /api/auth/signup | fullName, email, password | Creates an account, returns token and user |
| POST /api/auth/login | email, password | Returns token and user |
| POST /api/auth/logout | | Ends the session |
| GET /api/me | | Who is signed in, with their avatar and theme |
| PUT /api/account | fullName, email | Changes the name and email |
| PUT /api/account/password | currentPassword, newPassword | Changes the password and signs out other devices |
| PUT /api/profile | avatarIcon, avatarColor, theme | Saves the avatar and color theme (null avatar values mean the default) |
| GET, PUT /api/settings | periodType, budgetCents, currency, weekStartDay | Daily or weekly budget (null until set) |
| DELETE /api/settings | | Deletes the budget, so setup starts over |
| GET /api/spending | ?from= &to= (optional) | Spending by day |
| PUT /api/spending/2026-12-08 | amounts: { groceries: 2500 } | Saves one day, replacing what was there |
| DELETE /api/spending | | Deletes all of your spending |
| GET /api/rewards | | Points, spins left, spins earned, spin results and claims |
| POST /api/rewards/awards | awards: [{ epochStart, streakLength }] | Gives earned spins after checking the logged days |
| POST /api/rewards/spin | | Uses a spin. The server picks the prize. |
| POST /api/rewards/claim | rewardId | Spends points on a reward |
| DELETE /api/rewards | | Clears points, spins and claims |
| GET /api/budget | | Budget, spent and left to spend |
| POST /api/budget/check | amountCents | Can I afford this? Saves nothing |
| GET, POST /api/savings | title, targetCents, targetDate (optional) | Savings goals |
| POST /api/savings/ID/add | amountCents (negative takes money out) | Adds to a goal |
| DELETE /api/savings/ID | | Deletes a goal |
| GET, POST /api/bills | title, category, amountCents, frequency, nextDue | Subscriptions and bills, soonest first |
| PUT /api/bills/ID | same fields as POST | Edits a bill |
| POST /api/bills/ID/pay | dueDate | Marks as paid, moves to the next due date, saves it to the payment history |
| GET /api/bills/payments | | Every bill marked as paid, newest first |
| DELETE /api/bills/ID | | Stops tracking a bill |
| GET /api/payday | | Next payday, days left, last payday and days in the pay period (or `null`) |
| PUT /api/payday | frequency, nextPayday | Saves when you get paid |
| DELETE /api/payday | | Removes the payday |
| GET /api/limits | | Each category limit with spent, left, percent and status (`ok`, `close` or `over`) for this week or month |
| PUT /api/limits/CATEGORY | limitCents, period | Adds or changes a limit. `period` is weekly or monthly |
| DELETE /api/limits/CATEGORY | | Removes a limit |

Each bill also has `lastPaidOn`: the date it was last marked as paid, or `null`.

For bills, `frequency` is weekly, monthly or yearly. For payday, it is weekly, biweekly (every 2 weeks) or monthly.

## Good to know

- Left to spend = budget - spent this day or week. Bills are tracked on their own and never count against the budget or the win streak.
- Paying or deleting a bill only updates the app. It moves no real money and does not cancel the real subscription.
- The sign-up form's date of birth is not stored, because no feature uses it.
- Streaks, spins and rewards are still handled in the app, not here.
