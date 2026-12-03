CREATE TYPE "public"."session_feedback_difficulty" AS ENUM('easy', 'just_right', 'too_hard');--> statement-breakpoint
CREATE TABLE "session_feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"workout_session_id" text NOT NULL,
	"difficulty" "session_feedback_difficulty",
	"had_discomfort" boolean,
	"discomfort_exercise_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_feedback_answer_check" CHECK ("session_feedback"."difficulty" is not null or "session_feedback"."had_discomfort" is not null),
	CONSTRAINT "session_feedback_discomfort_check" CHECK (("session_feedback"."had_discomfort" is true and "session_feedback"."discomfort_exercise_id" is not null) or ("session_feedback"."had_discomfort" is not true and "session_feedback"."discomfort_exercise_id" is null))
);
--> statement-breakpoint
ALTER TABLE "session_feedback" ADD CONSTRAINT "session_feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_feedback" ADD CONSTRAINT "session_feedback_workout_session_id_workout_session_id_fk" FOREIGN KEY ("workout_session_id") REFERENCES "public"."workout_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_feedback" ADD CONSTRAINT "session_feedback_discomfort_exercise_id_exercise_id_fk" FOREIGN KEY ("discomfort_exercise_id") REFERENCES "public"."exercise"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "session_feedback_session_idx" ON "session_feedback" USING btree ("workout_session_id");--> statement-breakpoint
CREATE INDEX "session_feedback_user_idx" ON "session_feedback" USING btree ("user_id");