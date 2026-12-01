BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';

-- The final delivery gate uses this revision for both the static snapshot and
-- live SQL facts. Extend the existing variant trigger so one update bumps once.
CREATE OR REPLACE FUNCTION public."chatto_bump_static_knowledge_revision"()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  affected_merchants UUID[];
  affected_merchant UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    affected_merchants := ARRAY[NEW.merchant_id];
  ELSIF TG_OP = 'DELETE' THEN
    affected_merchants := ARRAY[OLD.merchant_id];
  ELSE
    -- A no-op assignment and updated_at alone must never advance the revision.
    IF TG_TABLE_NAME = 'products' THEN
      IF ROW(OLD.merchant_id, OLD.name, OLD.description, OLD.category, OLD.brand, OLD.status)
         IS NOT DISTINCT FROM
         ROW(NEW.merchant_id, NEW.name, NEW.description, NEW.category, NEW.brand, NEW.status) THEN
        RETURN NEW;
      END IF;
    ELSIF TG_TABLE_NAME = 'product_variants' THEN
      IF ROW(OLD.merchant_id, OLD.product_id, OLD.variant_name, OLD.sku, OLD.color, OLD.size, OLD.status, OLD.price, OLD.currency)
         IS NOT DISTINCT FROM
         ROW(NEW.merchant_id, NEW.product_id, NEW.variant_name, NEW.sku, NEW.color, NEW.size, NEW.status, NEW.price, NEW.currency) THEN
        RETURN NEW;
      END IF;
    ELSIF TG_TABLE_NAME = 'knowledge_base_documents' THEN
      IF ROW(OLD.merchant_id, OLD.type, OLD.title, OLD.content, OLD.status)
         IS NOT DISTINCT FROM
         ROW(NEW.merchant_id, NEW.type, NEW.title, NEW.content, NEW.status) THEN
        RETURN NEW;
      END IF;
    END IF;
    affected_merchants := ARRAY[OLD.merchant_id, NEW.merchant_id];
  END IF;

  FOR affected_merchant IN
    SELECT DISTINCT value FROM unnest(affected_merchants) AS value ORDER BY value
  LOOP
    -- Preserve cascade behavior when a merchant no longer exists.
    INSERT INTO public."merchant_knowledge_revisions" ("merchant_id", "revision", "updated_at")
    SELECT "id", 1, CURRENT_TIMESTAMP FROM public."merchants" WHERE "id" = affected_merchant
    ON CONFLICT ("merchant_id") DO UPDATE SET
      "revision" = "merchant_knowledge_revisions"."revision" + 1,
      "updated_at" = CURRENT_TIMESTAMP;
  END LOOP;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER "variants_static_knowledge_revision"
AFTER INSERT OR DELETE OR UPDATE OF "merchant_id", "product_id", "variant_name", "sku", "color", "size", "status", "price", "currency"
ON public."product_variants" FOR EACH ROW EXECUTE FUNCTION public."chatto_bump_static_knowledge_revision"();

COMMIT;
