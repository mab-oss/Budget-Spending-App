# Backend work log - Revon Moore

Every instruction used to build the backend, in order. Newest step is at the bottom.
Run commands in PowerShell on Windows.

## Quick commands

| What I want to do | Command |
|---|---|
| Start the backend | `cd C:\Users\rmoor\Budget-Spending-App\backend` then `npm start` |
| Start the app | `cd C:\Users\rmoor\Budget-Spending-App` then `npm start` |
| Stop either one | Ctrl + C |
| Check the code | `npm run lint` and `npm test` in the main folder |
| Test the backend | `npm run test:mysql` in the `backend` folder |
| Save to GitHub | `git add .` then `git commit -m "what changed"` then `git push` |
| See what is using port 3000 | `Get-Process -Id (Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess` |
| Open opencode | `opencode` in the main folder |
| New opencode session | `/new` |
| See old opencode sessions | `/sessions` |
| Close opencode | `/exit` |
| Switch between Build and Plan | Shift + Tab (Build writes code, Plan answers questions) |
| Pick a free model in opencode | `/models`, then SubQ Savant 1.4 Free |
| Set up or update the MySQL tables | `npm run db:setup` in the `backend` folder |
| Check the app's code types | `npm run typecheck` in the main folder |
| Stop an old backend on port 3000 | `Stop-Process -Id (Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess` |
| Check the backend is running | Open `http://localhost:3000/api/health` (on the phone: `http://192.168.1.160:3000/api/health` in Chrome) |
| Add a phone package | `npx expo install <package-name>` |
| Start a new feature | `git switch main`, `git pull`, then `git switch -c <branch-name>` |
| Push a new branch | `git push -u origin <branch-name>` |
| After merging on GitHub | `git switch main` then `git pull` |
| Pass a past date to a page | Add `?date=2026-12-10` to the address, for example `/checkin?date=2026-12-10` |

## December 8, 2026

### 1. Planned the backend - done

Instructions I gave Claude:

- Build the backend for our group's budget app, using the GitHub repo and zip file.
- Use MySQL for the database, with opencode and VS Code.
- Let users save money and check their budget before spending.
- Let users manage subscriptions and see the next due payments and bills.
- Example apps: Hunter Vault and Rocket Money.

Result: Claude wrote the code in the `backend` folder.

### 2. Got the group's latest code - done

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git pull
```

### 3. Installed the backend and made the settings file - done

```powershell
cd C:\Users\rmoor\Budget-Spending-App\backend
npm install
Copy-Item .env.example .env
code .env
```

### 4. Created the MySQL database - done

```powershell
npm run db:setup
```

- Problem: `Access denied for user 'root'@'localhost' (using password: NO)`
- Cause: `DB_PASSWORD` in `.env` was blank.
- Fix: added the MySQL password, saved the file and ran the command again.
- Result: `Database "budgetquest" is ready.`

### 5. Tested the backend on MySQL - done

```powershell
npm run test:mysql
```

Result: 7 passed, 0 failed.

### 6. Started the backend - done

```powershell
npm start
```

- Problem: the browser said `localhost refused to connect`.
- Cause: the backend was not running yet.
- Fix: ran `npm start` and left the window open.
- Result: http://localhost:3000/api/health shows `{"ok":true,"database":"connected"}`

### 7. Made a branch for my work - done

In a second PowerShell window:

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git switch -c backend-mysql
npm install
```

### 8. Connect login and sign-up to the backend - done

In the VS Code terminal (PowerShell), with the backend still running in the other window:

```powershell
opencode
```

I typed this into opencode (model: SubQ Savant 1.4 Free). It took about 11 minutes.

```
Connect login, sign-up and logout to the backend in the backend folder
```

The full plan, written by Claude:

```
Connect login, sign-up and logout to the backend in the backend folder.
Read backend/README.md, src/store/auth-context.tsx, src/app/login.tsx,
src/app/signup.tsx and src/types.ts first.

1. Create src/lib/api.ts, a small fetch helper for http://localhost:3000/api.
   It sends the saved token as "Authorization: Bearer <token>" and throws
   the backend's "error" message when a request fails. If the backend
   can't be reached, the message is "Cannot reach the server."
2. In auth-context.tsx, add an async signup, and make login and logout async
   using the API. Save the token with the helpers in src/storage/storage.ts.
   On page load, use GET /me to restore the user, and keep ready false until
   that finishes. Only delete the token if /me returns 401.
3. Keep the three demo account buttons working in the browser as they do now.
   Typing a demo email and password should also still work.
4. Real users need the same fields the screens use now (initials, color,
   periodType and so on). Never save their password in the browser.
5. signup.tsx must create a real account, sign the user in and go to "/".
   Show backend errors on the form. Do not send date of birth.
   Remove text on both screens that says nothing is stored or that
   there is no real authentication.

Do not change the backend folder, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode added `src/lib/api.ts` and updated the login, sign-up and logout code.
- Claude reviewed the changes against the plan and ran the typecheck: no errors.
- Problem: `npm run lint` showed 2 errors, `'Buffer' is not defined`, in the backend code.
- Fix: Claude added the missing `Buffer` import to `backend/src/app.js` and `backend/src/auth.js`. The 7 backend tests still pass on the quick test database. Lint still needs to be run again.

### 9. Tested the app in the browser - done

Two terminals run at the same time:

```powershell
# Terminal 1: the app (http://localhost:8081)
cd C:\Users\rmoor\Budget-Spending-App
npm start

# Terminal 2: the backend (http://localhost:3000)
cd C:\Users\rmoor\Budget-Spending-App\backend
npm start
```

- Problem: `npm run web` failed with `EADDRINUSE` on port 8081.
- Cause: the app was already running in the other terminal.
- Fix: kept the first one running and used the second terminal for the backend.
- Works: created an account on the sign-up page, set a $50 daily budget and reached the home page.
- Works: `npm run lint` shows no errors, and `npm test` passes all 100 tests.
- Works: logged out, logged back in to the same account, and stayed signed in after pressing F5.

### 10. Saved my work to GitHub - done

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add MySQL backend and connect login and sign-up"
git push -u origin backend-mysql
```

