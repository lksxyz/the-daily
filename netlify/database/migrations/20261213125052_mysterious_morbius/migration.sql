CREATE TYPE "item_kind" AS ENUM('task', 'habit', 'event');--> statement-breakpoint
CREATE TABLE "habit_checkins" (
	"id" text PRIMARY KEY,
	"item_id" text NOT NULL,
	"day" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"kind" "item_kind" NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"completed" boolean DEFAULT false NOT NULL,
	"due_at" timestamp,
	"start_at" timestamp,
	"end_at" timestamp,
	"location" text,
	"all_day" boolean DEFAULT false NOT NULL,
	"ics_uid" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "habit_checkins_item_day_idx" ON "habit_checkins" ("item_id","day");--> statement-breakpoint
CREATE INDEX "items_user_kind_idx" ON "items" ("user_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "items_user_ics_uid_idx" ON "items" ("user_id","ics_uid");--> statement-breakpoint
ALTER TABLE "habit_checkins" ADD CONSTRAINT "habit_checkins_item_id_items_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;