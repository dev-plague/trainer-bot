import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "~/features/auth/data/schema";
import { exercise } from "~/features/exercises/data/schema";
import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type { PlanExercisePrescription } from "~/features/plans";
import { planDay, planExercise } from "~/features/plans/data/schema";

export const workoutSessionStatusEnum = pgEnum("workout_session_status", [
  "in_progress",
  "completed",
  "abandoned",
]);

export const workoutSessionKindEnum = pgEnum("workout_session_kind", ["plan", "free"]);

export const exerciseLogStatusEnum = pgEnum("exercise_log_status", ["pending", "done", "skipped"]);

export const feedbackDifficultyEnum = pgEnum("session_feedback_difficulty", [
  "easy",
  "just_right",
  "too_hard",
]);

export const workoutSession = pgTable(
  "workout_session",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: workoutSessionKindEnum("kind").notNull().default("plan"),
    planDayId: text("plan_day_id").references(() => planDay.id, { onDelete: "cascade" }),
    /** Grupos elegidos en una sesión libre; vacío en las sesiones del plan. */
    focusMuscles: text("focus_muscles").array().$type<MuscleGroup[]>().notNull().default([]),
    /** Tiempo que pidió la persona al crear una sesión libre. */
    targetMinutes: integer("target_minutes"),
    status: workoutSessionStatusEnum("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("workout_session_user_status_idx").on(table.userId, table.status),
    check(
      "workout_session_kind_plan_day_check",
      sql`(${table.kind} = 'plan' and ${table.planDayId} is not null) or (${table.kind} = 'free' and ${table.planDayId} is null)`,
    ),
    check(
      "workout_session_free_fields_check",
      sql`${table.kind} = 'plan' or (cardinality(${table.focusMuscles}) between 1 and 3 and ${table.targetMinutes} is not null)`,
    ),
  ],
);

/**
 * Feedback opcional de una sesión completada. Es dato de salud: cuelga del
 * usuario y de la sesión con cascada, y solo puede leerlo su dueño. Una fila
 * única por sesión permite editar sin duplicar.
 */
export const sessionFeedback = pgTable(
  "session_feedback",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    workoutSessionId: text("workout_session_id")
      .notNull()
      .references(() => workoutSession.id, { onDelete: "cascade" }),
    difficulty: feedbackDifficultyEnum("difficulty"),
    hadDiscomfort: boolean("had_discomfort"),
    discomfortExerciseId: text("discomfort_exercise_id").references(() => exercise.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("session_feedback_session_idx").on(table.workoutSessionId),
    index("session_feedback_user_idx").on(table.userId),
    check(
      "session_feedback_answer_check",
      sql`${table.difficulty} is not null or ${table.hadDiscomfort} is not null`,
    ),
    check(
      "session_feedback_discomfort_check",
      sql`(${table.hadDiscomfort} is true and ${table.discomfortExerciseId} is not null) or (${table.hadDiscomfort} is not true and ${table.discomfortExerciseId} is null)`,
    ),
  ],
);

export const exerciseLog = pgTable(
  "exercise_log",
  {
    id: text("id").primaryKey(),
    workoutSessionId: text("workout_session_id")
      .notNull()
      .references(() => workoutSession.id, { onDelete: "cascade" }),
    planExerciseId: text("plan_exercise_id").references(() => planExercise.id, {
      onDelete: "cascade",
    }),
    /** Ejercicio realmente ejecutado: puede ser la regresión del planificado. */
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercise.id, { onDelete: "restrict" }),
    /** Prescripción congelada en sesiones libres; en el plan se lee de plan_exercise. */
    prescription: jsonb("prescription").$type<PlanExercisePrescription["prescription"]>(),
    position: integer("position").notNull(),
    status: exerciseLogStatusEnum("status").notNull().default("pending"),
    /** Series ya completadas de este ejercicio; permite retomar a media serie. */
    setsCompleted: integer("sets_completed").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    note: text("note"),
  },
  (table) => [
    uniqueIndex("exercise_log_session_position_idx").on(table.workoutSessionId, table.position),
    check(
      "exercise_log_source_check",
      sql`${table.planExerciseId} is not null or ${table.prescription} is not null`,
    ),
  ],
);
