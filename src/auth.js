import { pool } from './db.js';
import { HttpError } from './http.js';

export async function authenticate(req) {
  const [, token] = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '') ?? [];
  if (token) {
    const { rows } = await pool.query(
      'SELECT id, name FROM technicians WHERE token = $1 AND active',
      [token],
    );
    if (rows.length) return rows[0];
  }
  throw new HttpError(401, 'unknown or inactive technician');
}
