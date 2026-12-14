# Backend code guide

What each piece of the backend does and where to find it.

## How a request works

Example: you click **Check** in "Can I afford this?"

1. `src/components/afford-card.tsx` (the screen) calls `checkBudget()` in `src/lib/budget-api.ts`.
2. `src/lib/api.ts` sends the request to the backend with your login token.
3. `handle()` in `backend/src/app.js` checks the token and finds the matching route.
4. `checkBudget()` in `backend/src/app.js` asks MySQL for your budget and spending, then does the math.
5. The answer goes back to the screen as JSON.

## Backend files

| File | What it does |
|---|---|
| `backend/src/server.js` | Starts the backend on port 3000 |
| `backend/src/app.js` | The main file: every feature and every route |
| `backend/src/db.js` | Connects to MySQL and runs the queries |
| `backend/src/auth.js` | Hashes passwords and makes login tokens |
| `backend/src/dates.js` | Works out days, weeks and the next due date |
| `backend/src/setup-db.js` | Creates the database and tables |
| `backend/database/schema.sql` | The design of the MySQL tables |
| `backend/test/suite.js` | The backend tests |
| `backend/.env` | Your MySQL password and settings (never on GitHub) |

## Functions in `backend/src/app.js`

| Feature | Function | What it does |
|---|---|---|
| Accounts | `signup` | Checks the form, hashes the password, saves the user |
| | `login` | Compares the password with the saved hash |
| | `updateAccount` | Changes the name and email |
| | `changePassword` | Checks the current password, saves the new one, signs out other devices |
| | `saveProfile` | Saves the avatar and color theme |
| | `startSession` | Gives the user a token that lasts 30 days |
| | `logout` | Deletes the session so the token stops working |
| Budget | `getSettings`, `saveSettings` | Reads and saves the daily or weekly budget |
| | `getBudget` | Works out how much is left to spend |
| | `checkBudget` | Answers "Can I afford this?" without saving anything |
| Spending | `listSpending` | Gets spending, grouped by day |
| | `saveSpending` | Saves one day, replacing what was there |
| Bills | `listBills` | Lists bills, soonest first, with the monthly total |
| | `createBill`, `updateBill`, `deleteBill` | Adds, edits and removes a bill |
| | `payBill` | Moves the due date and saves the payment to the history |
| | `BILL_COLUMNS` | Adds `lastPaidOn` to each bill, so the app can show it as paid |
| | `listPayments` | Lists every bill marked as paid, newest first |
| Savings | `listGoals`, `createGoal`, `deleteGoal` | Lists, adds and removes goals |
| | `addToGoal` | Adds or takes out money, never below $0 |
| Rewards | `getRewards` | Points, spins and claims |
| | `awardSpins` | Gives earned spins after checking every day was logged |
| | `spin` | Uses a spin, and the server picks the prize |
| | `claim` | Spends points on a reward, only if there are enough |
| Payday | `getPayday` | Finds the next payday on or after today, the days left and the last payday |
| | `savePayday`, `deletePayday` | Saves or removes when you get paid |
| Category limits | `listLimits` | Adds up each category's spending this week or month and marks it `ok`, `close` (80% or more) or `over` |
| | `limitPeriod` | Finds this week (using the budget's week start day) or this month |
| | `saveLimit`, `deleteLimit` | Adds, changes or removes a limit |
| Reset | `deleteSpending`, `deleteSettings` | Used by the reset buttons on the Settings page. `deleteSettings` also removes the payday and category limits |
| Every request | `handle` | Checks the login token and runs the right function |

## Important code

**Left to spend** (`getBudget` in `app.js`)

```js
leftToSpendCents: settings.budgetCents - spentCents,
```

Budget minus what you spent this day or week. Bills don't count, so paying a big bill never ends your win streak. Money is in cents to avoid rounding mistakes.

**Keeping passwords safe** (`hashPassword` in `auth.js`)

```js
const salt = randomBytes(16);
const hash = await scryptAsync(password, salt, 64);
```

The real password is never saved. The random salt makes two people with the same password get different hashes.

**Keeping each user's data private** (`findBill` in `app.js`)

```js
'SELECT * FROM bills WHERE id = ? AND user_id = ?'
```

`user_id` means you can only open your own bills. The `?` marks let MySQL fill in values safely, which prevents SQL injection.

**Paying a bill only once** (`payBill` in `app.js`)

```js
if (dateKey(body.dueDate, 'dueDate') !== bill.next_due) throw alreadyPaid;
```

If you double-click, the due date has already moved, so the second click is refused.

**Choosing the next due date** (`nextDueDate` in `dates.js`)

```js
Math.min(dueDay, lastDay)
```

A bill due on the 31st goes to February 28, then back to March 31.
Payday uses the same rule, and `previousDueDate` in `dates.js` goes backwards for the last payday.

## MySQL tables

| Table | What it stores |
|---|---|
| `users` | Name, email and password hash |
| `sessions` | Who is signed in |
| `settings` | Each user's budget |
| `spending` | Amount per user, day and category |
| `bills` | Subscriptions and bills |
| `bill_payments` | Every bill marked as paid |
| `reward_balances` | Points and unused spins |
| `reward_spin_awards` | Every spin earned |
| `reward_history` | Every spin result and claimed reward |
| `profiles` | Each user's avatar and color theme |
| `savings_goals` | Savings goals |
| `paydays` | When each user gets paid (next payday and how often) |
| `category_limits` | A weekly or monthly limit for one spending category |

Every other table has a `user_id` that links back to `users`.

## Scripts (run in the `backend` folder)

| Command | What it does |
|---|---|
| `npm install` | Installs `mysql2`, which lets Node.js talk to MySQL |
| `npm run db:setup` | Creates the database and tables, and keeps existing data |
| `npm start` | Starts the backend |
| `npm run test:mysql` | Runs the tests on MySQL in a separate test database |
| `npm test` | Runs the same tests without MySQL |

## App files that talk to the backend

| File | What it does |
|---|---|
| `src/lib/api.ts` | Sends every request and adds the login token |
| `src/store/auth-context.tsx` | Sign up, log in, log out and stay signed in |
| `src/store/app-context.tsx` | Loads and saves budgets and spending |
| `src/lib/budget-api.ts` | Budget, spending and "Can I afford this?" requests |
| `src/lib/bills-api.ts` | Bills requests |
| `src/lib/savings-api.ts` | Savings requests |
| `src/lib/profile-api.ts` | Avatar, personal info and password requests |
| `src/lib/rewards-api.ts` | Points, spins, rewards and reward history requests |
| `src/lib/payday-api.ts` | Payday requests |
| `src/components/payday-card.tsx` | The payday countdown on Home |
| `src/lib/limits-api.ts` | Category limit requests |
| `src/components/limits-card.tsx` | The category limits on Home |

## Files that put the app online

| File | What it does |
|---|---|
| `backend/src/app.js` (`serveWeb`) | Hands out the built web app from `backend/public`; `/api` still goes to the backend |
| `backend/src/server.js`, `backend/src/setup-db.js` | Read `.env` only if it exists, so they also work on Railway |
| `backend/package.json` (`npm start`) | Sets up the tables, then starts the backend |
| `backend/railway.json` | Tells Railway to run `npm start` |
| `scripts/fix-web-assets.mjs` | Moves the icon fonts out of a `node_modules` folder, which Railway skips |
| `.env` (main folder) | `EXPO_PUBLIC_API_URL`, the online backend address for Expo Go |
| `src/lib/api.ts` (`onlineBaseUrl`) | Uses the online backend when it is set or when opened from the online link |

## Files that control the look

| File | What it does |
|---|---|
| `src/constants/theme.ts` | All colors, including the four dark backgrounds (Default, Ocean, Forest, Sunset) |
| `src/constants/categories.ts` | Each spending category's name, icon and color |
| `src/components/category-icon.tsx` | The white category icon in a colored circle |
| `src/components/segmented-control.tsx` | Every tab bar. The selected tab is blue, and tabs can have icons |
| `src/components/savings-reminder-card.tsx` | The savings reminder on Home, with its green edge |

## Files that make the app work on a phone

| File | What it does |
|---|---|
| `src/lib/api.ts` (`apiBaseUrl`) | On a phone, uses the laptop's Wi-Fi address (from Expo Go) instead of `localhost` |
| `src/storage/native-local-storage.native.ts` | Adds browser-style storage on phones with `expo-sqlite` |
| `src/app/_layout.tsx` (`BelowStatusBar`) | Keeps every screen below the clock and battery, and above the phone's bottom buttons |
| `backend/.env` (`HOST=0.0.0.0`) | Lets the phone reach the backend over Wi-Fi |

The win streak is worked out in the app (`src/lib/wins.ts`), not in the backend.
