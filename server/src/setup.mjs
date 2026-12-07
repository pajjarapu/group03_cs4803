import { readFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { seedCatalog } from './catalog.mjs';
import { createPool, transaction } from './db.mjs';

const migrationsDirectory = new URL('../migrations/', import.meta.url);

export async function setupDatabase(pool) {
  const migrations = (await readdir(migrationsDirectory)).filter((name) => /^\d+_.*\.sql$/.test(name)).sort();
  await transaction(pool, async (db) => {
    await db.query('SELECT pg_advisory_xact_lock(4803003)');
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const { rows } = await db.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map(({ name }) => name));
    for (const filename of migrations) {
      if (applied.has(filename)) continue;
      await db.query(await readFile(new URL(filename, migrationsDirectory), 'utf8'));
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [filename]);
    }
    await seedCatalog(db);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pool = createPool();
  try {
    await setupDatabase(pool);
    console.log('PostgreSQL migrations applied and recipe catalog seeded.');
  } finally {
    await pool.end();
  }
}
