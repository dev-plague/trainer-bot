import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray } from "drizzle-orm";

import { exercise } from "~/features/exercises/data/schema";
import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type {
  FocusedSessionRequest,
  GeneratedFocusedSession,
  RecentTrainingEntry,
} from "~/features/plans";
import { db } from "~/shared/db/client";
import { freeSessionValues } from "../domain/free-session";
import { exerciseLog, workoutSession } from "./schema";

export type FreeSessionInProgress = {
  id: string;
  focusMuscles: MuscleGroup[];
  targetMinutes: number | null;
  startedAt: Date;
};

/** Sesión libre que quedó a medias; la pantalla del plan puede ofrecer retomarla. */
export async function getInProgressFreeSessionForUser(
  userId: string,
): Promise<FreeSessionInProgress | null> {
  const [row] = await db
    .select({
      id: workoutSession.id,
      focusMuscles: workoutSession.focusMuscles,
      targetMinutes: workoutSession.targetMinutes,
      startedAt: workoutSession.startedAt,
    })
    .from(workoutSession)
    .where(
      and(
        eq(workoutSession.userId, userId),
        eq(workoutSession.kind, "free"),
        eq(workoutSession.status, "in_progress"),
      ),
    )
    .orderBy(desc(workoutSession.startedAt))
    .limit(1);

  return row ?? null;
}

/**
 * Músculos principales de los ejercicios realmente hechos en sesiones
 * completadas desde `since`. La UI decide hoy/ayer con la fecha local.
 */
export async function getRecentTraining(
  userId: string,
  since: Date,
): Promise<RecentTrainingEntry[]> {
  const rows = await db
    .select({
      muscles: exercise.primaryMuscles,
      group: exercise.equivalenceGroup,
      completedAt: workoutSession.completedAt,
    })
    .from(workoutSession)
    .innerJoin(
      exerciseLog,
      and(eq(exerciseLog.workoutSessionId, workoutSession.id), eq(exerciseLog.status, "done")),
    )
    .innerJoin(exercise, eq(exercise.id, exerciseLog.exerciseId))
    .where(
      and(
        eq(workoutSession.userId, userId),
        eq(workoutSession.status, "completed"),
        gte(workoutSession.completedAt, since),
      ),
    );

  const entries: RecentTrainingEntry[] = [];

  for (const row of rows) {
    if (!row.completedAt) continue;
    if (row.group === "mobility" || row.group === "cardio") continue;

    for (const muscle of row.muscles) {
      entries.push({ muscle, completedAt: row.completedAt });
    }
  }

  return entries;
}

/**
 * Guarda la sesión libre con la prescripción congelada en cada log. No toca
 * `plan`, `plan_day` ni la próxima sesión.
 */
export async function startFreeSession(
  userId: string,
  request: FocusedSessionRequest,
  generated: GeneratedFocusedSession,
): Promise<string | null> {
  const existing = await getInProgressFreeSessionForUser(userId);

  if (existing) return existing.id;
  if (generated.exercises.length === 0) return null;

  const slugs = [...new Set(generated.exercises.map((item) => item.exerciseSlug))];
  const rows = await db
    .select({ id: exercise.id, slug: exercise.slug })
    .from(exercise)
    .where(inArray(exercise.slug, slugs));
  const idBySlug = new Map(rows.map((row) => [row.slug, row.id]));
  const missing = slugs.filter((slug) => !idBySlug.has(slug));

  if (missing.length > 0) {
    throw new Error(`Ejercicios no encontrados en el catálogo: ${missing.join(", ")}`);
  }

  const sessionId = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(workoutSession).values({
      id: sessionId,
      ...freeSessionValues(userId, { ...request, muscles: generated.muscles }),
    });

    await tx.insert(exerciseLog).values(
      generated.exercises.map((item, position) => ({
        id: randomUUID(),
        workoutSessionId: sessionId,
        planExerciseId: null,
        exerciseId: idBySlug.get(item.exerciseSlug) as string,
        prescription: item.prescription,
        position,
        status: "pending" as const,
      })),
    );
  });

  return sessionId;
}

/** Descarta una sesión libre sin borrar el rastro; deja de aparecer como activa. */
export async function discardFreeSession(userId: string, sessionId: string): Promise<boolean> {
  const rows = await db
    .update(workoutSession)
    .set({ status: "abandoned" })
    .where(
      and(
        eq(workoutSession.id, sessionId),
        eq(workoutSession.userId, userId),
        eq(workoutSession.kind, "free"),
        eq(workoutSession.status, "in_progress"),
      ),
    )
    .returning({ id: workoutSession.id });

  return rows.length > 0;
}
