import { pool, transaction } from '../src/db.js';

const [keep, duplicate] = process.argv.slice(2).map(Number);
if (!keep || !duplicate || keep === duplicate) {
  console.error('usage: npm run merge-sites -- <keepId> <duplicateId>');
  process.exit(1);
}

await transaction(async (client) => {
  await client.query('UPDATE jobs SET site_id = $1 WHERE site_id = $2', [keep, duplicate]);
  await client.query('DELETE FROM sites WHERE id = $1', [duplicate]);
});
console.log(`merged site ${duplicate} into ${keep}`);
await pool.end();
