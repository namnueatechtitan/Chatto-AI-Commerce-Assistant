BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE conversations ADD COLUMN control_revision INTEGER NOT NULL DEFAULT 0 CHECK (control_revision >= 0);
COMMIT;
