# What I did on BudgetQuest - Revon Moore

My role: the backend (Node.js + MySQL), and connecting the app to it.
Tools: VS Code, PowerShell, opencode (SubQ Savant 1.4 Free), Claude, MySQL, Expo Go.
Dates: December 8 to 12, 2026.

For every step and command in order, see [WORKLOG.md](WORKLOG.md).
For what each piece of code does, see [CODE-GUIDE.md](CODE-GUIDE.md).

## Setup

- Planned the backend features from the assignment (save money, check the budget before spending, bills with next due dates). Example apps: Hunter Vault and Rocket Money.
- Installed the backend, made `backend/.env` (kept off GitHub), and created the `budgetquest` MySQL database with `npm run db:setup`.
- Ran the backend tests on MySQL (`npm run test:mysql`) and fixed setup problems: missing password, port 3000 already in use, wrong folder.

## Features I added (in order)

| # | Feature | Pull request |
|---|---|---|
| 1 | Sign up, log in and log out saved in MySQL | #2 |
| 2 | Budgets and spending saved in MySQL | #2 |
| 3 | Bills and subscriptions with next due dates | #2 |
| 4 | "Can I afford this?" check on Home | #2 |
| 5 | Savings goals | #2 |
| 6 | Win streak: days under budget count as wins | #2 |
| 7 | Win badges, bills due soon, savings helper, spending by category chart | #2 |
| 8 | Bills don't count as spending | #4 |
| 9 | Over-budget warning pop-up (soft amber) and paid bills turn green | #4 |
| 10 | Payment history on the Bills page | #4 |
| 11 | "Almost there" badge card | #5 |
| 12 | Savings reminder on Home | #6 |
| 13 | Settings: avatar, personal info, password, background colors | #7 |
| 14 | Bottom menu for phones | #8 |
| 15 | Points, spins and rewards saved in MySQL | #9 |
| 16 | Monthly summary on History | #10 |
| 17 | "Getting started" checklist on Home | #11 |
| 18 | Polish pass (spacing, loading and error messages) | #12 |
| 19 | App icon | #13 |
| 20 | Runs on my Android phone with Expo Go; header below the status bar | #14 |
| 21 | Screens stay above the phone's bottom buttons | #15 |
| 22 | Splash screen | #16 |
| 23 | Payday countdown | #17 |
| 24 | Category limits | #18 |
| 25 | Cleanup: no repeated info, smaller cards, category colors, Settings tabs | #19 |
| 26 | UI polish: highlighted tabs, tab icons, cards that stand out | #20 |
| 27 | Online: backend and MySQL on Railway, web link and Expo Go from any network | in progress |

## Backend in numbers

- 13 MySQL tables: users, sessions, settings, spending, savings_goals, bills, bill_payments, profiles, reward_balances, reward_spin_awards, reward_history, paydays, category_limits
- 13 backend tests, all passing
- 217 app tests, all passing; typecheck and lint clean

## How I worked

1. `git switch main`, `git pull`, `git switch -c <branch-name>`
2. Gave opencode the prompt (never let it read `backend/.env`, commit or push)
3. `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:mysql` in `backend`
4. Tested in the browser (`npm start`, http://localhost:8081) and later on my phone
5. `git add .`, `git commit -m "..."`, `git push -u origin <branch-name>`
6. Opened a pull request with a title and description, merged it with **Create a merge commit**
7. `git switch main`, `git pull`

The group didn't respond for a week, so from December 12 I merged my own pull requests.

## Left out on purpose

Export to a spreadsheet and scanning bar codes. The app has what it needs.
