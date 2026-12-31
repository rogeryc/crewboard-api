-- Dispatch plans ahead: a job stays hidden from technicians until it's released.
ALTER TABLE jobs ADD COLUMN release_at timestamptz NOT NULL DEFAULT now();

-- Holiday cover: a technician can join a crew for a limited period.
ALTER TABLE crew_members
  ADD COLUMN starts_at timestamptz NOT NULL DEFAULT '-infinity',
  ADD COLUMN ends_at   timestamptz NOT NULL DEFAULT 'infinity';
