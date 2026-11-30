import type { Equipment } from "~/features/exercises/domain/equipment";
import type { ExerciseLevel, ExercisePlace } from "~/features/exercises/domain/exercise-seed";
import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type { PlanExercisePrescription, PlanWarning } from "./contract";
import type { CandidateExercise } from "./generate";
import {
  buildMobilityBlockForFocus,
  fitPrescription,
  isExerciseAvailable,
  levelScore,
  prescriptionSeconds,
} from "./generate";
import { type PlanGoal, profileFor } from "./profiles";

export const FOCUSED_MAX_MUSCLES = 3;
export const FOCUSED_MAX_EXERCISES = 6;

export type RecentTrainingEntry = {
  muscle: MuscleGroup;
  completedAt: Date;
};

export type RecentMuscle = {
  muscle: MuscleGroup;
  when: "today" | "yesterday";
};

export type FocusedSessionRequest = {
  muscles: readonly MuscleGroup[];
  sessionMinutes: number;
  goal: PlanGoal;
  level: ExerciseLevel;
  place: ExercisePlace;
  equipment: readonly Equipment[];
  limitations: string;
  recentMuscles?: readonly RecentMuscle[];
};

export type FocusedSessionWarning =
  | PlanWarning
  | { code: "time_capped"; detail: string }
  | { code: "muscle_not_covered"; detail: MuscleGroup }
  | { code: "recently_trained"; detail: MuscleGroup; when: "today" | "yesterday" };

export type GeneratedFocusedSession = {
  muscles: MuscleGroup[];
  exercises: PlanExercisePrescription[];
  warnings: FocusedSessionWarning[];
  requestedMinutes: number;
  estimatedMinutes: number;
};

/**
 * Genera una sesión temporal para 1–3 grupos. Reutiliza el perfil, la cascada
 * de equipo y la movilidad del motor; solo cambia la forma de elegir el foco.
 */
