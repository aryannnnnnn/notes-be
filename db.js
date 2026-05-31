"use strict";

// PostgreSQL connection pool + schema bootstrap.
//
// Connection config comes from the standard libpq env vars, which `pg` reads
// automatically: PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE.
// Alternatively set DATABASE_URL=postgres://user:pass@host:5432/dbname.

const { Pool } = require("pg");

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : new Pool(); // falls back to PG* env vars

// Create the table if it doesn't exist yet. Retries so the app can start
// before the database is fully reachable (handy during provisioning).
async function init({ retries = 10, delayMs = 2000 } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(
        `CREATE TABLE IF NOT EXISTS notes (
           id   SERIAL PRIMARY KEY,
           text TEXT NOT NULL
         )`
      );
      console.log("database ready");
      return;
    } catch (err) {
      if (attempt >= retries) throw err;
      console.warn(
        `database not ready (attempt ${attempt}/${retries}): ${err.message} — retrying in ${delayMs}ms`
      );
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

module.exports = { pool, init };