Result: 28 files pushed to the `backend-mysql` branch. I opened [pull request #2](https://github.com/mab-oss/Budget-Spending-App/pull/2), which has no conflicts and is waiting for the group to review.

I also pushed the updated README and work log:

```powershell
git add .
git commit -m "Update README and work log"
git push
```

### 11. Save budgets and spending to MySQL - done

Claude added two backend endpoints for the reset buttons on the Settings page: `DELETE /api/spending` and `DELETE /api/settings`. There are now 8 backend tests.

Restart the backend so it uses the new code:

```powershell
cd C:\Users\rmoor\Budget-Spending-App\backend
npm run test:mysql
npm start
```

Prompt for opencode (written by Claude):

```
Save budgets and spending to the backend for real accounts.
Read backend/README.md, src/lib/api.ts, src/store/app-context.tsx,
src/store/auth-context.tsx, src/storage/session.ts and src/types.ts first.

1. A real account is one signed in with a token (loadSessionToken).
   For real accounts, settings and spending entries come from the API
   and are kept in React state, not in localStorage.
   Demo accounts must keep working in the browser exactly as they do now.
2. Put the API calls in a new file, src/lib/budget-api.ts. Add
   ?today=YYYY-MM-DD to every call, using toDateKey(new Date()).
   Use GET, PUT and DELETE /settings, GET and DELETE /spending,
   and PUT /spending/<date>.
   PUT /settings needs all fields, so merge changes with current settings.
   API spending has no id, createdAt or updatedAt. Use dateKey as the id
   and the current time for the two dates.
3. In app-context.tsx, load settings and spending when a real user signs in.
   Keep ready false until both have loaded.
   If loading fails, show the error message and a "Try again" button.
   Never send the user to onboarding because of a failed load.
4. Make completeOnboarding, updateSettings, saveSpendingEntry, resetProgress
   and resetAll async. Change the screen data only after the API call works.
   resetProgress deletes spending. resetAll deletes spending, then settings.
5. In onboarding.tsx, checkin.tsx and settings.tsx, wait for the save before
   changing pages or showing "Saved." Show the error message if it fails.
   Block double clicks while saving.
6. Streaks, spins, points and rewards stay in localStorage, but must be
   calculated from the spending loaded from the API.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- All 8 backend tests pass on MySQL.
- Problem: `npm start` failed with `EADDRINUSE` on port 3000.
- Cause: an older copy of the backend was still running.
- Fix: stopped the old copy, then ran `npm start` again. This command finds and stops whatever is using port 3000:

```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess -Force
```

- opencode (SubQ Savant 1.4 Free) connected budgets and spending to the backend in about 15 minutes. It reported no typecheck or lint errors and 100 of 100 tests passed.
- Claude reviewed the code and fixed three things:
  - Accounts with no budget now go to the setup page instead of loading forever.
  - The account type is checked once per sign-in, so another tab cannot change it.
  - Removed the old "Saved on this device only" text.
- After those fixes, typecheck and lint show no errors and all 100 tests pass.
- Browser test: set a $50 daily budget and logged $12 of groceries. Then I logged in from an InPrivate window and saw the same $12 spent and $38 remaining, so the data comes from MySQL.

### 12. Pushed budgets and spending to GitHub

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Save budgets and spending to MySQL"
git push
```

### 13. Added the Bills page - done

I am building the three missing screens, one at a time: bills, the budget check, then savings goals.

Prompt for opencode (written by Claude):

```
Add a Bills page for subscriptions and bills, using the existing backend.
Read backend/README.md, the bills code in backend/src/app.js,
src/lib/api.ts, src/lib/budget-api.ts, src/app/(app)/_layout.tsx,
src/app/(app)/settings.tsx and src/store/app-context.tsx first.

1. Create src/lib/bills-api.ts for GET, POST, PUT and DELETE /bills and
   POST /bills/<id>/pay. Add ?today=YYYY-MM-DD to every call, the same way
   budget-api.ts does.
2. Create src/app/(app)/bills.tsx and add "Bills" to the top menu after Home.
   Let the menu links wrap so nothing overlaps or is cut off at 375px wide.
3. At the top, show the monthly total and the next bill due. Below that,
   list all bills, soonest first. Each one shows its name, amount, how often,
   due date and status: Overdue, Due today, or Due in X days.
4. Add and edit use one form: name, amount, category, weekly/monthly/yearly,
   and next due date (MM/DD/YYYY). Check the input and show clear errors.
5. "Mark as paid" opens a ConfirmDialog with two choices: add it to today's
   spending, or only move the due date because it was already logged.
   Say that no real money is sent. Send the bill's nextDue as dueDate.
   After paying, reload the bills. If spending was added, also call
   refresh() from useApp so the home page is correct.
6. Delete asks for confirmation first, and says this does not cancel the
   real subscription.
7. Show loading, empty and error states. Block double clicks while saving.
   Demo accounts have no token, so show them "Sign up for an account to
   track bills." and make no API calls.
8. Use the existing components, colors and font sizes so it matches the
   other pages.
9. Add tests for any new date or status functions.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built the Bills page in about 9 minutes. It reported no typecheck or lint errors and 116 of 116 tests passed, including 16 new ones.
- Claude read through the code and found no bugs that needed fixing.
- Browser test: added Netflix for $15.49 a month and marked it as paid. The home page went from $12.00 to $27.49 spent, with $22.51 remaining.

### 14. Pushed the Bills page to GitHub

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add Bills page"
git push
```

### 15. Added "Can I afford this?" to the Home page - done

Prompt for opencode (written by Claude):

```
Add a "Can I afford this?" box to the Home page, using the existing backend.
Read backend/README.md, getBudget and checkBudget in backend/src/app.js,
src/lib/budget-api.ts, src/app/(app)/home.tsx, src/app/(app)/bills.tsx
and src/store/app-context.tsx first.

1. Add checkBudget(amountCents) to src/lib/budget-api.ts. It calls
   POST /budget/check with ?today=YYYY-MM-DD like the other calls there.
2. Create src/components/afford-card.tsx and show it on Home right below
   the "Spent today" card. It has one amount box and a "Check" button.
3. Show the answer in the same card:
   - Within budget: "Yes, this fits your budget." and how much is left after.
   - Over budget: "Not right now." and how much it goes over by.
   Below that, show the math in small text: budget, already spent,
   bills due (hide it if $0), and this purchase.
   Say "today" for daily budgets and "this week" for weekly budgets.
4. Checking never saves spending. Clear the old answer when the amount,
   the budget or the logged spending changes.
5. Show an error if the amount is empty, zero or not a number, or if the
   backend can't be reached. Block double clicks while checking.
6. Demo accounts have no token, so do the same math in the browser from
   their budget and spending, with no bills and no API calls.
7. Use the existing components, colors and font sizes. Nothing may overlap
   or be cut off at 375px wide.
8. Put the math for the answer in a small function and add tests for
   under budget, exactly on budget and over budget.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 7 minutes. It reported no typecheck or lint errors and 119 of 119 tests passed.
- Claude reviewed the code and fixed two things:
  - The old answer now clears when you leave the Home page or switch between daily and weekly, because the bills or budget may have changed.
  - The amount box can now shrink to fit a phone screen.
- After those fixes, lint shows no errors and all 119 tests pass.
- Browser test: with a $50 budget, $47.49 spent and a $10 bill due today, checking a $20 purchase said "Not right now" and $27.49 over budget, which is correct.

### 16. Pushed "Can I afford this?" to GitHub

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add Can I afford this to Home page"
git push
```

### 17. Added the Savings page - done

Prompt for opencode (written by Claude):

```
Add a Savings page for savings goals, using the existing backend.
Read backend/README.md, the savings code in backend/src/app.js,
src/lib/api.ts, src/lib/bills.ts, src/lib/bills-api.ts,
src/app/(app)/bills.tsx, src/app/(app)/_layout.tsx
and src/components/progress-bar.tsx first.

1. Create src/lib/savings-api.ts for GET and POST /savings,
   POST /savings/<id>/add and DELETE /savings/<id>.
   Add ?today=YYYY-MM-DD to every call, the same way bills-api.ts does.
2. Create src/app/(app)/savings.tsx and add "Savings" to the top menu
   after Bills. Nothing may overlap or be cut off at 375px wide.
3. At the top, show the total saved across all goals. Below that, list each
   goal with its name, saved and target amounts, a progress bar, the percent
   and the target date if it has one. At 100%, show "Goal reached!"
4. The add form has name, target amount and an optional target date
   (MM/DD/YYYY, today or later). Check the input and show clear errors.
   The backend cannot edit goals, so do not add an edit button.
5. Each goal has "Add money" and "Take out" buttons. Both open one small
   amount form inside that goal's card. Send a negative amount for
   "Take out". Do not let the user take out more than they saved.
6. Say on the page that this only tracks savings, moves no real money and
   does not change the spending budget.
7. Delete asks for confirmation first.
8. Show loading, empty and error states. Block double clicks while saving.
   Demo accounts have no token, so show them "Sign up for an account to
   track savings goals." and make no API calls.
9. Match the Bills page: same components, colors, spacing and font sizes.
   Reuse the date functions in src/lib/bills.ts instead of copying them.
10. Add tests for any new functions.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 13 minutes. It reported no typecheck or lint errors and 139 of 139 tests passed.
- Claude reviewed the code and fixed two things:
  - Some percents were 1 too low, such as 28% for $29 of $100. Fixed in the app and the backend, with a new test.
  - The eye icon on the sign-up page now sits on the right side of the password boxes.
- After those fixes, lint shows no errors and all 140 tests pass.
- Browser test: made a $100 laptop goal. Adding $29 showed 29%, taking out $50 was blocked, taking out $9 showed 20%, and adding $80 showed "Goal reached!"

### 18. Pushed the Savings page to GitHub

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add Savings page"
git push
```

### 19. Checked the app at phone size

In the browser: press F12, then Ctrl + Shift + M, and set the width to 375.

- Home, Bills, Savings, Rewards and Settings all fit. Nothing overlaps or is cut off.
- Problem: the top menu took up four rows.
- Fix: Claude moved the account name next to the logo on small screens, so the menu now takes three rows. Typecheck and lint pass, and I checked it in the browser.
- The eye icon on the sign-up page is now on the right side of the password boxes.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
npm run lint
git add .
git commit -m "Make the top menu smaller on phones"
git push
```

### 20. Made staying under budget count as a win - done

Prompt for opencode (written by Claude):

```
Make staying under budget count as a win, as our proposal describes.
Read src/store/app-context.tsx, src/lib/streak.ts, src/lib/periods.ts,
src/lib/spending.ts, src/storage/seed.ts, src/types.ts
and src/app/(app)/home.tsx first.

1. Create src/lib/wins.ts with a pure function that takes the spending
   entries, the stored check-ins and the settings, and returns Checkin[]:
   - Group the spending by period (day or week) with getPeriodForDate.
   - A period with logged spending is a win if its total is at or under the
     current budget. Otherwise it is a loss.
   - Keep stored check-ins of the same period type for periods that have no
     spending entries, so the demo accounts keep their history.
   - If a period has both, the spending entries decide.
2. In app-context.tsx, use that list for the win streak (computeStreakSummary)
   and for checkins and currentCheckin in the context value. Do not save the
   new list anywhere. It must update right away when spending or the budget
   changes, for real accounts and demo accounts.
3. On Home, keep two streak cards and do not repeat any number:
   - "Logging streak": current days in a row, with "Best: X" in small text.
   - "Win streak": current wins in a row, with "days under budget" or
     "weeks under budget", and "Best: X" in small text.
   Use "day" or "week" when the number is 1.
4. Leave the logging streak, spins, points and rewards rules as they are.
5. Add tests for: under budget, exactly on budget, over budget, a missed day
   ending the streak, several days adding up in one week, and stored
   check-ins being kept or replaced.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 7 minutes. It reported no typecheck or lint errors and 148 of 148 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: with a $50 budget and $27.49 spent, the win streak was 1. With a $20 budget, it dropped to 0. The demo account Maya shows 8.
- Good to know: past days are judged by the current budget, so changing the budget can change old wins and losses.

### 21. Pushed the win streak to GitHub

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Count staying under budget as a win"
git push
```

### 22. Fixed the layout of three pages

- Problem: at phone size, "Transportation" was cut off on the Log spending page.
- Fix: Claude made the amount boxes narrower so the names fit.
- Claude also added space between the boxes on the login and sign-up pages, and lined up the password text with the other boxes.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
npm run lint
git add .
git commit -m "Fix spacing on login, sign-up and log spending pages"
git push
```

### 23. Added a code guide

Claude wrote `backend/CODE-GUIDE.md`, which explains what each backend file, function, table and script does.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add backend code guide"
git push
```

I also used opencode in Plan mode to learn how the backend works, with these prompts:

```
Read backend/CODE-GUIDE.md and backend/src/app.js.
Explain how checkBudget and getBudget work, step by step, in simple words.
Do not change any files. Do not read backend/.env.
```

```
Read backend/CODE-GUIDE.md, backend/src/app.js and backend/src/auth.js.
Explain how signup and login work, step by step, in simple words.
Do not change any files. Do not read backend/.env.
```

```
Read backend/CODE-GUIDE.md, backend/src/app.js and backend/src/dates.js.
Explain how payBill and nextDueDate work, step by step, in simple words.
Do not change any files. Do not read backend/.env.
```

### 24. Added win badges to the Rewards page - done

I am adding four extras, one at a time: win badges, bills due on Home, a savings helper, and a spending by category chart.

Prompt for opencode (written by Claude):

```
Show the win badges on the Rewards page. Most of the code already exists.
Read src/components/reward-card.tsx, src/constants/rewards.ts,
src/lib/rewards.ts, src/store/app-context.tsx
and src/app/(app)/rewards.tsx first.

1. On the Rewards page, add a "Win badges" section right below the points
   balance card and above "Claim a reward".
2. Under the title, say in small text: "Stay under budget to unlock these."
3. Show every badge in REWARD_CATALOG with the existing RewardCard component.
   Pass settings.periodType and streak.best from useApp. Do not pass
   unlockedAt. The win streak alone decides what is unlocked.
4. Match the spacing of the "Claim a reward" list. Nothing may overlap or be
   cut off at 375px wide.
5. Do not change the badge names, rules, codes, points, spins or claims,
   and do not save anything new.
6. Add tests for getEligibleRewardIds only if a best streak of 0, 1, 3, 7
   or 30 daily wins is not tested yet.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 3 minutes. It reported no typecheck or lint errors and 150 of 150 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: the demo account Maya has First Win, Hot Streak and Week Warrior unlocked.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Show win badges on Rewards page"
git push
```

### 25. Added "Bills due soon" to the Home page - done

Prompt for opencode (written by Claude):

```
Add a small "Bills due soon" card to the Home page.
Read src/lib/bills-api.ts, src/lib/bills.ts, src/app/(app)/bills.tsx,
src/components/afford-card.tsx and src/app/(app)/home.tsx first.

1. Add a pure function to src/lib/bills.ts that returns the bills that are
   overdue or due within the next 7 days, soonest first.
2. Create src/components/bills-due-card.tsx. On Home, put it between the
   "Spent today" card and "Can I afford this?".
3. Show up to 3 bills, one line each: name, amount and status (Overdue,
   Due today, Due in X days). Use daysUntilDue and billStatus from bills.ts.
   If there are more than 3, add "+X more".
4. Add a "View bills" link that opens the Bills page. Do not put pay, edit
   or delete buttons here. Those stay on the Bills page.
5. Load the bills with fetchBills each time Home comes into focus
   (useFocusEffect), so it is correct after changes on the Bills page.
6. Show nothing at all if no bills are due soon, while first loading, if
   loading fails, or for demo accounts. Demo accounts make no API calls.
7. If BillStatusPill is needed, move it from bills.tsx into its own file in
   src/components and use it in both places. Do not copy it.
8. Use the existing components, colors and font sizes. Long names must not
   overlap or be cut off badly at 375px wide.
9. Add tests for the new function: overdue, today, 7 days, 8 days, sorting.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 9 minutes. It reported no typecheck or lint errors and 155 of 155 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: a $10 phone bill due in 2 days showed up on Home. With no bills due soon, the card was hidden.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Show bills due soon on Home page"
git push
```

### 26. Added a savings helper to the Savings page - done

Prompt for opencode (written by Claude):

```
Add a savings helper line to each goal on the Savings page.
Read src/lib/savings.ts, src/lib/bills.ts, src/lib/money.ts,
src/lib/__tests__/savings.test.ts and src/app/(app)/savings.tsx first.

1. Add a pure function to src/lib/savings.ts that takes the saved amount,
   target amount, target date and today, and works out the plan:
   - No target date, or goal already reached: no plan.
   - 7 or more days left: the amount to save each week. Weeks are the days
     left divided by 7, rounded up. Round the amount up to the next cent.
   - 0 to 6 days left: the full amount still needed.
   - Date already passed: the full amount still needed, marked as late.
   Use daysUntilDue from bills.ts for the days.
2. Show one small line in each goal card, under the percent row:
   - "Save $25.00 a week to reach this by Jan 5, 2027."
   - "Save $25.00 by Dec 10, 2026 to reach this."
   - "Target date passed. $25.00 to go."
   Show nothing when there is no plan.
3. Use the existing caption text size and colors. Use the warning color only
   for the late message. Nothing may be cut off at 375px wide.
4. Do not save anything new and do not add any API calls.
5. Add tests for: no date, goal reached, 28 days, 8 days, 7 days, 3 days,
   today, date passed, and rounding up to the next cent.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in under 2 minutes. It reported no typecheck or lint errors and 164 of 164 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: a $100 goal due January 5 with $20 saved said "Save $20.00 a week".

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add savings helper"
git push
```

### 27. Added a spending by category chart to the History page - done

Prompt for opencode (written by Claude):

```
Add a "Where your money went" chart to the History page.
Read src/lib/spending.ts, src/constants/categories.ts, src/lib/money.ts,
src/components/progress-bar.tsx and src/app/(app)/history.tsx first.

1. Add a pure function to src/lib/spending.ts that takes the spending entries
   and today, and returns the total for each category over the last 30 days
   (today and the 29 days before it), biggest first. Leave out categories
   with $0. Include each category's percent of the total, rounded to a
   whole number.
2. On the History page, put the chart in one card above the list of days.
   Title: "Where your money went". Small text: "Last 30 days" and the total.
3. Show one row per category: icon, name, amount, percent and a bar.
   Use the existing ProgressBar in one color for every row. The bar length
   is the category's share of the total. Show "<1%" instead of "0%".
4. Use spendingEntries from useApp, so it works for real and demo accounts
   with no new API calls. Hide the card if there is no spending in the
   last 30 days.
5. Do not install any chart library.
6. Use the existing components, spacing and font sizes. Nothing may overlap
   or be cut off at 375px wide.
7. Add tests for: adding up the same category over several days, sorting,
   skipping $0, the 30-day limit (29 days ago counts, 30 days ago does not),
   and no spending.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in under 2 minutes. It reported no typecheck or lint errors and 169 of 169 tests passed.
- Claude reviewed the chart code and found nothing to fix. Claude also made the three boxes at the top of History wrap on phones, because they were too narrow for the dollar amount. Typecheck passes.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add spending by category chart"
git push
```

### 28. Tested the app with real-life bills

I added car insurance, heat, electricity, Amazon Prime and phone bills, then marked some as paid.

- Works: "Bills due soon" shows 3 bills and "+1 more", and marks late bills as overdue.
- Works: "Can I afford this?" counted the overdue $267 car insurance.
- Works: the chart showed Utilities 76%, Subscriptions 20% and Groceries 4%.
- Found a problem: paying a big monthly bill, like $232 for heat, puts a $50 daily budget over and ends the win streak. The group needs to decide if bills should count.
- Claude fixed the wording on History: "Best logging streak" and "1 day in a row".

```powershell
cd C:\Users\rmoor\Budget-Spending-App
npm run lint
git add .
git commit -m "Fix History wording and update work log"
git push
```

## December 12, 2026

### 29. Merged pull request #2 into main

My group did not review the pull request for a week, so I merged it myself. GitHub showed no conflicts, and nothing had changed on `main` since I started.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Save ideas for later in work log"
git push
```

On GitHub: left a comment, then chose **Create a merge commit** and **Confirm merge**.

```powershell
git switch main
git pull
```

### 30. Bills no longer count as spending - done

My group did not answer, so I chose option A: bills are tracked on their own and never count against the budget or the win streak.

Claude changed the backend:

- `getBudget` no longer subtracts bills, so left to spend is budget minus spending.
- `payBill` no longer adds spending. It moves the due date and saves the payment in a new `bill_payments` table.
- New request `GET /api/bills/payments` lists every bill marked as paid, ready for a payment history page.
- The 8 backend tests were updated and pass on the quick test database.

```powershell
git switch -c bills-not-spending
cd C:\Users\rmoor\Budget-Spending-App\backend
npm run db:setup
npm run test:mysql
npm start
```

Prompt for opencode (written by Claude):

```
Bills no longer count as spending. The backend is already changed.
Read backend/README.md, src/lib/budget-api.ts, src/lib/afford.ts,
src/lib/__tests__/afford.test.ts, src/components/afford-card.tsx,
src/lib/bills-api.ts, src/app/(app)/bills.tsx
and src/components/confirm-dialog.tsx first.

1. GET /budget and POST /budget/check no longer return billsDueCents.
   Remove it from BudgetCheckResult, from computeAffordability and from
   the "Can I afford this?" card, including the "Bills due" row.
   Update the afford tests to match.
2. POST /bills/<id>/pay now only takes dueDate. It moves the due date and
   saves the payment to a history. It never adds spending.
   Remove addToSpending from payBill in bills-api.ts.
3. On the Bills page, "Mark as paid" opens a normal ConfirmDialog with one
   "Mark as paid" button and Cancel. Message: "This moves the bill to its
   next due date and saves it to your payment history. Bills don't count
   against your spending budget. No real money is sent."
   Do not call refresh() after paying, since spending does not change.
4. Under the Bills page title, add this to the existing small text:
   "Bills are tracked separately from your spending budget."
5. If alternateLabel and onAlternate in confirm-dialog.tsx are no longer
   used anywhere, remove them.
6. Do not build a payment history page yet. Keep the "Bills due soon"
   card as it is.

Do not change the backend folder, README.md, the design or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) updated the screens in under 2 minutes. It reported no typecheck or lint errors and 169 of 169 tests passed.
- Problem: opencode first used a paid model (GPT-6.3 Astra) with no credits. Fix: typed `/models` and picked SubQ Savant 1.4 Free.
- Claude reviewed the code and found nothing to fix.
- Problem: `npm run test:mysql` said "Missing script". Cause: I was in the main folder. Fix: `cd` into the `backend` folder first.
- `npm run db:setup` added the new table, and all 8 backend tests pass on MySQL.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Stop counting bills as spending and save payment history"
git push -u origin bills-not-spending
```

### 31. Over-budget warning and paid bills - done

While testing, I wanted two changes:

- A warning that pops up on Home as soon as I go over budget, not just the "Over budget" label.
- No check mark on "Mark as paid" until a bill is paid. After paying, the bill should turn green.

Claude changed the backend so each bill includes `lastPaidOn`, the date it was last marked as paid. All 8 backend tests pass on the quick test database.

Prompt for opencode (written by Claude):

```
Add an over-budget warning on Home and a paid look for bills.
Read backend/README.md, src/store/app-context.tsx, src/app/(app)/home.tsx,
src/app/checkin.tsx, src/components/confirm-dialog.tsx, src/components/card.tsx,
src/lib/bills.ts, src/lib/bills-api.ts and src/app/(app)/bills.tsx first.

Part 1: over-budget warning
1. When saveSpendingEntry leaves the current day or week over budget, add the
   spent, budget and over-by amounts to the notice. Do this for real and
   demo accounts.
2. On Home, show a ConfirmDialog over the page, with the destructive style:
   - Title: "You're over budget"
   - Message: "You've spent $57.00 of your $50.00 budget today, $7.00 over.
     Today won't count as a win unless you lower it."
     Use "this week" for weekly budgets.
   - Buttons: "Got it" closes it. "Edit today's entry" opens /checkin.
3. When the warning shows, do not show the cheerful "Logged!" banner.
   If a spin was also earned, open the wheel after the warning is closed.

Part 2: paid bills
4. The backend now sends lastPaidOn (YYYY-MM-DD or null) with each bill.
   Add it to the Bill type.
5. Add isBillPaid(bill, today) to src/lib/bills.ts: true when lastPaidOn is
   set and the next due date is still in the future. Add tests.
6. Remove the check mark icon from the "Mark as paid" button.
7. A paid bill's card uses the green success tone. Instead of the
   "Mark as paid" button, show a green check mark and "Paid on Dec 12".
   Keep its due line, so it still shows when the next one is due.
8. After paying, show a green banner at the top of the Bills page:
   "Netflix marked as paid. Next due Jan 13, 2027." with a close button.
   It hides by itself after 5 seconds.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built both in about 4 minutes. It reported no typecheck or lint errors and 173 of 173 tests passed.
- Browser test: paid bills turn green with "Paid on Dec 12", and the green message shows after paying.
- Problem: the over-budget warning darkened the whole screen.
- Fix: Claude made `src/components/over-budget-alert.tsx`, a softer amber pop-up near the top with no dark background. Tapping outside it closes it. Typecheck passes.
- Browser test: going over showed the amber pop-up with Home still visible. Going back under $50 showed no pop-up. Lint is clean and all 173 tests pass.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add over-budget warning and show paid bills in green"
git push
```

Then on GitHub: opened a pull request for `bills-not-spending`, merged it with **Create a merge commit**, and ran `git switch main` and `git pull`.

### 32. Added payment history to the Bills page - done

```powershell
git switch main
git pull
git switch -c bill-history
```

Prompt for opencode (written by Claude):

```
Add a payment history section to the Bills page. The backend is ready.
Read backend/README.md, listPayments in backend/src/app.js,
src/lib/bills-api.ts, src/lib/bills.ts, src/lib/__tests__/bills.test.ts
and src/app/(app)/bills.tsx first.

1. Add fetchPayments() to src/lib/bills-api.ts for GET /bills/payments,
   with ?today=YYYY-MM-DD like the other calls. Add a BillPayment type:
   id, billId, title, category, amountCents, dueDate and paidOn.
2. At the bottom of the Bills page, add a "Payment history" section.
   Under the title, in small text: "Paid this month" and the total of the
   payments with a paidOn date in the current month.
3. List the payments, newest first. Each row has the category icon, name,
   amount, and "Paid Dec 12 · Due Dec 11" in small text.
   Show the 5 newest, then a "Show all" button that shows the rest.
4. Load the payments with the bills, and reload them after a bill is paid.
   Paid bills that were deleted still show in the history.
5. If there are no payments, show "No payments yet. Bills you mark as paid
   will show up here." If they fail to load, show the error with a
   Try again button, without hiding the bills list.
6. Add a pure function to src/lib/bills.ts for the month total, with tests:
   this month, last month, the same day last year, and no payments.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide. Do not add anything for demo accounts.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 4 minutes. It reported no typecheck or lint errors and 177 of 177 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: "Paid this month" showed $400.00 for subscription, electricity, tools and Netflix ($23 + $342 + $10 + $25). Electricity was deleted and still shows in the history.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add payment history to Bills page"
git push -u origin bill-history
```

Then on GitHub: merged pull request #4, which also held the changes from #3, with **Create a merge commit**. Then ran `git switch main` and `git pull`.

- Problem: `git pull` said "Already up to date" twice. Cause: the pull requests were created but not merged yet. Fix: clicked **Merge pull request** and **Confirm merge**, and checked for the purple **Merged** label before pulling.

### 33. Added an "Almost there" card for badges - done

```powershell
git switch -c reward-reminder
```

Prompt for opencode (written by Claude):

```
Show an "Almost there" card on Home when a win badge is close.
Read src/lib/rewards.ts, src/lib/__tests__/rewards.test.ts,
src/constants/rewards.ts, src/store/app-context.tsx
and src/app/(app)/home.tsx first.

1. Add a pure function to src/lib/rewards.ts that takes the current win
   streak, the best win streak and the period type. It returns the next
   locked badge and how many more wins in a row are needed
   (the badge's threshold minus the current streak), or null if every
   badge is unlocked.
2. On Home, right below the two streak cards, show a small card only when
   1 or 2 more wins are needed:
   "Almost there! 1 more winning day unlocks Hot Streak."
   Use "days" or "weeks" for the period type, and "day" or "week" for 1.
   Use the badge's icon and the warning color, and a "View badges" link
   that opens /rewards.
3. Do not show it when 3 or more wins are needed, or every badge is
   unlocked.
4. Do not save anything new, and do not change how badges unlock.
5. Add tests for: 1 away, 2 away, 3 away, all unlocked, weekly budgets,
   and a current streak lower than the best streak.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 4 minutes. It reported no typecheck or lint errors and 183 of 183 tests passed.
- Claude reviewed the code and fixed the wording: "1 more winning day unlocks" but "2 more winning days unlock". Typecheck passes.

Pushed `reward-reminder`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`. Lint shows no errors.

### 34. Added a savings reminder to Home - done

```powershell
git switch -c savings-reminder
```

Prompt for opencode (written by Claude):

```
Add a savings reminder card to Home.
Read src/lib/savings.ts, src/lib/savings-api.ts, src/app/(app)/savings.tsx,
src/components/bills-due-card.tsx and src/app/(app)/home.tsx first.

1. Create src/components/savings-reminder-card.tsx. On Home, put it right
   below the "Can I afford this?" card.
2. Load the goals with fetchSavings each time Home comes into focus
   (useFocusEffect), the same way bills-due-card.tsx loads bills.
3. Use goalPlan from savings.ts. Only include goals that have a plan
   (a target date and not reached yet). Show the goal that is most
   urgent first: late goals, then the nearest target date. Show up to 2.
4. Each line uses the same wording as the Savings page, with the goal name:
   "Trip: Save $20.00 a week to reach this by Jan 5, 2027."
   Late goals use the warning color. Move the message function out of
   savings.tsx into savings.ts so both places share it. Do not copy it.
5. Title "Savings reminder" with a "View savings" link to /savings.
6. Show nothing if no goal has a plan, while first loading, if loading
   fails, or for demo accounts. Demo accounts make no API calls.
7. Add tests for the sorting and the shared message function.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 4 minutes. It reported no typecheck or lint errors and 189 of 189 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: Home showed the 60" Smart TV goal (due Dec 22) before Trip (due Jan 5), with the weekly amounts. The "Almost there" card also showed "2 more winning days unlock Hot Streak."

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add savings reminder to Home"
git push -u origin savings-reminder
```

Then on GitHub: created the pull request, merged it with **Create a merge commit**, and ran `git switch main` and `git pull`.

### 35. Settings: avatar, personal info and background colors - done

All three go in Settings, on one branch, one opencode prompt at a time: avatar, then personal info, then background colors.

Claude changed the backend:

- New `profiles` table for each user's avatar and color theme.
- `PUT /api/profile` saves them, and `GET /api/me`, login and sign-up now include them.
- `PUT /api/account` changes the name and email.
- `PUT /api/account/password` changes the password after checking the current one, and signs out other devices.
- Two new backend tests, so there are now 10. They pass on the quick test database.

```powershell
git switch -c settings-profile
cd C:\Users\rmoor\Budget-Spending-App\backend
npm run db:setup
npm run test:mysql
npm start
```

Prompt 1 for opencode, the avatar (written by Claude):

```
Let users pick a profile avatar in Settings. The backend is ready.
Read backend/README.md, AVATAR_ICONS, AVATAR_COLORS and saveProfile in
backend/src/app.js, src/lib/api.ts, src/store/auth-context.tsx,
src/types.ts, src/components/user-chip.tsx and src/app/(app)/settings.tsx first.

1. Users from the backend (login, signup and GET /me) now include
   avatarIcon and avatarColor (both can be null) and theme.
   Add avatarIcon to AppUser. Use avatarColor for the color, or the
   current colorFor(id) when it is null. Keep theme in auth-context too.
2. Create src/constants/avatars.ts with the same 12 icons and 6 colors
   as the backend, in the same order.
3. Create src/components/avatar.tsx: a colored circle that shows the
   icon, or the initials when avatarIcon is null. Use it in UserChip and
   in the Settings account card instead of their own circles. Same sizes
   as now.
4. Create src/lib/profile-api.ts with saveProfile for PUT /profile.
   Add updateProfile to auth-context. It saves, then updates currentUser.
   Always send the current theme, unchanged.
5. In Settings, below the account card, add a "Profile picture" card:
   - A preview of the avatar
   - A grid of the 12 icons plus an "Initials" choice
   - A row of the 6 colors
   - A "Save" button, blocked while saving, with "Saved." or the error
   Show the current choice as selected.
6. Demo accounts have no token: hide the card and make no API calls.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Prompt 1 result: opencode (SubQ Savant 1.4 Free) built the avatar picker in about 5 minutes. It reported no typecheck or lint errors and 189 of 189 tests passed. Claude reviewed the code and found nothing to fix. All 10 backend tests pass on MySQL.

Prompt 2 for opencode, personal info (written by Claude):

```
Add personal info to Settings. The backend is ready.
Read backend/README.md, updateAccount and changePassword in
backend/src/app.js, src/lib/profile-api.ts, src/lib/signup.ts,
src/store/auth-context.tsx and src/app/(app)/settings.tsx first.

1. Add updateAccount (PUT /account with fullName and email) and
   changePassword (PUT /account/password with currentPassword and
   newPassword) to src/lib/profile-api.ts.
2. Add updateAccount to auth-context. It saves, then updates currentUser
   so the new name and initials show everywhere right away.
3. In Settings, below the "Profile picture" card, add a "Personal info"
   card with full name and email boxes, filled in with the current values,
   and a "Save changes" button. Check them with the same rules as the
   sign-up form. Show "Saved." or the backend's error, such as
   "That email already has an account."
4. Below that, add a "Change password" card with current password, new
   password and confirm new password boxes, and a show/hide eye on each,
   like the sign-up page. Show the same password rules list as sign-up.
   On success, clear the boxes and show "Password changed. Other devices
   were signed out." Show the backend's error if it fails.
5. Block double clicks while saving. Never save or print any password.
6. Demo accounts have no token: hide both cards and make no API calls.
7. Reuse validateSignupForm's rules or the PASSWORD_RULES from signup.ts.
   Do not copy them.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Prompt 2 result: opencode built personal info and change password in under 3 minutes. It reported no typecheck or lint errors and 189 of 189 tests passed. Claude reviewed the code and found nothing to fix.

For the background colors, Claude designed 4 themes in `src/constants/theme.ts`: Midnight (the current colors), Ocean, Forest and Sunset. Each only changes the background colors, so text stays easy to read.

Prompt 3 for opencode, background colors (written by Claude):

```
Let users pick a background color theme in Settings. The backend and
the color palettes are ready.
Read THEME_NAMES, THEME_LABELS and BackgroundThemes in
src/constants/theme.ts, src/hooks/use-theme.ts, src/store/auth-context.tsx,
src/lib/profile-api.ts and src/app/(app)/settings.tsx first.

1. Expose theme from auth-context (the saved theme for real accounts,
   "default" for demo accounts and when signed out). Change updateProfile
   so it can also save the theme. It must keep sending the current avatar
   values unchanged when only the theme changes.
2. In use-theme.ts, take the light or dark colors as now, then replace
   their background colors with BackgroundThemes[theme]. Every screen
   that uses useTheme changes at once. Do not change any other color.
3. In Settings, below the "Profile picture" card, add a "Background color"
   card with the 4 themes from THEME_NAMES and THEME_LABELS. Each choice
   shows a small preview: a square of its background with a smaller square
   of its backgroundElement inside, and the label below. Show the current
   theme as selected.
4. Picking a theme saves it right away and changes the colors. Show the
   error if saving fails and keep the old theme. Block double clicks.
5. Demo accounts have no token: hide the card and make no API calls.
6. Add a test that every name in THEME_NAMES has a light and a dark
   palette in BackgroundThemes.

Nothing may overlap or be cut off at 375px wide.

Do not change the backend folder, README.md, src/constants/theme.ts or any
other feature. Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Prompt 3 result: opencode built the background color picker in about 4 minutes. It reported no typecheck or lint errors and 190 of 190 tests passed. Claude reviewed the code and found nothing to fix.

Browser test:

- Avatar: picked an icon and pink, and it showed in the top bar and on Settings.
- Change password: a wrong current password showed "Your current password is not correct."
- Background color: Midnight, Ocean, Forest and Sunset all changed every page right away, and the text stayed easy to read.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
git add .
git commit -m "Add avatar, personal info and background colors to Settings"
git push -u origin settings-profile
```

Then on GitHub: created the pull request, merged it with **Create a merge commit**, and ran `git switch main` and `git pull`.

### 36. Added a bottom menu for phones - done

My plan, in order: bottom menu, rewards in MySQL, monthly summary, first-time tips, a polish pass for the look, then running the app on my phone.

```powershell
git switch -c bottom-menu
```

Prompt for opencode (written by Claude):

```
Add a bottom menu bar for phone-size screens.
Read src/app/(app)/_layout.tsx, src/components/user-chip.tsx,
src/components/page.tsx and src/constants/theme.ts first.

1. When the window is narrower than 900px, show the 6 menu items in a
   bar fixed to the bottom of the screen instead of in the top bar.
   Each item is its icon with a short label under it, centered, using
   the same TabTrigger links as now. All 6 must fit at 320px wide with
   no cut-off labels. Use font size 11 for the labels.
2. The selected item uses the primary color for its icon and label, and
   the filled version of its icon (for example "home" instead of
   "home-outline"). The others use textSecondary.
3. The bar uses backgroundElement with a top border, at least 56px tall,
   with room for the phone's bottom safe area
   (react-native-safe-area-context).
4. On narrow screens the top bar keeps only the logo and the account chip,
   in one row.
5. At 900px and wider, keep the current top menu exactly as it is.
6. Page content must never be hidden behind the bottom bar. Add bottom
   padding the same height as the bar, on every page.
7. Use the theme colors from useTheme so it works with every background
   color theme.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 11 minutes. It reported no typecheck or lint errors and 190 of 190 tests passed.
- Claude reviewed the code and found nothing to fix.

Pushed `bottom-menu`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 37. Saved rewards in MySQL - done

Claude changed the backend:

- New tables: `reward_balances` (points and unused spins), `reward_spin_awards` (every spin earned) and `reward_history` (every spin and claimed reward).
- `GET /api/rewards`, `POST /api/rewards/awards`, `POST /api/rewards/spin`, `POST /api/rewards/claim` and `DELETE /api/rewards`.
- The server picks the spin prize and checks that every day of a streak was really logged, so nobody can cheat by editing the browser.
- A double click can never use the same spin or the same points twice.
- One new backend test, so there are now 11. They pass on the quick test database.

```powershell
git switch -c rewards-mysql
cd C:\Users\rmoor\Budget-Spending-App\backend
npm run db:setup
npm run test:mysql
npm start
```

Prompt for opencode (written by Claude):

```
Save points, spins and claimed rewards in MySQL for real accounts.
The backend is ready. Read backend/README.md, the rewards section of
backend/src/app.js, src/storage/quest.ts, src/lib/spins.ts,
src/store/app-context.tsx, src/components/prize-wheel.tsx,
src/constants/wheel.ts and src/app/(app)/rewards.tsx first.

1. Create src/lib/rewards-api.ts for GET /rewards, POST /rewards/awards,
   POST /rewards/spin, POST /rewards/claim and DELETE /rewards, with
   ?today=YYYY-MM-DD like the other API files. GET /rewards returns the
   same shape as QuestProgress.
2. In app-context.tsx, for real accounts only (token):
   - Load the quest from GET /rewards together with settings and spending.
     Keep ready false until all three load.
   - In saveSpendingEntry, keep computing the due spin awards the same way,
     then send them to POST /rewards/awards and use the quest it returns.
     If that call fails, still keep the saved spending and the message.
   - spinWheel calls POST /rewards/spin. The server picks the prize, so
     find the WheelPrize with the same points and return it. Make
     spinWheel async. The wheel must land on the prize the server picked.
   - claimReward calls POST /rewards/claim and becomes async.
   - resetProgress and resetAll also call DELETE /rewards.
   Demo accounts keep working with localStorage exactly as now.
3. Update prize-wheel.tsx and rewards.tsx for the async versions: block
   double clicks while waiting and show the error message if it fails,
   such as "You have no spins left." or "You do not have enough points yet."
4. Add tests for finding the WheelPrize from the points.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) connected the app. It reported no typecheck or lint errors and 193 of 193 tests passed.
- Claude reviewed the code and found nothing to fix.
- Problem: my first two $5 test entries went into today instead of Dec 10 and Dec 11, because I used "Edit today's entry". Fix: opened `http://localhost:8081/checkin?date=2026-12-10` and checked the page said "Thu, Dec 10" before saving.
- Browser test: logging Dec 10, 11 and 12 gave a 3-day streak and a spin. The server picked 15 points, the wheel stopped on 15, and the balance showed 15 points.
- Noticed for the polish pass: the prize wheel shows both "Done" and "Close" after a spin, and they do the same thing.

