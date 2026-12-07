import { createApp } from './app.mjs';
import { createPool } from './db.mjs';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
const secureCookies = process.env.NODE_ENV === 'production';
const origins = process.env.APP_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean);
if (secureCookies && (!origins?.length || !origins.every((origin) => origin.startsWith('https://')))) {
  throw new Error('Set APP_ORIGINS to the allowed HTTPS app origins in production.');
}

const pool = createPool();
try {
  await pool.query('SELECT 1 FROM schema_migrations LIMIT 1');
} catch (error) {
  await pool.end();
  throw new Error('Could not connect to the migrated database. Check DATABASE_URL and run db:setup.', { cause: error });
}

const server = createApp(pool, { origins, secureCookies }).listen(port, host, () => {
  console.log(`Stoveside API listening on ${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(() => void pool.end());
  });
}
