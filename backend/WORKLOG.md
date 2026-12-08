# Backend work log - Revon Moore

Every instruction used to build the backend, in order. Newest step is at the bottom.
Run commands in PowerShell on Windows.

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
