import { z } from "zod";

export const FEEDBACK_DIFFICULTIES = ["easy", "just_right", "too_hard"] as const;
export type FeedbackDifficulty = (typeof FEEDBACK_DIFFICULTIES)[number];

export const sessionFeedbackSchema = z
  .object({
    difficulty: z.enum(FEEDBACK_DIFFICULTIES).nullable().default(null),
    hadDiscomfort: z.boolean().nullable().default(null),
    discomfortExerciseId: z.uuid().nullable().default(null),
  })
  .superRefine((value, context) => {
    if (value.hadDiscomfort === true && !value.discomfortExerciseId) {
      context.addIssue({
        code: "custom",
        path: ["discomfortExerciseId"],
        message: "Elige el ejercicio donde sentiste la molestia.",
      });
    }

    if (value.hadDiscomfort !== true && value.discomfortExerciseId) {
      context.addIssue({
        code: "custom",
        path: ["discomfortExerciseId"],
        message: "Solo se indica un ejercicio cuando hubo molestia.",
      });
    }
  });

export type SessionFeedbackInput = z.infer<typeof sessionFeedbackSchema>;

export type StoredSessionFeedback = {
  difficulty: FeedbackDifficulty | null;
  hadDiscomfort: boolean | null;
  discomfortExerciseId: string | null;
};

export function feedbackIsEmpty(input: SessionFeedbackInput): boolean {
  return input.difficulty === null && input.hadDiscomfort === null;
}

export type FeedbackWritePlan = { action: "none" } | { action: "insert" } | { action: "update" };

/**
 * Omitir no crea fila. Guardar crea una; volver a guardar la misma sesión la
 * actualiza. Así el feedback es editable sin duplicados.
 */
export function feedbackWritePlan(
  input: SessionFeedbackInput,
  existing: { id: string } | null,
): FeedbackWritePlan {
  if (feedbackIsEmpty(input)) return { action: "none" };

  return existing ? { action: "update" } : { action: "insert" };
}

/** El ejercicio de la molestia tiene que ser uno de los ejecutados en la sesión. */
export function isFeedbackExerciseAllowed(
  exerciseId: string | null,
  sessionExerciseIds: readonly string[],
): boolean {
  if (!exerciseId) return true;

  return sessionExerciseIds.includes(exerciseId);
}

/** Solo el dueño puede leer o editar el feedback de una sesión completada. */
export function canEditSessionFeedback(
  session: { userId: string; status: "in_progress" | "completed" | "abandoned" },
  userId: string,
): boolean {
  return session.userId === userId && session.status === "completed";
}
