ALTER TABLE "game_data" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "preview_key" text DEFAULT replace(gen_random_uuid()::text, '-', '') NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "games_preview_key_idx" ON "games" USING btree ("preview_key");--> statement-breakpoint
-- Existing upload versions: their last batch arrived when they were created.
UPDATE "game_data" SET "updated_at" = "created_at";