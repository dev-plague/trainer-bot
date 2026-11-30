import { MUSCLE_GROUPS, type MuscleGroup } from "~/features/exercises/domain/muscles";
import type { PlanDayCategory, PlanExercisePrescription, PlanMode } from "./contract";

/** Día mínimo que necesita la regla de intercambio: orden, contenido y estado. */
export type SwapDay = {
  id: string;
  dayIndex: number;
  category: PlanDayCategory;
  completed: boolean;
  /** Grupos principales del día para mostrarlos y comparar días consecutivos. */
  primaryMuscles: MuscleGroup[];
};

/** Lo que la pantalla ya tiene de cada día, sin consultar la base otra vez. */
export type SwapDaySource = {
  id: string;
  dayIndex: number;
  category: PlanDayCategory;
  exercises: readonly {
    primaryMuscles: readonly MuscleGroup[];
    prescription: { kind: PlanExercisePrescription["prescription"]["kind"] };
  }[];
};

export type DaySwapWarning = {
  dayIds: [string, string];
  dayIndexes: [number, number];
  muscles: MuscleGroup[];
};

export type DaySwapRejection = "strict_mode" | "same_day" | "unknown_day" | "completed_day";

export type DaySwapResult =
  | { ok: false; reason: DaySwapRejection }
  | {
      ok: true;
      fromDayId: string;
      toDayId: string;
      fromDayIndex: number;
      toDayIndex: number;
      days: SwapDay[];
      warning: DaySwapWarning | null;
      nextPendingDay: SwapDay | null;
    };

/**
 * Prepara los días para la regla pura: cuenta solo fuerza e isométricos y
 * conserva el orden del plan. La movilidad y el cardio de cierre no definen el
 * foco muscular del día; incluirlos haría que un trote compartiera «pierna» con
 * casi todo.
 */
export function toSwapDays(
  days: readonly SwapDaySource[],
  completedDayIndices: readonly number[],
): SwapDay[] {
  const completed = new Set(completedDayIndices);

  return [...days]
    .sort((a, b) => a.dayIndex - b.dayIndex)
    .map((day) => ({
      id: day.id,
      dayIndex: day.dayIndex,
      category: day.category,
      completed: completed.has(day.dayIndex),
      primaryMuscles: orderedMuscles(
        day.exercises
          .filter((exercise) => countsForDayMuscles(exercise.prescription.kind))
          .flatMap((exercise) => exercise.primaryMuscles),
      ),
    }));
}

/**
 * Intercambia dos días pendientes sin tocar su contenido. El modo estricto y
 * los días completados se rechazan; el resultado no muta la entrada.
 */
export function swapPendingDays(
  days: readonly SwapDay[],
  fromDayId: string,
  toDayId: string,
  mode: PlanMode,
): DaySwapResult {
  if (mode !== "flexible") return { ok: false, reason: "strict_mode" };
  if (fromDayId === toDayId) return { ok: false, reason: "same_day" };

  const from = days.find((day) => day.id === fromDayId);
  const to = days.find((day) => day.id === toDayId);

  if (!from || !to) return { ok: false, reason: "unknown_day" };
  if (from.completed || to.completed) return { ok: false, reason: "completed_day" };

  const next = days
    .map((day) => {
      if (day.id === from.id) return { ...day, dayIndex: to.dayIndex };
      if (day.id === to.id) return { ...day, dayIndex: from.dayIndex };

      return day;
    })
    .sort((a, b) => a.dayIndex - b.dayIndex);

  return {
    ok: true,
    fromDayId: from.id,
    toDayId: to.id,
    fromDayIndex: from.dayIndex,
    toDayIndex: to.dayIndex,
    days: next,
    warning: consecutiveMuscleWarning(next, days),
    nextPendingDay: nextPendingDay(next),
  };
}

/**
 * Primer día pendiente según el orden actual. Es la regla de «tu próxima
 * sesión»; no mira sesiones en curso, que la pantalla muestra aparte.
 */
export function nextPendingDay(days: readonly SwapDay[]): SwapDay | null {
  return [...days].sort((a, b) => a.dayIndex - b.dayIndex).find((day) => !day.completed) ?? null;
}

/**
 * Aviso de músculos principales repetidos entre días que quedan consecutivos
 * después del cambio. Solo reporta vecinos nuevos: no repite un aviso que ya
 * existía antes de intercambiar. El core no cuenta: aparece en casi todos los
 * días como estabilizador y haría ruido en cualquier combinación.
 */
export function consecutiveMuscleWarning(
  days: readonly SwapDay[],
  previousDays?: readonly SwapDay[],
): DaySwapWarning | null {
  const ordered = [...days].sort((a, b) => a.dayIndex - b.dayIndex);
  const previousPairs = previousDays ? adjacentPairs(previousDays) : new Set<string>();

  for (let index = 0; index < ordered.length - 1; index += 1) {
    const first = ordered[index];
    const second = ordered[index + 1];

    if (!first || !second || previousPairs.has(adjacencyKey(first, second))) continue;

    const muscles = sharedWarningMuscles(first, second);

    if (muscles.length > 0) {
      return {
        dayIds: [first.id, second.id],
        dayIndexes: [first.dayIndex, second.dayIndex],
        muscles,
      };
    }
  }

  return null;
}

function orderedMuscles(muscles: readonly MuscleGroup[]): MuscleGroup[] {
  const present = new Set(muscles);

  return MUSCLE_GROUPS.filter((muscle) => present.has(muscle));
}

function countsForDayMuscles(kind: PlanExercisePrescription["prescription"]["kind"]): boolean {
  return kind === "strength" || kind === "isometric";
}

function warningMuscles(muscles: readonly MuscleGroup[]): MuscleGroup[] {
  return muscles.filter((muscle) => muscle !== "core");
}

function sharedWarningMuscles(first: SwapDay, second: SwapDay): MuscleGroup[] {
  const secondMuscles = new Set(warningMuscles(second.primaryMuscles));

  return warningMuscles(first.primaryMuscles).filter((muscle) => secondMuscles.has(muscle));
}

function adjacentPairs(days: readonly SwapDay[]): Set<string> {
  const ordered = [...days].sort((a, b) => a.dayIndex - b.dayIndex);
  const pairs = new Set<string>();

  for (let index = 0; index < ordered.length - 1; index += 1) {
    const first = ordered[index];
    const second = ordered[index + 1];

    if (first && second) pairs.add(adjacencyKey(first, second));
  }

  return pairs;
}

function adjacencyKey(first: SwapDay, second: SwapDay): string {
  return [first.id, second.id].sort().join("|");
}
