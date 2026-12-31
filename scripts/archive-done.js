import { pool } from '../src/db.js';

const { rowCount } = await pool.query(
  `UPDATE jobs SET archived_at = now()
   WHERE archived_at IS NULL AND status = 'done' AND finished_at < now() - interval '30 days'`,
);
console.log(`archived ${rowCount} jobs`);
await pool.end();
