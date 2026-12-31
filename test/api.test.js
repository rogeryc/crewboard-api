import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

if (!process.env.TEST_DATABASE_URL) throw new Error('set TEST_DATABASE_URL');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { pool } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const app = createApp();
let base;

before(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  for (const script of ['migrate', 'seed']) {
    execFileSync(process.execPath, [`scripts/${script}.js`], { env: process.env });
  }
  await new Promise((resolve) => app.listen(0, resolve));
  base = `http://localhost:${app.address().port}`;
});

after(async () => {
  app.closeAllConnections();
  app.close();
  await pool.end();
});

async function call(method, path, { token = 'laura-dev-token', body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test('unknown tokens are refused', async () => {
  assert.equal((await call('GET', '/jobs', { token: 'nope' })).status, 401);
});

test('technicians see the jobs of their crew and nobody else\'s', async () => {
  const { body } = await call('GET', '/jobs');
  assert.equal(body.length, 2);
  assert.ok(body.every((job) => job.crew === 'North' && job.openItems === 2));
  const other = await call('GET', '/jobs', { token: 'peter-dev-token' });
  assert.equal((await call('GET', `/jobs/${other.body[0].id}/notes`)).status, 404);
});

test('unreleased jobs stay hidden', async () => {
  const [job] = (await call('GET', '/jobs')).body;
  await pool.query(`UPDATE jobs SET release_at = now() + interval '1 day' WHERE id = $1`, [job.id]);
  assert.equal((await call('GET', '/jobs')).body.length, 1);
  await pool.query('UPDATE jobs SET release_at = now() WHERE id = $1', [job.id]);
});

test('notes can be added, and office notes stay private', async () => {
  const [job] = (await call('GET', '/jobs')).body;
  const added = await call('POST', `/jobs/${job.id}/notes`, { body: { body: 'Key is with reception' } });
  assert.equal(added.status, 201);
  assert.equal(added.body.author, 'Laura Mendez');
  await pool.query(`INSERT INTO notes (job_id, body, office_only) VALUES ($1, 'Late payer', true)`, [job.id]);
  assert.deepEqual((await call('GET', `/jobs/${job.id}/notes`)).body, [added.body]);
});

test('ticking an item lowers the open count', async () => {
  const [job] = (await call('GET', '/jobs')).body;
  const [item] = (await call('GET', `/jobs/${job.id}/checklist`)).body;
  assert.equal((await call('PATCH', `/checklist/${item.id}`, { body: { done: true } })).body.done, true);
  assert.equal((await call('GET', '/jobs')).body.find((j) => j.id === job.id).openItems, 1);
});
