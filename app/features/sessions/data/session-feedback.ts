import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";

import { db } from "~/shared/db/client";
import {
  feedbackWritePlan,
  type SessionFeedbackInput,
  type StoredSessionFeedback,
} from "../domain/session-feedback";
import { exerciseLog, sessionFeedback, workoutSession } from "./schema";

export type SaveFeedbackResult = "saved" | "not_found" | "invalid_exercise";

export async function getSessionFeedback(
  userId: string,
  sessionId: string,
): Promise<StoredSessionFeedback | null> {
  const [row] = await db
    .select({
      difficulty: sessionFeedback.difficulty,
      hadDiscomfort: sessionFeedback.hadDiscomfort,
      discomfortExerciseId: sessionFeedback.discomfortExerciseId,
    })
    .from(sessionFeedback)
    .where(and(eq(sessionFeedback.workoutSessionId, sessionId), eq(sessionFeedback.userId, userId)))
    .limit(1);

  return row ?? null;
}

/**
 * Guarda o edita el feedback de una sesión completada del usuario. Un envío
 * vacío no crea fila. La sesión y el ejercicio se comprueban contra la base,
 * no solo contra el formulario.
 */
export async function saveSessionFeedback(
  userId: string,
  sessionId: string,
  input: SessionFeedbackInput,
): Promise<SaveFeedbackResult> {
  const [session] = await db
    .select({ id: workoutSession.id, status: workoutSession.status })
    .from(workoutSession)
    .where(and(eq(workoutSession.id, sessionId), eq(workoutSession.userId, userId)))
    .limit(1);

  if (session?.status !== "completed") return "not_found";

  if (input.hadDiscomfort === true && input.discomfortExerciseId) {
    const [log] = await db
      .select({ id: exerciseLog.id })
      .from(exerciseLog)
      .where(
        and(
          eq(exerciseLog.workoutSessionId, sessionId),
          eq(exerciseLog.exerciseId, input.discomfortExerciseId),
        ),
      )
      .limit(1);

    if (!log) return "invalid_exercise";
  }

  const [existing] = await db
    .select({ id: sessionFeedback.id })
    .from(sessionFeedback)
    .where(and(eq(sessionFeedback.workoutSessionId, sessionId), eq(sessionFeedback.userId, userId)))
    .limit(1);

  const plan = feedbackWritePlan(input, existing ?? null);

  if (plan.action === "none") return "saved";

  if (plan.action === "update" && existing) {
    await db
      .update(sessionFeedback)
      .set({
        difficulty: input.difficulty,
        hadDiscomfort: input.hadDiscomfort,
        discomfortExerciseId: input.discomfortExerciseId,
        updatedAt: new Date(),
      })
      .where(and(eq(sessionFeedback.id, existing.id), eq(sessionFeedback.userId, userId)));

    return "saved";
  }

  await db.insert(sessionFeedback).values({
    id: randomUUID(),
    userId,
    workoutSessionId: sessionId,
    difficulty: input.difficulty,
    hadDiscomfort: input.hadDiscomfort,
    discomfortExerciseId: input.discomfortExerciseId,
  });

  return "saved";
}
