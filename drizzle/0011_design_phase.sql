CREATE TABLE "game_designs" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"round" integer NOT NULL,
	"slot" integer NOT NULL,
	"skill" text NOT NULL,
	"title" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"html" text NOT NULL,
	"theme" text,
	"parent_id" text,
	"request" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "design_brief" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "design_id" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "design_chosen_at" timestamp;--> statement-breakpoint
ALTER TABLE "game_designs" ADD CONSTRAINT "game_designs_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_designs_game_idx" ON "game_designs" USING btree ("game_id","round");