import { pool, transaction } from '../src/db.js';

await transaction(async (client) => {
  await client.query(`
    INSERT INTO technicians (name, token) VALUES
      ('Laura Mendez', 'laura-dev-token'), ('Peter Walsh', 'peter-dev-token');
    INSERT INTO crews (name) VALUES ('North'), ('Heating');
    INSERT INTO crew_members (crew_id, technician_id)
      SELECT c.id, t.id FROM crews c, technicians t
      WHERE (c.name, t.name) IN (('North', 'Laura Mendez'), ('Heating', 'Peter Walsh'));
    INSERT INTO sites (name, address, access_code) VALUES
      ('Harbour House', '12 Quay Street', '4471'), ('Mill Court', '3 Mill Lane', NULL);
    INSERT INTO jobs (site_id, crew_id, title)
      SELECT s.id, c.id, 'Annual boiler service' FROM sites s, crews c;
    INSERT INTO checklist_items (job_id, position, label)
      SELECT j.id, p.position, p.label FROM jobs j,
        (VALUES (1, 'Check pressure'), (2, 'Replace filter')) p (position, label);
  `);
});
console.log('seeded');
await pool.end();
