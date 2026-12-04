CREATE TYPE "public"."plan_regeneration_kind" AS ENUM('renew', 'adjust');--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "source_plan_id" text;--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "regeneration_kind" "plan_regeneration_kind";--> statement-breakpoint
ALTER TABLE "plan" ADD COLUMN "progression_snapshot" jsonb;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_source_plan_id_plan_id_fk" FOREIGN KEY ("source_plan_id") REFERENCES "public"."plan"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plan_source_plan_idx" ON "plan" USING btree ("source_plan_id");