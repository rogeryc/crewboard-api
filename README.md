# Crewboard API

Backend for the Crewboard technician app. Technicians see the jobs they're
responsible for, the sites those jobs are at, and each job's notes and checklist.

## Running it

Needs Node 20+ and PostgreSQL 14+.

    npm install
    export DATABASE_URL=postgres://localhost/crewboard
    npm run migrate
    npm run seed
    npm start            # PORT defaults to 3000

`npm test` runs against `TEST_DATABASE_URL` and empties that database first.

In production we run several copies of the server behind a load balancer and
deploy a few times a day.

## API

Every request carries `Authorization: Bearer <technician token>`.

| Method and path            | Purpose                                 |
| -------------------------- | --------------------------------------- |
| `GET /sites`               | Sites where the technician has a job    |
| `GET /jobs`                | Jobs the technician can see             |
| `GET /jobs/:id/notes`      | Notes on one job                        |
| `POST /jobs/:id/notes`     | Add a note, `{ "body": "..." }`         |
| `GET /jobs/:id/checklist`  | Checklist of one job                    |
| `PATCH /checklist/:id`     | Tick or untick an item, `{ "done": true }` |

Errors are `{ "error": "message" }`.

## Who else writes to the database

- **Dispatch**, the office application, is a separate system. It connects to this
  database and inserts, updates and deletes rows in our tables directly. It manages
  technicians, crews, crew membership, sites, jobs, checklists and notes. We can't
  change its code, so existing tables and columns must keep working as they are.
- `npm run archive` runs nightly and archives jobs finished over 30 days ago.
- `npm run merge-sites -- <keepId> <duplicateId>` folds a duplicate site into another.
