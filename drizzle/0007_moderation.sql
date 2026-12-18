CREATE TABLE "account_bans" (
	"user_id" text PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"banned_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_actions" (
	"id" text PRIMARY KEY NOT NULL,
	"admin_id" text NOT NULL,
	"action" text NOT NULL,
	"game_id" text,
	"user_id" text,
	"reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"reason" text NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"player_id" text,
	"ip_hash" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp,
	"resolved_by" text
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "removed_at" timestamp;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "removed_reason" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "removed_by" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "removed_source" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "removed_from" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "reviewed_at" timestamp;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "cover_uploads_blocked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "account_bans" ADD CONSTRAINT "account_bans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_actions_created_idx" ON "admin_actions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "admin_actions_game_idx" ON "admin_actions" USING btree ("game_id");--> statement-breakpoint
CREATE INDEX "admin_actions_user_idx" ON "admin_actions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "reports_game_status_idx" ON "reports" USING btree ("game_id","status");--> statement-breakpoint
CREATE INDEX "reports_ip_created_idx" ON "reports" USING btree ("ip_hash","created_at");--> statement-breakpoint
CREATE INDEX "reports_status_created_idx" ON "reports" USING btree ("status","created_at");