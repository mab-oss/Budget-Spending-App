import { existsSync } from 'node:fs';

import { createDatabase } from './db.js';

// On my laptop the settings come from .env. Online (Railway), there is no .env
// and the settings come from the service's Variables instead.
if (existsSync('.env')) process.loadEnvFile('.env');

const name = process.env.DB_NAME || 'budgetquest';
try {
  await createDatabase(name);
  console.log(`Database "${name}" is ready.`);
} catch (error) {
  console.error('Database setup failed:', error.message || error.code);
  if (error.code === 'ECONNREFUSED') console.error('MySQL is not running. Start it and try again.');
  if (error.code === 'ER_ACCESS_DENIED_ERROR') console.error('Check DB_USER and DB_PASSWORD in backend/.env');
  process.exitCode = 1;
}
