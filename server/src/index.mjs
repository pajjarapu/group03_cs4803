import { createApp } from './app.mjs';
import { createPool } from './db.mjs';
import { setupDatabase } from './setup.mjs';

const secure = process.env.NODE_ENV === 'production';
const host = process.env.HOST ?? (secure ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT ?? 3000);
const origins = process.env.APP_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean);
if (secure && (!origins?.length || !origins.every((origin) => /^https:\/\/[^/]+$/.test(origin)))) {
  throw new Error('Set APP_ORIGINS to the allowed HTTPS web app origins.');
}

const pool = createPool();
try {
  await setupDatabase(pool);
} catch (error) {
  await pool.end();
  throw new Error('Could not prepare PostgreSQL. Check DATABASE_URL and whether the database is running.', { cause: error });
}

const server = createApp(pool, { origins, secure }).listen(port, host, () => {
  console.log(`Stoveside API listening on ${host}:${port}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => void pool.end()));
}
