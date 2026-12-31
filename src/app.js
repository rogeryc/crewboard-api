import http from 'node:http';
import { authenticate } from './auth.js';
import { HttpError, readJson, sendJson } from './http.js';
import * as records from './records.js';

async function visibleJob(technician, id) {
  if (!(await records.canSeeJob(technician.id, id))) throw new HttpError(404, 'job not found');
  return id;
}

const routes = [
  ['GET', /^\/sites$/, async ({ technician }) => [200, await records.listSites(technician.id)]],
  ['GET', /^\/jobs$/, async ({ technician }) => [200, await records.listJobs(technician.id)]],
  ['GET', /^\/jobs\/(\d{1,9})\/notes$/, async ({ technician, id }) => [
    200, await records.listNotes(await visibleJob(technician, id)),
  ]],
  ['POST', /^\/jobs\/(\d{1,9})\/notes$/, async ({ technician, id, req }) => {
    const { body } = await readJson(req);
    if (typeof body !== 'string' || !body.trim()) throw new HttpError(400, 'body is required');
    await visibleJob(technician, id);
    return [201, await records.addNote(id, technician.id, body)];
  }],
  ['GET', /^\/jobs\/(\d{1,9})\/checklist$/, async ({ technician, id }) => [
    200, await records.listChecklist(await visibleJob(technician, id)),
  ]],
  ['PATCH', /^\/checklist\/(\d{1,9})$/, async ({ technician, id, req }) => {
    const { done } = await readJson(req);
    if (typeof done !== 'boolean') throw new HttpError(400, 'done must be true or false');
    const item = await records.setItemDone(technician.id, id, done);
    if (!item) throw new HttpError(404, 'checklist item not found');
    return [200, item];
  }],
];

async function handle(req) {
  const url = new URL(req.url, 'http://localhost');
  const technician = await authenticate(req);
  for (const [method, pattern, action] of routes) {
    const match = pattern.exec(url.pathname);
    if (match && req.method === method) {
      return action({ technician, req, query: url.searchParams, id: Number(match[1]) });
    }
  }
  throw new HttpError(404, 'not found');
}

export function createApp() {
  return http.createServer(async (req, res) => {
    try {
      const [status, body] = await handle(req);
      sendJson(res, status, body);
    } catch (err) {
      if (!(err instanceof HttpError)) console.error(err);
      sendJson(res, err.status ?? 500, { error: err.status ? err.message : 'internal error' });
    }
  });
}
