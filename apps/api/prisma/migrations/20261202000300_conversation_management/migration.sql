BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE messages ADD COLUMN received_at TIMESTAMP(3) NOT NULL DEFAULT clock_timestamp();
CREATE INDEX messages_merchant_conversation_received_idx ON messages(merchant_id,conversation_id,received_at);
CREATE UNIQUE INDEX merchant_users_merchant_id_id_key ON merchant_users(merchant_id,id);
CREATE TABLE conversation_preferences (
 merchant_id UUID NOT NULL, conversation_id UUID NOT NULL, merchant_user_id UUID NOT NULL,
 favorite BOOLEAN NOT NULL DEFAULT false, last_read_at TIMESTAMP(3),
 PRIMARY KEY(merchant_id,conversation_id,merchant_user_id),
 FOREIGN KEY(merchant_id,conversation_id) REFERENCES conversations(merchant_id,id) ON DELETE CASCADE,
 FOREIGN KEY(merchant_id,merchant_user_id) REFERENCES merchant_users(merchant_id,id) ON DELETE CASCADE
);
CREATE TABLE conversation_notes (
 id UUID PRIMARY KEY, merchant_id UUID NOT NULL, conversation_id UUID NOT NULL, merchant_user_id UUID NOT NULL,
 content VARCHAR(4000) NOT NULL CHECK(length(btrim(content))>0), created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(merchant_id,conversation_id) REFERENCES conversations(merchant_id,id) ON DELETE CASCADE,
 FOREIGN KEY(merchant_id,merchant_user_id) REFERENCES merchant_users(merchant_id,id) ON DELETE RESTRICT
);
CREATE INDEX conversation_notes_merchant_id_conversation_id_created_at_idx ON conversation_notes(merchant_id,conversation_id,created_at);
CREATE INDEX handover_tickets_merchant_status_created_idx ON handover_tickets(merchant_id,status,created_at,id);
COMMIT;
