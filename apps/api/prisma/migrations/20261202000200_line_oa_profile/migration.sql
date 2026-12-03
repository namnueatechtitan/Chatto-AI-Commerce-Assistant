-- OA display name reuses channels.channel_name; bot identity reuses line_bot_user_id.
-- Nullable additions preserve existing connections and require no data reset.
ALTER TABLE "channels"
  ADD COLUMN "line_basic_id" VARCHAR(255),
  ADD COLUMN "line_profile_picture_url" TEXT,
  ADD COLUMN "line_profile_updated_at" TIMESTAMP(3),
  ADD COLUMN "line_profile_refresh_after" TIMESTAMP(3);
