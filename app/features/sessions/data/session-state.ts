import { and, asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { exercise } from "~/features/exercises/data/schema";
import type { MobilityPhase } from "~/features/exercises/domain/exercise-seed";
import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type { PlanDayCategory, PlanExercisePrescription } from "~/features/plans";
import { planDay, planExercise } from "~/features/plans/data/schema";
import { db } from "~/shared/db/client";
import { exerciseLog, workoutSession } from "./schema";

const regressionExercise = alias(exercise, "regression_exercise");

export type SessionExercise = {
  logId: string;
  exerciseId: string;
  position: number;
  status: "pending" | "done" | "skipped";
  setsDone: number;
  prescription: PlanExercisePrescription["prescription"];
  slug: string;
  name: string;
  tips: string[];
  mobilityPhase: MobilityPhase | null;
  primaryMuscles: MuscleGroup[];
  isComplex: boolean;
  regression: { slug: string; name: string } | null;
};

export type SessionState = {
  id: string;
  kind: "plan" | "free";
  status: "in_progress" | "completed" | "abandoned";
  dayIndex: number;
  category: PlanDayCategory;
  focusMuscles: MuscleGroup[];
  targetMinutes: number | null;
  durationMinutes: number | null;
  exercises: SessionExercise[];
  currentIndex: number | null;
  doneCount: number;
  total: number;
};

export async function getSessionState(
  userId: string,
  sessionId: string,
): Promise<SessionState | null> {
  const [session] = await db
    .select()
    .from(workoutSession)
    .where(and(eq(workoutSession.id, sessionId), eq(workoutSession.userId, userId)))
    .limit(1);

  if (!session) return null;

  const [day] = session.planDayId
    ? await db
        .select({ dayIndex: planDay.dayIndex, category: planDay.category })
        .from(planDay)
        .where(eq(planDay.id, session.planDayId))
        .limit(1)
    : [];

  const rows = await db
    .select({
      logId: exerciseLog.id,
      exerciseId: exercise.id,
      position: exerciseLog.position,
      status: exerciseLog.status,
      setsDone: exerciseLog.setsCompleted,
      logPrescription: exerciseLog.prescription,
      planPrescription: planExercise.prescription,
      slug: exercise.slug,
      name: exercise.name,
      tips: exercise.tips,
      mobilityPhase: exercise.mobilityPhase,
      primaryMuscles: exercise.primaryMuscles,
      isComplex: exercise.isComplex,
      regressionSlug: regressionExercise.slug,
      regressionName: regressionExercise.name,
    })
    .from(exerciseLog)
    .leftJoin(planExercise, eq(planExercise.id, exerciseLog.planExerciseId))
    .innerJoin(exercise, eq(exercise.id, exerciseLog.exerciseId))
    .leftJoin(regressionExercise, eq(regressionExercise.id, exercise.regressionId))
    .where(eq(exerciseLog.workoutSessionId, session.id))
    .orderBy(asc(exerciseLog.position));

  const exercises: SessionExercise[] = [];

  for (const row of rows) {
    const prescription = row.logPrescription ?? row.planPrescription;

    if (!prescription) continue;

    exercises.push({
      logId: row.logId,
      exerciseId: row.exerciseId,
      position: row.position,
      status: row.status,
      setsDone: row.setsDone,
      prescription,
      slug: row.slug,
      name: row.name,
      tips: row.tips,
      mobilityPhase: row.mobilityPhase,
      primaryMuscles: row.primaryMuscles,
      isComplex: row.isComplex,
      regression:
        row.regressionSlug && row.regressionName
          ? { slug: row.regressionSlug, name: row.regressionName }
          : null,
    });
  }

  const currentIndex = exercises.findIndex((item) => item.status === "pending");
  const completedAt = session.completedAt;

  return {
    id: session.id,
    kind: session.kind,
    status: session.status,
    dayIndex: day?.dayIndex ?? 0,
    category: day?.category ?? "full_body",
    focusMuscles: session.focusMuscles,
    targetMinutes: session.targetMinutes,
    durationMinutes: completedAt
      ? Math.max(1, Math.round((completedAt.getTime() - session.startedAt.getTime()) / 60000))
      : null,
    exercises,
    currentIndex: currentIndex === -1 ? null : currentIndex,
    doneCount: exercises.filter((item) => item.status === "done").length,
    total: exercises.length,
  };
}
