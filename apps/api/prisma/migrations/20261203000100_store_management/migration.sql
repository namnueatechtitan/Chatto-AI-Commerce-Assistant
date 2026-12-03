BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE users ADD COLUMN google_verified_email VARCHAR(255), ADD COLUMN google_picture_url TEXT;
ALTER TABLE merchants ADD COLUMN business_schedule JSONB, ADD COLUMN time_zone VARCHAR(80) NOT NULL DEFAULT 'Asia/Bangkok',
 ADD COLUMN public_contacts JSONB, ADD COLUMN staff_permissions JSONB, ADD COLUMN staff_permission_revision INTEGER NOT NULL DEFAULT 0;
CREATE TABLE staff_invitations (
 id UUID PRIMARY KEY, merchant_id UUID NOT NULL REFERENCES merchants(id), email VARCHAR(255) NOT NULL,
 token_hash VARCHAR(64) UNIQUE NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','REVOKED','EXPIRED')),
 invited_by_id UUID NOT NULL REFERENCES users(id), accepted_by_id UUID REFERENCES users(id),
 expires_at TIMESTAMP(3) NOT NULL, created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX staff_invitations_merchant_id_status_created_at_idx ON staff_invitations(merchant_id,status,created_at);
CREATE UNIQUE INDEX staff_invitations_pending_email ON staff_invitations(merchant_id,lower(email)) WHERE status='PENDING';
-- Existing role/global permission assignments and active memberships are not rewritten.
COMMIT;