Pushed `rewards-mysql`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 38. Added a monthly summary to History - done

```powershell
git switch -c monthly-summary
```

Prompt for opencode (written by Claude):

```
Add a "This month" summary card to the History page.
Read src/lib/spending.ts, src/lib/bills.ts, src/lib/bills-api.ts,
src/lib/wins.ts, src/store/app-context.tsx, src/components/bills-due-card.tsx
and src/app/(app)/history.tsx first.

1. Add a pure function monthlySummary(entries, checkins, payments, today)
   to a new file src/lib/summary.ts. For the month that today is in, it
   returns:
   - spent this month (spending entries dated in this month)
   - spent last month, and the difference
   - days logged this month
   - wins this month: win check-ins whose periodStart is in this month
     (days for daily budgets, weeks for weekly budgets)
   - bills paid this month (payments with paidOn in this month)
2. On History, put the card at the top, above "Where your money went".
   Title: the month and year, for example "December 2026".
   Show 4 numbers in a 2 by 2 grid: Spent, Days logged, Days under budget
   (or Weeks under budget), Bills paid.
   Below the grid, one line: "$12.00 less than last month" in the success
   color, "$12.00 more than last month" in the warning color, or "Same as
   last month". If nothing was spent last month, show "First month
   tracked" instead.
3. Use spendingEntries and checkins from useApp. Load bill payments with
   fetchPayments when History comes into focus, for real accounts only.
   Demo accounts show $0.00 for bills paid and make no API calls. If the
   payments fail to load, show "—" for bills paid and keep the rest.
4. Add tests: entries in this month and last month, a month boundary,
   daily and weekly wins, payments, and no data at all.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 3 minutes. It reported no typecheck or lint errors and 200 of 200 tests passed.
- Claude reviewed the code. To avoid showing "Days logged" twice, Claude removed the all-time "Days logged" box from the top of History and renamed "Total logged" to "Total logged, all time". Typecheck passes.
- Browser test: December showed $371.49 spent, 4 days logged, 3 days under budget (Dec 8 was over $100) and $400.00 in bills paid, with "First month tracked". The all-time total matched the chart.

Pushed `monthly-summary`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 39. Added a "Getting started" checklist to Home - done

```powershell
git switch -c getting-started
```

Prompt for opencode (written by Claude):

```
Add a "Getting started" checklist card to Home for new users.
Read src/store/app-context.tsx, src/components/bills-due-card.tsx,
src/components/savings-reminder-card.tsx, src/lib/bills-api.ts,
src/lib/savings-api.ts, src/storage/storage.ts and
src/app/(app)/home.tsx first.

