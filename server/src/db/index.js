import pg from 'pg';
import config from '../config.js';

const pool = new pg.Pool(config.db);

pool.on('error', (err) => {
  console.error('Unexpected database pool error:', err.message);
});

export default pool;

export async function query(text, params) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    if (duration > 500) {
      console.warn(`Slow query (${duration}ms):`, text.substring(0, 120));
    }
    return res;
  } catch (err) {
    console.error('DB query error:', err.message);
    throw err;
  }
}

export async function getClient() {
  const client = await pool.connect();
  const originalRelease = client.release.bind(client);
  let released = false;
  client.release = () => {
    if (released) return;
    released = true;
    originalRelease();
  };
  return client;
}

export async function transaction(fn) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
