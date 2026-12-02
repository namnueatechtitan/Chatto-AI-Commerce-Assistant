BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

ALTER TABLE public.customers
  ADD COLUMN profile_updated_at TIMESTAMP(3),
  ADD COLUMN profile_refresh_after TIMESTAMP(3),
  ADD COLUMN profile_refresh_failures INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT customers_profile_failures_check CHECK (profile_refresh_failures BETWEEN 0 AND 10);

ALTER TABLE public.conversations ADD COLUMN main_conversation_id UUID;

-- Preserve all message IDs, timestamps, tickets and immutable AI execution FKs.
-- Prefer a human-owned / handover thread as the visible room; never resume its AI.
WITH rooms AS (
  SELECT id, first_value(id) OVER (
    PARTITION BY merchant_id, channel_id, customer_id
    ORDER BY CASE status::text WHEN 'human_active' THEN 0 WHEN 'handover_requested' THEN 1
      WHEN 'ai_active' THEN 2 WHEN 'resolved' THEN 3 ELSE 4 END, created_at, id
  ) AS main_id FROM public.conversations
)
UPDATE public.conversations c SET main_conversation_id = rooms.main_id
FROM rooms WHERE c.id = rooms.id AND c.id <> rooms.main_id;

WITH activity AS (
  SELECT coalesce(c.main_conversation_id, c.id) AS main_id,
    greatest(max(c.last_message_at), max(m.created_at)) AS latest
  FROM public.conversations c LEFT JOIN public.messages m
    ON m.merchant_id = c.merchant_id AND m.conversation_id = c.id
  GROUP BY coalesce(c.main_conversation_id, c.id)
)
UPDATE public.conversations c SET last_message_at = activity.latest
FROM activity WHERE c.id = activity.main_id AND activity.latest IS NOT NULL;

ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_main_not_self_check CHECK (main_conversation_id IS DISTINCT FROM id),
  ADD CONSTRAINT conversations_main_identity_fkey
    FOREIGN KEY (merchant_id, main_conversation_id, customer_id, channel_id)
    REFERENCES public.conversations(merchant_id, id, customer_id, channel_id)
    ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Prisma cannot express this partial index. Exactly one canonical room per identity.
CREATE UNIQUE INDEX conversations_one_main_per_customer
  ON public.conversations(merchant_id, channel_id, customer_id) WHERE main_conversation_id IS NULL;
CREATE INDEX conversations_merchant_id_main_conversation_id_idx ON public.conversations(merchant_id, main_conversation_id);
CREATE INDEX conversations_merchant_id_last_message_at_id_idx ON public.conversations(merchant_id, last_message_at, id);
CREATE INDEX messages_merchant_id_conversation_id_created_at_id_idx ON public.messages(merchant_id, conversation_id, created_at, id);

CREATE FUNCTION public.chatto_check_inbox_group() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.main_conversation_id IS DISTINCT FROM NEW.main_conversation_id THEN
    RAISE EXCEPTION 'Historical inbox grouping is immutable' USING ERRCODE='23514';
  END IF;
  IF NEW.main_conversation_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = NEW.main_conversation_id
        AND c.merchant_id = NEW.merchant_id AND c.customer_id = NEW.customer_id
        AND c.channel_id = NEW.channel_id AND c.main_conversation_id IS NULL) THEN
      RAISE EXCEPTION 'Inbox parent must be the canonical room of the same customer and channel' USING ERRCODE='23514';
    END IF;
    IF EXISTS (SELECT 1 FROM public.conversations c WHERE c.main_conversation_id = NEW.id) THEN
      RAISE EXCEPTION 'Canonical inbox room with historical children cannot become a child' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER conversations_check_inbox_group BEFORE INSERT OR UPDATE OF main_conversation_id, merchant_id, customer_id, channel_id
  ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.chatto_check_inbox_group();

-- Applies to customer, AI and existing human messages, including late writes to old threads.
CREATE FUNCTION public.chatto_update_inbox_activity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE room_id UUID;
BEGIN
  SELECT coalesce(main_conversation_id,id) INTO room_id FROM public.conversations
    WHERE id=NEW.conversation_id AND merchant_id=NEW.merchant_id;
  UPDATE public.conversations SET last_message_at = greatest(last_message_at,NEW.created_at)
    WHERE id=room_id AND merchant_id=NEW.merchant_id;
  RETURN NEW;
END $$;
CREATE TRIGGER messages_update_inbox_activity AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.chatto_update_inbox_activity();

COMMIT;
