import { describe, expect, it } from "vitest";

import {
  canEditSessionFeedback,
  feedbackIsEmpty,
  feedbackWritePlan,
  isFeedbackExerciseAllowed,
  sessionFeedbackSchema,
} from "./session-feedback";

const exerciseId = "11111111-1111-4111-8111-111111111111";

describe("sessionFeedbackSchema", () => {
  it("acepta solo la dureza", () => {
    const result = sessionFeedbackSchema.safeParse({
      difficulty: "just_right",
      hadDiscomfort: null,
      discomfortExerciseId: null,
    });

    expect(result.success).toBe(true);
  });

  it("acepta molestia con un ejercicio", () => {
    const result = sessionFeedbackSchema.safeParse({
      difficulty: "too_hard",
      hadDiscomfort: true,
      discomfortExerciseId: exerciseId,
    });

    expect(result.success).toBe(true);
  });

  it("rechaza molestia sin ejercicio", () => {
    const result = sessionFeedbackSchema.safeParse({
      hadDiscomfort: true,
      discomfortExerciseId: null,
    });

    expect(result.success).toBe(false);
  });

  it("rechaza un ejercicio cuando no hubo molestia", () => {
    const result = sessionFeedbackSchema.safeParse({
      hadDiscomfort: false,
      discomfortExerciseId: exerciseId,
    });

    expect(result.success).toBe(false);
  });

  it("acepta un envío vacío para poder omitir", () => {
    const result = sessionFeedbackSchema.safeParse({});

    expect(result.success).toBe(true);

    if (result.success) {
      expect(feedbackIsEmpty(result.data)).toBe(true);
    }
  });
});

describe("feedbackWritePlan", () => {
  const difficultyOnly = sessionFeedbackSchema.parse({
    difficulty: "easy",
    hadDiscomfort: null,
    discomfortExerciseId: null,
  });
  const empty = sessionFeedbackSchema.parse({});

  it("guarda una fila nueva", () => {
    expect(feedbackWritePlan(difficultyOnly, null)).toEqual({ action: "insert" });
  });

  it("omite sin crear fila", () => {
    expect(feedbackWritePlan(empty, null)).toEqual({ action: "none" });
  });

  it("edita la fila existente en vez de duplicarla", () => {
    expect(feedbackWritePlan(difficultyOnly, { id: "feedback-1" })).toEqual({
      action: "update",
    });
  });
});

describe("isFeedbackExerciseAllowed", () => {
  it("solo acepta ejercicios de la sesión", () => {
    expect(isFeedbackExerciseAllowed(exerciseId, [exerciseId])).toBe(true);
    expect(isFeedbackExerciseAllowed(exerciseId, [])).toBe(false);
    expect(isFeedbackExerciseAllowed(null, [])).toBe(true);
  });
});

describe("canEditSessionFeedback", () => {
  it("exige ser el dueño y que la sesión esté completada", () => {
    expect(canEditSessionFeedback({ userId: "a", status: "completed" }, "a")).toBe(true);
    expect(canEditSessionFeedback({ userId: "a", status: "completed" }, "b")).toBe(false);
    expect(canEditSessionFeedback({ userId: "a", status: "in_progress" }, "a")).toBe(false);
    expect(canEditSessionFeedback({ userId: "a", status: "abandoned" }, "a")).toBe(false);
  });
});
