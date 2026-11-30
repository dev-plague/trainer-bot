CREATE TYPE "public"."workout_session_kind" AS ENUM('plan', 'free');--> statement-breakpoint
ALTER TABLE "exercise_log" ALTER COLUMN "plan_exercise_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_session" ALTER COLUMN "plan_day_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "exercise_log" ADD COLUMN "prescription" jsonb;--> statement-breakpoint
ALTER TABLE "workout_session" ADD COLUMN "kind" "workout_session_kind" DEFAULT 'plan' NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_session" ADD COLUMN "focus_muscles" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_session" ADD COLUMN "target_minutes" integer;--> statement-breakpoint
ALTER TABLE "exercise_log" ADD CONSTRAINT "exercise_log_source_check" CHECK ("exercise_log"."plan_exercise_id" is not null or "exercise_log"."prescription" is not null);--> statement-breakpoint
ALTER TABLE "workout_session" ADD CONSTRAINT "workout_session_kind_plan_day_check" CHECK (("workout_session"."kind" = 'plan' and "workout_session"."plan_day_id" is not null) or ("workout_session"."kind" = 'free' and "workout_session"."plan_day_id" is null));--> statement-breakpoint
ALTER TABLE "workout_session" ADD CONSTRAINT "workout_session_free_fields_check" CHECK ("workout_session"."kind" = 'plan' or (cardinality("workout_session"."focus_muscles") between 1 and 3 and "workout_session"."target_minutes" is not null));