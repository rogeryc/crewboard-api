-- Dispatch keeps its own remarks on a job; technicians never see these.
ALTER TABLE notes ADD COLUMN office_only boolean NOT NULL DEFAULT false;
