import { readdir, readFile } from 'node:fs/promises';
import { pool, transaction } from '../src/db.js';

const folder = new URL('../migrations/', import.meta.url);

await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
const { rows } = await pool.query('SELECT name FROM schema_migrations');
const applied = new Set(rows.map((row) => row.name));

for (const name of (await readdir(folder)).filter((file) => file.endsWith('.sql')).sort()) {
  if (applied.has(name)) continue;
  const sql = await readFile(new URL(name, folder), 'utf8');
  await transaction(async (client) => {
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
  });
  console.log(`applied ${name}`);
}
await pool.end();
