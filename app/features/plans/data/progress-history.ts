import { and, eq } from "drizzle-orm";

import { workoutSession } from "~/features/sessions/data/schema";
import { db } from "~/shared/db/client";
import {
  buildProgressHistory,
  type HistoryPlan,
  type HistorySession,
  type ProgressHistory,
} from "../domain/progress-history";
import { plan, planDay } from "./schema";

/**
 * Historial semanal derivado de `workout_session`. Las planificadas necesitan
 * todos los planes (también archivados) para saber cuál estaba vigente al
 * cierre de cada semana.
 */
export async function getProgressHistory(
  userId: string,
  timeZone: string | null,
  now = new Date(),
): Promise<ProgressHistory> {
  const [sessions, plans] = await Promise.all([
    db
      .select({
        kind: workoutSession.kind,
        status: workoutSession.status,
        completedAt: workoutSession.completedAt,
        planId: planDay.planId,
      })
      .from(workoutSession)
      .leftJoin(planDay, eq(planDay.id, workoutSession.planDayId))
      .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, "completed"))),
    db
      .select({
        id: plan.id,
        daysPerWeek: plan.daysPerWeek,
        createdAt: plan.createdAt,
      })
      .from(plan)
      .where(eq(plan.userId, userId)),
  ]);

  return buildProgressHistory({
    sessions: sessions as HistorySession[],
    plans: plans as HistoryPlan[],
    now,
    timeZone,
  });
}
