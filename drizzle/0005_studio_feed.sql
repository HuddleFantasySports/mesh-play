CREATE TABLE "studio_feed" (
	"user_id" text PRIMARY KEY NOT NULL,
	"window_id" text NOT NULL,
	"seq" integer DEFAULT 0 NOT NULL,
	"payload" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
