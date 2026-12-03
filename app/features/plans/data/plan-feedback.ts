import { and, eq } from "drizzle-orm";

import { exercise } from "~/features/exercises/data/schema";
import { sessionFeedback, workoutSession } from "~/features/sessions/data/schema";
import { db } from "~/shared/db/client";
import type { PlanFeedbackEntry } from "../domain/progression";
import { planDay } from "./schema";

/**
 * Feedback de las sesiones completadas del plan. Una fila por sesión; las que
 * no respondieron llegan con `difficulty` y `hadDiscomfort` nulos.
 */
export async function getPlanFeedback(
  userId: string,
  planId: string,
): Promise<PlanFeedbackEntry[]> {
  const rows = await db
    .select({
      difficulty: sessionFeedback.difficulty,
      hadDiscomfort: sessionFeedback.hadDiscomfort,
      exerciseSlug: exercise.slug,
    })
    .from(workoutSession)
    .innerJoin(planDay, eq(planDay.id, workoutSession.planDayId))
    .leftJoin(sessionFeedback, eq(sessionFeedback.workoutSessionId, workoutSession.id))
    .leftJoin(exercise, eq(exercise.id, sessionFeedback.discomfortExerciseId))
    .where(
      and(
        eq(workoutSession.userId, userId),
        eq(workoutSession.kind, "plan"),
        eq(workoutSession.status, "completed"),
        eq(planDay.planId, planId),
      ),
    );

  return rows;
}