1. Create src/lib/getting-started.ts with a pure function that takes
   the counts below and returns the 4 steps in order, each with a label,
   a page to open, and done true or false:
   - "Log your first day of spending" -> /checkin, done when there is
     at least 1 spending entry
   - "Add a bill" -> /bills, done when there is at least 1 bill
   - "Create a savings goal" -> /savings, done when there is at least 1 goal
   - "Earn your first win" -> /checkin, done when the best win streak is 1+
2. Create src/components/getting-started-card.tsx and put it on Home
   right below the "Spent today" card. Load the bills and goals with
   fetchBills and fetchSavings when Home comes into focus, like the
   other cards. Use spendingEntries and streak from useApp.
3. Title "Getting started", with "2 of 4 done" and a progress bar.
   Each step is one row: a check circle (filled in the success color when
   done, empty when not) and the label. Steps that are not done can be
   tapped to open their page. Done steps are crossed out in textSecondary.
4. Hide the whole card when all 4 are done. Add a small "Hide" link in the
   top right. Remember it per user with the helpers in storage.ts, so it
   stays hidden after a refresh.
5. Demo accounts: do not show the card and make no API calls. While
   loading or if loading fails, show nothing.
6. Add tests for the function: nothing done, some done, all done.

Use the existing components, colors and font sizes. Nothing may overlap or
be cut off at 375px wide.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) built it in about 4 minutes. It reported no typecheck or lint errors and 203 of 203 tests passed.
- Claude reviewed the code and found nothing to fix.
- Browser test: a new test account showed "2 of 4 done" after logging $10 (under the $50 budget, so it was also the first win), then "3 of 4 done" after adding a bill.

