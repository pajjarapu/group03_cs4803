import { pathToFileURL } from 'node:url';

import { createPool, transaction } from './db.mjs';

export async function setupDatabase(pool) {
  await transaction(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(4803410)');
    await db.query(`
      CREATE TABLE IF NOT EXISTS app_accounts (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE,
        password_digest text NOT NULL,
        time_zone text NOT NULL,
        kitchen jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS app_sessions (
        token_digest text PRIMARY KEY,
        account_id uuid NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL
      );
      CREATE INDEX IF NOT EXISTS app_sessions_expiry_idx ON app_sessions (expires_at);
      CREATE TABLE IF NOT EXISTS app_kitchen_operations (
        account_id uuid NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
        operation_id text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (account_id, operation_id)
      );
      CREATE INDEX IF NOT EXISTS app_kitchen_operations_created_idx ON app_kitchen_operations (created_at);
      CREATE TABLE IF NOT EXISTS app_meal_photos (
        account_id uuid NOT NULL REFERENCES app_accounts(id) ON DELETE CASCADE,
        meal_id text NOT NULL,
        photo bytea NOT NULL,
        PRIMARY KEY (account_id, meal_id)
      );
    `);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pool = createPool();
  try {
    await setupDatabase(pool);
    console.log('Stoveside database is ready.');
  } finally {
    await pool.end();
  }
}
