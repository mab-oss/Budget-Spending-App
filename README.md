# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Backend by Revon Moore

A Node.js and MySQL backend for BudgetQuest, in the [`backend`](backend) folder.

**Working and tested on MySQL (December 8 to 12, 2026):**

- Accounts: sign up, log in and log out (connected to the app's screens)
- Daily or weekly budgets and spending (connected to the app's screens)
- Budget check before spending (connected to the app's screens)
- Subscriptions and bills with next due dates (connected to the app's screens)
- Savings goals (connected to the app's screens)
- Win streak: each day or week you log spending and stay within budget counts as a win, and wins unlock badges
- Extras: bills due soon on the Home page, a weekly savings helper, and a spending by category chart
- Bills: paid bills turn green with the date paid, and a payment history; bills don't count as spending
- Over-budget warning pop-up, savings reminder, "Almost there" badge card and a "Getting started" checklist
- Settings: avatar, personal info, password change and background colors
- Points, spins and rewards saved in MySQL
- Monthly summary on the History page, a bottom menu for phones and an app icon
- Runs on an Android phone with Expo Go, with a splash screen
- Payday countdown and weekly or monthly category limits, saved in MySQL
- Cleaner layout: no repeated information, a color for each category, Settings grouped into Account, Money and Look, and highlighted tabs

**Try it online:** https://zippy-gentleness-production-6dbe8628.up.railway.app (sign up with any email). Expo Go also works from any network while `npx expo start --tunnel` runs.

**Left out on purpose:** export to a spreadsheet and bar code scanning.

**My work:** planned the backend features, set up the MySQL database, ran the backend and its tests, and fixed setup problems. The backend code was written with Claude (AI), and the app was connected to it with opencode (SubQ Savant 1.4 Free).

- [Setup and API guide](backend/README.md)
- [Code guide: what each part does](backend/CODE-GUIDE.md)
- [Work log with every step](backend/WORKLOG.md)
- [Summary of everything I did](backend/SUMMARY.md)