Pushed `getting-started`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 40. Polish pass - done

Small touches only: one "Done" button on the prize wheel, progress bars that fill smoothly, cards that fade in on Home, buttons that shrink a little when pressed, and no animations for people who turn on reduced motion. Claude will make the app icon and splash screen separately.

```powershell
git switch -c polish
```

Prompt for opencode (written by Claude):

```
Do a small polish pass. Do not change the layout, sizes, colors or text,
except where listed below.
Read src/components/prize-wheel.tsx, src/components/progress-bar.tsx,
src/components/button.tsx, src/components/card.tsx
and src/app/(app)/home.tsx first.

1. Prize wheel: after a spin, show one "Done" button instead of both
   "Done" and "Close". Before a spin, keep "Spin now" and "Spin later".
2. ProgressBar: animate the fill from its old width to its new width
   over 400ms with an ease-out curve, using React Native's Animated API.
   The first time it shows, animate from 0.
3. Home: fade the cards in when the page first loads, from opacity 0 to 1
   over 250ms, each card 40ms after the one before it. Only on the first
   load, not every time the data changes.
4. Button: while pressed, scale to 0.98, and return to 1 when released.
   Keep the current opacity change.
5. If the user has reduced motion turned on (AccessibilityInfo
   .isReduceMotionEnabled), skip all of these animations and show the
   final state right away. Put this check in one small hook in
   src/hooks/use-reduce-motion.ts and use it everywhere.
6. Do not install any new packages. Keep the animations on the native
   driver where React Native allows it.

Do not change the backend folder, README.md or any other feature.
Do not read or print backend/.env. Do not commit.
When done, run npm run typecheck, npm run lint and npm test,
and show me the real results.
```