export function generateFocusedSession(
  request: FocusedSessionRequest,
  catalog: readonly CandidateExercise[],
): GeneratedFocusedSession {
  const muscles = [...new Set(request.muscles)].slice(0, FOCUSED_MAX_MUSCLES);
  const warnings: FocusedSessionWarning[] = [];
  const profile = profileFor(request.goal, request.level);
  const pool = catalog.filter((exercise) => isExerciseAvailable(exercise, request));
  const warmup = buildMobilityBlockForFocus("warmup", muscles, pool);
  const cooldown = buildMobilityBlockForFocus("cooldown", muscles, pool);

  if (warmup.missing) warnings.push({ code: "missing_mobility", detail: "warmup" });
  if (cooldown.missing) warnings.push({ code: "missing_mobility", detail: "cooldown" });

  const mobilitySeconds = [...warmup.exercises, ...cooldown.exercises].reduce(
    (total, exercise) => total + prescriptionSeconds(exercise.prescription),
    0,
  );
  let remainingSeconds = Math.max(0, request.sessionMinutes * 60 - mobilitySeconds);
  const maxPerMuscle = maxPerMuscleFor(muscles.length);
  const main: PlanExercisePrescription[] = [];
  const used = new Set<string>();
  const usedGroups = new Set<string>();
  const counts = new Map<MuscleGroup, number>();
  const exhausted = new Set<MuscleGroup>();
  const selected = new Set(muscles);

  const tryAdd = (muscle: MuscleGroup): boolean => {
    if ((counts.get(muscle) ?? 0) >= maxPerMuscle) {
      exhausted.add(muscle);

      return false;
    }

    if (main.length >= FOCUSED_MAX_EXERCISES) return false;

    const candidates = pool
      .filter(
        (exercise) =>
          isMainExercise(exercise) &&
          exercise.primaryMuscles.includes(muscle) &&
          !used.has(exercise.slug) &&
          !exercise.primaryMuscles.some(
            (covered) => selected.has(covered) && (counts.get(covered) ?? 0) >= maxPerMuscle,
          ),
      )
      .sort(
        (a, b) =>
          levelScore(a.level, request.level) - levelScore(b.level, request.level) ||
          (usedGroups.has(a.equivalenceGroup) ? 1 : 0) -
            (usedGroups.has(b.equivalenceGroup) ? 1 : 0) ||
          a.slug.localeCompare(b.slug),
      );

    for (const candidate of candidates) {
      const prescription = fitPrescription(candidate, profile, remainingSeconds);

      if (!prescription) continue;

      main.push({ exerciseSlug: candidate.slug, prescription });
      used.add(candidate.slug);
      usedGroups.add(candidate.equivalenceGroup);

      for (const covered of candidate.primaryMuscles) {
        if (selected.has(covered)) {
          counts.set(covered, (counts.get(covered) ?? 0) + 1);
        }
      }

      remainingSeconds -= prescriptionSeconds(prescription);

      return true;
    }

    exhausted.add(muscle);

    return false;
  };

  // Primero se asegura un ejercicio por grupo; después se rellena sin inflar.
  for (const muscle of muscles) {
    tryAdd(muscle);
  }

  let progress = true;

  while (progress && main.length < FOCUSED_MAX_EXERCISES) {
    progress = false;

    for (const muscle of muscles) {
      if (exhausted.has(muscle) || (counts.get(muscle) ?? 0) >= maxPerMuscle) continue;
      if (tryAdd(muscle)) progress = true;
      if (main.length >= FOCUSED_MAX_EXERCISES) break;
    }
  }

  const covered = new Set(
    main
      .map((exercise) => catalog.find((candidate) => candidate.slug === exercise.exerciseSlug))
      .filter((exercise): exercise is CandidateExercise => Boolean(exercise))
      .flatMap((exercise) => exercise.primaryMuscles),
  );

  for (const muscle of muscles) {
    if (!covered.has(muscle)) warnings.push({ code: "muscle_not_covered", detail: muscle });
  }

  const all = [...warmup.exercises, ...main, ...cooldown.exercises];
  const estimatedMinutes = roundMinutes(
    all.reduce((total, exercise) => total + prescriptionSeconds(exercise.prescription), 0),
  );

  if (main.length > 0 && estimatedMinutes + 10 <= request.sessionMinutes) {
    warnings.push({ code: "time_capped", detail: String(estimatedMinutes) });
  }

  for (const recent of request.recentMuscles ?? []) {
    if (!muscles.includes(recent.muscle)) continue;
    if (
      warnings.some(
        (warning) => warning.code === "recently_trained" && warning.detail === recent.muscle,
      )
    ) {
      continue;
    }

    warnings.push({ code: "recently_trained", detail: recent.muscle, when: recent.when });
  }

  return {
    muscles,
    exercises: all,
    warnings,
    requestedMinutes: request.sessionMinutes,
    estimatedMinutes,
  };
}

/**
 * Cruza los músculos elegidos con el historial reciente y devuelve solo los que
 * se entrenaron hoy o ayer, en la fecha local que envía el navegador.
 */
export function recentMusclesFor(
  muscles: readonly MuscleGroup[],
  history: readonly RecentTrainingEntry[],
  now: Date,
  timezoneOffsetMinutes: number,
): RecentMuscle[] {
  const selected = new Set(muscles);
  const today = localDateKey(now, timezoneOffsetMinutes);
  const yesterday = localDateKey(new Date(now.getTime() - 86_400_000), timezoneOffsetMinutes);
  const found = new Map<MuscleGroup, "today" | "yesterday">();

  for (const entry of history) {
    if (!selected.has(entry.muscle)) continue;

    const date = localDateKey(entry.completedAt, timezoneOffsetMinutes);
    const when = date === today ? "today" : date === yesterday ? "yesterday" : null;

    if (!when) continue;
    if (when === "today" || !found.has(entry.muscle)) found.set(entry.muscle, when);
  }

  return [...found].map(([muscle, when]) => ({ muscle, when }));
}

function maxPerMuscleFor(muscleCount: number): number {
  if (muscleCount <= 1) return 4;
  if (muscleCount === 2) return 3;

  return 2;
}

function isMainExercise(exercise: CandidateExercise): boolean {
  return exercise.equivalenceGroup !== "mobility" && exercise.equivalenceGroup !== "cardio";
}

function roundMinutes(seconds: number): number {
  return Math.round(seconds / 60);
}

function localDateKey(date: Date, timezoneOffsetMinutes: number): string {
  return new Date(date.getTime() - timezoneOffsetMinutes * 60_000).toISOString().slice(0, 10);
}
