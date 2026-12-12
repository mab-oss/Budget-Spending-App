import { createApp } from './app.js';
import { connect } from './db.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const db = connect(process.env.DB_NAME || 'budgetquest');

try {
  await db.all('SELECT COUNT(*) AS total FROM users');
} catch (error) {
  console.error('Cannot use the database:', error.message || error.code);
  console.error('Check that MySQL is running, then run: npm run db:setup');
  process.exit(1);
}

createApp(db, { corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:8081' }).listen(
  port,
  host,
  () => console.log(`BudgetQuest backend running at http://localhost:${port}/api/health`),
);
