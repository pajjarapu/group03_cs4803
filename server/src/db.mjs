import { Pool } from 'pg';

export function createPool(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('Set DATABASE_URL in server/.env.');
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5_000 });
  pool.on('error', () => console.error('An idle database connection failed.'));
  return pool;
}

export async function transaction(pool, callback) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await callback(db);
    await db.query('COMMIT');
    return result;
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}
