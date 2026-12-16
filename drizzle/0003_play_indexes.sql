CREATE INDEX "plays_game_day_idx" ON "plays" USING btree ("game_id","day");--> statement-breakpoint
CREATE INDEX "plays_created_idx" ON "plays" USING btree ("created_at");