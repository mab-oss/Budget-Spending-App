import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createApp } from './app.js';
import { connect } from './db.js';

// On my laptop the settings come from .env. Online (Railway), there is no .env
// and the settings come from the service's Variables instead.
if (existsSync('.env')) process.loadEnvFile('.env');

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

// The built web app (npm run build:web in the main folder). Only used if it exists.
const webDir = fileURLToPath(new URL('../public', import.meta.url));

createApp(db, {
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:8081',
  webDir: existsSync(webDir) ? webDir : undefined,
}).listen(
  port,
  host,
  () => console.log(`BudgetQuest backend running at http://localhost:${port}/api/health`),
);
