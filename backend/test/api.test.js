// Quick test with a temporary in-memory database. No MySQL needed (Node 22.13 or newer).
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

import { runSuite } from './suite.js';

runSuite(async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  const db = {
    all: async (sql, params = []) => sqlite.prepare(sql).all(...params),
    run: async (sql, params = []) => Number(sqlite.prepare(sql).run(...params).changes),
    isDuplicate: (error) => /UNIQUE/.test(error.message),
    close: async () => sqlite.close(),
  };
  // One connection, so transactions wait in line
  let queue = Promise.resolve();
  db.transaction = (work) => {
    const result = queue.then(async () => {
      sqlite.exec('BEGIN');
      try {
        const value = await work(db);
        sqlite.exec('COMMIT');
        return value;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    });
    queue = result.catch(() => {});
    return result;
  };
  return db;
});