Result:

- opencode (SubQ Savant 1.4 Free) did the polish pass in about 7 minutes. It reported no typecheck or lint errors and 203 of 203 tests passed.
- Claude reviewed the code and found nothing to fix.

Pushed `polish`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 41. App icon - done

Claude designed a BudgetQuest icon (a white wallet with a gold coin on the app's blue) and drew every size with a Python script: the app icon, the browser tab icon, the Android icon layers, and the splash image for later. Claude also added the icon to `app.json`.

```powershell
git switch -c app-icon
git add .
git commit -m "Add BudgetQuest app icon"
git push -u origin app-icon
```

Merged `app-icon` with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 42. Ran the app on my phone - done

Three things only worked in a browser. Claude fixed them:

| Problem | Fix |
|---|---|
| The app looked for the backend at `localhost`, which on a phone means the phone itself | `src/lib/api.ts` uses the laptop's Wi-Fi address on a phone (the same one Expo Go uses), with 3 new tests |
| Login and saved data used browser storage, which phones don't have | `expo-sqlite` adds the same kind of storage on phones (`src/storage/native-local-storage.native.ts`) |
| The backend only accepted connections from the laptop | Set `HOST=0.0.0.0` in `backend/.env` |

`app.json` now lists iOS and Android as well as web.

```powershell
git switch -c phone-support
npx expo install expo-sqlite
npm run typecheck
npm run lint
npm test
```

In `backend\.env`, change `HOST=127.0.0.1` to `HOST=0.0.0.0`, then restart the backend. On the phone: install Expo Go, join the same Wi-Fi, and scan the QR code from `npm start`.

Result:

- `npx expo install expo-sqlite` worked. Typecheck and lint show no errors, and 206 of 206 tests pass.
- Problem: Expo Go said "Project is incompatible with this version of Expo Go". Fix: updated Expo Go from the Play Store.
- Problem: the app said "Cannot reach the server". Cause: `HOST` in `backend\.env` was still `127.0.0.1`. Fix: Claude changed only that line to `HOST=0.0.0.0`, and I restarted the backend.
- Check: `http://192.168.1.160:3000/api/health` in Chrome on my phone showed `{"ok":true,"database":"connected"}`. Samsung Internet switched the address to https on its own, so use Chrome with `http://` typed in.
- It works on my phone: logged in as Revon Moore with my spending, bills, savings and streaks.
- Problem: the top of the app was under the phone's clock, Wi-Fi and battery. Fix: Claude added `BelowStatusBar` in `src/app/_layout.tsx`, which pushes every screen below the status bar on phones. Typecheck and lint pass.

Pushed `phone-support`, merged it with **Create a merge commit**, then ran `git switch main` and `git pull`.

### 43. Keep screens above the phone's bottom buttons - done

- Checked on my phone: the header now sits below the clock and battery on Home, Settings and Log spending.
- Problem: on Log spending, the Save changes button was behind the phone's bottom buttons.
- Fix: Claude made `BelowStatusBar` in `src/app/_layout.tsx` leave room at the bottom too, and removed the separate bottom spacing from the menu bar and `page.tsx` so it isn't counted twice. Typecheck and lint pass.
- Notes: Claude added `backend/SUMMARY.md` (everything I did, start to now), more Quick commands at the top, and the phone files in `CODE-GUIDE.md`. The README section is up to date.
- Pushed `phone-bottom-edge`, merged pull request #15 with **Create a merge commit**, then ran `git switch main` and `git pull` (main is at 77bba02).

```powershell
git switch -c phone-bottom-edge
git add .
git commit -m "Keep screens above the phone's bottom buttons"
git push -u origin phone-bottom-edge
```

### 44. Splash screen - done

Shows the app icon on the app's background color while the app opens (light and dark mode).
Claude added the `expo-splash-screen` plugin to `app.json`, using `assets/images/splash-icon.png`.

```powershell
git switch -c splash-screen
npx expo install expo-splash-screen
npx expo start --clear
```

Result: `expo-splash-screen` installed. Typecheck, lint and 206 of 206 tests pass. Pushed `splash-screen`, merged pull request #16, then ran `git switch main` and `git pull` (main is at 19b2e12). Expo Go may show its own loading screen, so the splash screen shows for sure once the app is installed as its own app.

### 45. Payday countdown - done

Home will show how many days until payday, with a bar for how far through the pay period you are. You set your payday in Settings.

Backend (Claude):

- New MySQL table `paydays` in `database/schema.sql`
- `getPayday`, `savePayday`, `deletePayday` in `src/app.js`, with routes `GET`, `PUT` and `DELETE /api/payday`
- Pay can be weekly, every 2 weeks (biweekly) or monthly. Monthly on the 31st uses the last day of short months.
- Start over (`DELETE /api/settings`) also removes the payday
- New test: `payday: countdown, rolls forward, start over clears it`. 12 of 12 backend tests pass on SQLite.

```powershell
git switch -c payday-countdown
cd backend
npm run db:setup
npm run test:mysql
```

App screens (opencode, SubQ Savant 1.4 Free, Build mode, `/new`), with this prompt:

> Add a payday countdown to the app. The backend is already done. (Full prompt: new `src/lib/payday-api.ts`, `src/lib/payday.ts` with `paydayHeadline` and `paydayProgress` plus tests, `src/components/payday-card.tsx` on Home after the Getting started card, and a Payday card in Settings after the Budget card with Weekly / Every 2 weeks / Monthly, a MM/DD/YYYY date, Save and Remove payday.)

```powershell
npm run typecheck
npm run lint
npm test
```

Result:

- `npm run test:mysql`: 12 of 12 pass on MySQL, including the new payday test.
- Typecheck and lint show no errors. 213 of 213 app tests pass (23 suites, 7 new).
- On my phone: Settings > Payday, Every 2 weeks, next payday 12/23/2026. Home shows "Payday in 11 days", Dec 23, 2026, and "Day 3 of 14".

```powershell
git add .
git commit -m "Add payday countdown"
git push -u origin payday-countdown
```

Pushed `payday-countdown`, merged pull request #17, then ran `git switch main` and `git pull` (main is at 87c69b0).

### 46. Category limits - done

Set a weekly or monthly limit for a category, like $100 a week on restaurants. Home warns when you're close (80% or more) or over.

Backend (Claude):

- New MySQL table `category_limits` in `database/schema.sql`
- `listLimits`, `saveLimit`, `deleteLimit` and `limitPeriod` in `src/app.js`, with routes `GET /api/limits`, and `PUT` and `DELETE /api/limits/CATEGORY`
- Weeks use the budget's week start day. Months run from the 1st to the last day.
- Start over (`DELETE /api/settings`) also removes the limits
- New test: `category limits: weekly and monthly, close and over`. 13 of 13 backend tests pass on SQLite.

```powershell
git switch -c category-limits
cd backend
npm run db:setup
npm run test:mysql
```

App screens (opencode, SubQ Savant 1.4 Free, Build mode, `/new`): new `src/lib/limits-api.ts`, `src/lib/limits.ts` (`limitMessage`) with tests, `src/components/limits-card.tsx` on Home after the payday card, and a Category limits card in Settings after the Payday card.

```powershell
cd C:\Users\rmoor\Budget-Spending-App
npm run typecheck
npm run lint
npm test
```

Result:

- Typecheck and lint show no errors. 217 of 217 app tests pass (24 suites).
- Mistake: I ran `npm run typecheck` and `npm run lint` in the `backend` folder, which said "Missing script". They only work in the main folder. `npm test` in `backend` runs the 13 backend tests on SQLite, and all passed.
- On my phone: Groceries $25 a week showed a red bar, "$32.00 of $25.00" and "Over by $7.00" ($32 of groceries this week). Changing it to $40 replaced the limit: an amber bar, "$32.00 of $40.00" and "Almost at your limit: $8.00 left".
- Remove payday works too: Home went back to "Add your payday in Settings to see a countdown".

```powershell
git add .
git commit -m "Add category limits"
git push -u origin category-limits
```

`npm run test:mysql`: 13 of 13 pass on MySQL. Pushed `category-limits`, merged pull request #18, then ran `git switch main` and `git pull` (main is at e575975).

### 47. Cleanup pass: less clutter, no repeats - done

Checked every page on my phone. Nothing overlaps, but some information shows up more than once and some cards are bigger than they need to be.

| Page | Change |
|---|---|
| Header | Remove "BudgetQuest member" under my name |
| Home | Remove the "Recent spending" list (History has it). Hide the payday card when no payday is saved |
| History | Remove "Best logging streak" (Home has it). Put the days in one "Recent days" card as rows |
| Rewards | Remove "X more points to go" (the button already says it). Shorten the intro to one line |
| Bills, Savings | Shorten the intro to one line |
| Bills, Settings | Category buttons in one row that scrolls sideways |
| Settings | Three headings: Account, Money, Look. Merge the profile card and Profile picture into one card, so the avatar shows once. Password fields hidden behind a Change password button. "Weeks start on" and currency move into the Budget card |

```powershell
git switch -c cleanup
```

Result of the first opencode pass: typecheck, lint and 217 of 217 tests pass. On my phone, everything in the table is done.

Second pass, after looking at the phone again:

- My idea: Budget, Payday and Category limits become tabs inside the Money section of Settings, so only one shows at a time.
- My idea: each category gets its own color (like Rocket Money), so they're easy to tell apart.
- History showed $365.49 three times (Spent, Total logged all time, Last 30 days), so the "Total logged, all time" card goes.
- Bills: payment history becomes rows in one card, and the Edit and Delete buttons on each bill get smaller.

Result of the second pass: typecheck, lint and 217 of 217 tests pass. On my phone, the category colors show on History, Bills and payment history. Payment history is one card of rows, and Edit and Delete are small.

Third pass (small):

- Savings: each goal has a full-width Delete goal button. Make it small like on Bills.
- Bills: "Next bill due" at the top repeats the first bill in the list, so it goes. The monthly total stays.

Result of the third pass: typecheck, lint and 217 of 217 tests pass. Checked on my phone: Settings Money tabs (Budget, Payday, Limits) each show one card, colored category icons show on Home, Log spending and Limits, Delete goal is small on Savings, and the Bills total card only shows the monthly total.

```powershell
git add .
git commit -m "Clean up the app: no repeats, smaller cards, category colors, Money tabs"
git push -u origin cleanup
```

Pushed `cleanup`, merged pull request #19, then ran `git switch main` and `git pull` (main is at fb549c8). `git switch -c polish` failed because a branch named `polish` already exists from step 40, so this one is called `ui-polish`.

### 48. UI polish: highlighted tabs, tab icons, cards that stand out - done

My ideas after the cleanup:

1. The selected tab was darker than the others, so it looked switched off. The selected tab gets the app's blue with white text, everywhere tabs are used.
2. Small icons on the Settings Money tabs: wallet (Budget), calendar (Payday), gauge (Limits).
3. Cards blended into the background. Claude lifted the card, selected and border colors of every dark background theme in `src/constants/theme.ts`. The page background stays dark, so it's still easy on the eyes. Light mode was already fine.

```powershell
git switch -c ui-polish
```

opencode did numbers 1 and 2 in `src/components/segmented-control.tsx` and `src/app/(app)/settings.tsx`. Typecheck, lint and 217 of 217 tests pass (including the new theme colors).

Checked on my phone (Sunset background): the selected tab is blue, and the cards stand out from the background.

My next two ideas, done by Claude:

- Home: "View rewards" is now a highlighted blue button (`variant="primary"` in `src/app/(app)/home.tsx`).
- Home: the savings reminder has a thin green edge on the left, a small green leaf icon, and "View savings" as a small green button (`src/components/savings-reminder-card.tsx`). Same size as before. Typecheck and lint pass.
- Checked on my phone: Money tabs show the blue selected tab with wallet, calendar and gauge icons. View rewards is a blue button. My change: "View savings" should be blue too, like the other buttons, so Claude changed it from green to blue. The green edge and leaf stay.
- `npm test` after the blue View savings change: 217 of 217 pass. Typecheck passes too.

```powershell
git add .
git commit -m "UI polish: highlighted tabs, tab icons, cards that stand out, clearer Home buttons"
git push -u origin ui-polish
```

Pushed `ui-polish`, merged pull request #20, then ran `git switch main` and `git pull` (main is at df86a74).

## December 14, 2026

### 49. Put the app online - done

Problem: my group couldn't sign up from their own devices. The backend and MySQL only ran on my laptop, so the app only worked on my laptop and on phones on my home Wi-Fi. `exp://192.168.1.160:8081` only works on my Wi-Fi, and `http://localhost:8081` only works on my laptop. Testers should be able to scan a QR code or open a link and sign up, with no MySQL or VS Code.

Plan: the backend and MySQL go on Railway (free plan). The backend also hands out the web version of the app, so there is one link for everything.

Code changes (Claude):

- `backend/src/app.js`: `serveWeb` hands out the built web app from `backend/public`. Anything under `/api` still goes to the backend.
- `backend/src/server.js`: uses `backend/public` if it exists.
- `backend/package.json`: `npm start` now sets up the tables, then starts the backend. `server.js` and `setup-db.js` read `.env` only if it exists, so the same command works on my laptop and on Railway (which uses the service's Variables).
- `backend/railway.json`: tells Railway to run `npm start`.

Results so far:

- Railway: MySQL added, the backend service (zippy-gentleness) got the database Variables, and `railway up` uploaded the `backend` folder.
- First upload crashed with `node: .env: not found`. Fixed by reading `.env` only if it exists.
- Second upload: `Database "railway" is ready.` and the backend is running.
- Link: https://zippy-gentleness-production-6dbe8628.up.railway.app (health check shows `{"ok":true,"database":"connected"}`).
- Signed up on my phone and laptop. Logging in with my old account failed, because the online database is new and empty.
- Problem: every icon was an empty box. Railway skips folders named `node_modules` when uploading, and the web build keeps its icon fonts in `backend/public/assets/node_modules`. Fixed with `scripts/fix-web-assets.mjs`, which copies them to `assets/vendor` and updates the links. `npm run build:online` now runs it automatically.
- After uploading again, the icons show on the online link.

Expo Go on any network:

- Claude added `.env` in the main folder with `EXPO_PUBLIC_API_URL=https://zippy-gentleness-production-6dbe8628.up.railway.app/api`. No password in it, the address is public.
- Start the app with a tunnel so phones on any Wi-Fi or cell data can scan the QR code:

```powershell
cd C:\Users\rmoor\Budget-Spending-App
npx expo start --tunnel --clear
```

- `--tunnel` first said I wasn't logged in to Expo. Fixed with `npx expo login`, then `npx expo start --tunnel --clear`. The QR code now uses an `.on.expo.app` address instead of `192.168.1.160`.
- Tested: signed up and logged in on my phone through Expo Go, as Revon Moore, using the online backend.
- The Expo tunnel web link (`.on.expo.app`) said "Cannot reach the server" in my laptop browser, because the backend only allowed `http://localhost:8081`. Fixed by adding the Variable `CORS_ORIGIN=*` on Railway (logins use a token, not cookies). Signed in on my laptop through the Railway link.

How people use the app now:

| Way in | Needs my laptop on? |
|---|---|
| Web link: https://zippy-gentleness-production-6dbe8628.up.railway.app | No |
| Expo Go: scan the QR code from `npx expo start --tunnel` | Yes, only to share the app screens. Data goes to Railway |

To update the online version after a change:

```powershell
cd C:\Users\rmoor\Budget-Spending-App
npm run build:online
cd backend
railway up
```
- `package.json`: `build:online` builds the web app into `backend/public`.
- `src/lib/api.ts`: uses the online backend when `EXPO_PUBLIC_API_URL` is set (for Expo Go) or when the web app is opened from the online link.
- Checked: typecheck passes, 13 of 13 backend tests pass, and a test server handed out the web pages while `/api` still worked.

```powershell
git switch -c go-online
npm run lint
npm test
npm run build:online
```

## Ideas for later

Decided to leave out (December 12): export to a spreadsheet and scanning bar codes. The app has what it needs.

Decided without the group (no reply after a week):

- Pull request #2 was merged (step 29).
- Bills don't count against the budget or win streak (step 30).

Still open:

- Should each day keep the budget it had?

Waiting on the instructor:

- Does the app have to run on a real phone?
- Is MySQL okay instead of SQLite?
- Is this much AI help okay?
