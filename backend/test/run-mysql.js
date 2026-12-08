// Runs the same tests on your real MySQL server.
// It uses its own database (budgetquest_test), so your real data is not touched.
import { connect, createDatabase } from '../src/db.js';
import { runSuite } from './suite.js';

const TEST_DB = 'budgetquest_test';

runSuite(async () => {
  await createDatabase(TEST_DB);
  const db = connect(TEST_DB);
  await db.run('DELETE FROM users'); // also clears everything that belongs to them
  return db;
});
