CREATE TABLE "game_data" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"name" text NOT NULL,
	"version" integer NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"release" text DEFAULT 'all' NOT NULL,
	"key_field" text,
	"rows" jsonb NOT NULL,
	"row_count" integer NOT NULL,
	"bytes" integer NOT NULL,
	"batch_id" text,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "plan" jsonb;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "published_data" jsonb;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "player_id" text;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "stage" text DEFAULT 'live' NOT NULL;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "game_version" integer;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "day" text;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "summary" text;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "duration_ms" integer;--> statement-breakpoint
ALTER TABLE "plays" ADD COLUMN "detail" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "game_data_game_name_version_idx" ON "game_data" USING btree ("game_id","name","version");--> statement-breakpoint
CREATE INDEX "plays_player_idx" ON "plays" USING btree ("player_id","created_at");