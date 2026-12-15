CREATE TABLE "events" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"source_uid" text NOT NULL,
	"source_recurrence_id" text,
	"title" text NOT NULL,
	"is_all_day" boolean DEFAULT false NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"start_date" date,
	"end_date" date,
	"location" text,
	"notes" text,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_identity_unique" UNIQUE NULLS NOT DISTINCT("user_id","source_uid","source_recurrence_id"),
	CONSTRAINT "events_shape_check" CHECK ((
        ("is_all_day" and "start_date" is not null and "end_date" is not null and "starts_at" is null and "ends_at" is null)
        or
        (not "is_all_day" and "start_date" is null and "end_date" is null and "starts_at" is not null and "ends_at" is not null)
      ))
);
--> statement-breakpoint
CREATE TABLE "habit_ticks" (
	"id" text PRIMARY KEY,
	"habit_id" text NOT NULL,
	"occurrence_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habit_ticks_habit_date_unique" UNIQUE("habit_id","occurrence_date")
);
--> statement-breakpoint
CREATE TABLE "habit_versions" (
	"id" text PRIMARY KEY,
	"habit_id" text NOT NULL,
	"effective_from" date NOT NULL,
	"weekdays" smallint NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "habit_versions_habit_effective_unique" UNIQUE("habit_id","effective_from"),
	CONSTRAINT "habit_versions_weekdays_range" CHECK ("weekdays" between 0 and 127)
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "todos" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"title" text NOT NULL,
	"note" text,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "events_user_starts_at_idx" ON "events" ("user_id","starts_at");--> statement-breakpoint
CREATE INDEX "events_user_start_date_idx" ON "events" ("user_id","start_date");--> statement-breakpoint
CREATE INDEX "events_user_deleted_idx" ON "events" ("user_id","deleted_at");--> statement-breakpoint
CREATE INDEX "habit_versions_habit_idx" ON "habit_versions" ("habit_id");--> statement-breakpoint
CREATE INDEX "habits_user_idx" ON "habits" ("user_id");--> statement-breakpoint
CREATE INDEX "todos_user_day_idx" ON "todos" ("user_id","day");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "habit_ticks" ADD CONSTRAINT "habit_ticks_habit_id_habits_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "habit_versions" ADD CONSTRAINT "habit_versions_habit_id_habits_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;