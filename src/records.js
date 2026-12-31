import { pool } from './db.js';

// Jobs a technician ($1) can see right now.
const VISIBLE_JOBS = `
  SELECT j.*
  FROM jobs j
  WHERE j.archived_at IS NULL
    AND j.release_at <= now()
    AND (
      j.technician_id = $1
      OR EXISTS (
        SELECT 1 FROM crew_members m
        WHERE m.crew_id = j.crew_id
          AND m.technician_id = $1
          AND m.starts_at <= now()
          AND m.ends_at > now()
      )
    )`;

export async function canSeeJob(technicianId, jobId) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM (${VISIBLE_JOBS}) v WHERE v.id = $2`,
    [technicianId, jobId],
  );
  return rowCount > 0;
}

export async function listSites(technicianId) {
  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.address, s.access_code AS "accessCode"
     FROM sites s
     WHERE s.id IN (SELECT v.site_id FROM (${VISIBLE_JOBS}) v)
     ORDER BY s.id`,
    [technicianId],
  );
  return rows;
}

export async function listJobs(technicianId) {
  const { rows } = await pool.query(
    `SELECT v.id, v.site_id AS "siteId", v.title, v.status, c.name AS "crew",
            (SELECT count(*)::int FROM checklist_items i
             WHERE i.job_id = v.id AND NOT i.done) AS "openItems"
     FROM (${VISIBLE_JOBS}) v
     LEFT JOIN crews c ON c.id = v.crew_id
     ORDER BY v.id`,
    [technicianId],
  );
  return rows;
}

const NOTE = `
  SELECT n.id, n.job_id AS "jobId", t.name AS "author", n.body, n.created_at AS "createdAt"
  FROM notes n
  LEFT JOIN technicians t ON t.id = n.author_id`;

export async function listNotes(jobId) {
  const { rows } = await pool.query(
    `${NOTE} WHERE n.job_id = $1 AND NOT n.office_only ORDER BY n.id`,
    [jobId],
  );
  return rows;
}

export async function addNote(jobId, authorId, body) {
  const inserted = await pool.query(
    'INSERT INTO notes (job_id, author_id, body) VALUES ($1, $2, $3) RETURNING id',
    [jobId, authorId, body],
  );
  const { rows } = await pool.query(`${NOTE} WHERE n.id = $1`, [inserted.rows[0].id]);
  return rows[0];
}

const ITEM = 'id, job_id AS "jobId", position, label, done';

export async function listChecklist(jobId) {
  const { rows } = await pool.query(
    `SELECT ${ITEM} FROM checklist_items WHERE job_id = $1 ORDER BY position, id`,
    [jobId],
  );
  return rows;
}

export async function setItemDone(technicianId, itemId, done) {
  const { rows } = await pool.query(
    `UPDATE checklist_items SET done = $3
     WHERE id = $2 AND job_id IN (SELECT v.id FROM (${VISIBLE_JOBS}) v)
     RETURNING ${ITEM}`,
    [technicianId, itemId, done],
  );
  return rows[0];
}
