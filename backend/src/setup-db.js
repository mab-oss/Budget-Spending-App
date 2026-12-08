import { createDatabase } from './db.js';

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
