import { readFile } from 'node:fs/promises';

import mysql from 'mysql2/promise';

function connectionOptions() {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    dateStrings: true, // keep dates as 'YYYY-MM-DD'
  };
}

function checkName(name) {
  if (!/^\w+$/.test(name)) throw new Error('DB_NAME can only use letters, numbers and _');
  return name;
}

// Every ? in a query is filled in safely by MySQL, which prevents SQL injection.
function wrap(connection) {
  return {
    async all(sql, params = []) {
      const [rows] = await connection.execute(sql, params);
      return rows;
    },
    /** Returns how many rows changed. */
    async run(sql, params = []) {
      const [result] = await connection.execute(sql, params);
      return result.affectedRows;
    },
  };
}

export function connect(name) {
  const pool = mysql.createPool({ ...connectionOptions(), database: checkName(name) });
  return {
    ...wrap(pool),
    /** Runs several queries as one: all of them save, or none do. */
    async transaction(work) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const result = await work(wrap(connection));
        await connection.commit();
        return result;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
    isDuplicate: (error) => error.code === 'ER_DUP_ENTRY',
    close: () => pool.end(),
  };
}

/** Creates the database and any missing tables. Existing data is kept. */
export async function createDatabase(name) {
  const connection = await mysql.createConnection({
    ...connectionOptions(),
    multipleStatements: true,
  });
  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${checkName(name)} CHARACTER SET utf8mb4`);
    await connection.query(`USE ${name}`);
    await connection.query(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  } finally {
    await connection.end();
  }
}
