CREATE TABLE "puzzle_alerts" (
	"game_id" text NOT NULL,
	"puzzles_end" text NOT NULL,
	"days_left" integer NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "puzzle_alerts_game_id_puzzles_end_days_left_pk" PRIMARY KEY("game_id","puzzles_end","days_left")
);
--> statement-breakpoint
CREATE TABLE "studio_events" (
	"window_id" text NOT NULL,
	"seq" integer NOT NULL,
	"user_id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "studio_events_window_id_seq_pk" PRIMARY KEY("window_id","seq")
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "rights_confirmed_at" timestamp;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "rights_version" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "puzzles_end" text;--> statement-breakpoint
ALTER TABLE "puzzle_alerts" ADD CONSTRAINT "puzzle_alerts_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "studio_events_user_idx" ON "studio_events" USING btree ("user_id","created_at");