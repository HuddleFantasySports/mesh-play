ALTER TABLE "games" ADD COLUMN "payout_hold_at" timestamp;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "payout_hold_reason" text;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "counted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "not_counted" text;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "ip_hash" text;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "ticket" text;--> statement-breakpoint
CREATE UNIQUE INDEX "plays_ticket_idx" ON "plays" USING btree ("ticket");--> statement-breakpoint
CREATE INDEX "plays_game_ip_idx" ON "plays" USING btree ("game_id","ip_hash","created_at");--> statement-breakpoint
-- Plays recorded before fair-play counting were already in each game's play count, so they keep counting.
UPDATE "plays" SET "counted" = true WHERE "stage" = 'live';
