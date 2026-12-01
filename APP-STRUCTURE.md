# BudgetQuest — App Structure

A simple guide to how the app is organized and how the pieces work together.

## What it is

A demo budgeting game. You set a budget, log what you spend each day or week, and "win" if you stay under. Winning builds a streak, and streaks unlock fake rewards. Everything is saved in the browser — there is no server.

## The folders (`src/`)

| Folder | What it does |
|---|---|
| `app/` | The screens you see (one file = one screen) |
| `components/` | Reusable building blocks (buttons, cards, progress bars) |
| `store/` | Shared app state (who's logged in, their data) |
| `storage/` | Saves/loads data from the browser |
| `lib/` | The math (money, dates, streaks, rewards) |
| `constants/` | Colors, demo users, reward list |
| `types.ts` | Shared data shapes |

## The screens (`src/app/`)

Think of it as a flow:

1. **`index`** – the front door. Sends you to login, setup, or home depending on your state.
2. **`login`** – sign in with email/password, or tap a demo account.
3. **`onboarding`** – pick daily or weekly, set a budget.
4. **`(app)/home`** – your dashboard: spent vs budget, streak, next reward.
5. **`(app)/history`** – past check-ins and your win/loss record.
6. **`(app)/rewards`** – badges you've unlocked (or are working toward).
7. **`(app)/settings`** – change budget, log out, reset progress.
8. **`checkin`** – enter how much you spent.
9. **`result`** – the "You won!" or "Over budget" screen.

The `(app)` group is the logged-in area with the top navigation bar.

## How data flows

```
Login → saves who you are
  ↓
Setup → saves budget + daily/weekly choice
  ↓
Check in → saves spending → checks win/lose → updates streak → unlocks rewards
  ↓
Home / History / Rewards → read and display that saved data
```

## The three key pieces

- **`store/auth-context`** – remembers who is logged in.
- **`store/app-context`** – holds the current user's budget, check-ins, streak, and rewards, and handles logging spending.
- **`storage/`** – reads/writes each user's data to `localStorage` under their own key, so accounts stay separate.

## The rules (`src/lib/`)

- **`money.ts`** – turns "$4.50" into 450 cents and formats money back.
- **`periods.ts`** – figures out today's period (day or week).
- **`streak.ts`** – counts consecutive wins.
- **`rewards.ts`** – decides which rewards are unlocked.

## The core loop

Log in → set budget → log spending each period → stay under = win → streak grows → earn rewards → repeat. If you go over, the streak resets.
