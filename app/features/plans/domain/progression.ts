import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type { FeedbackDifficulty } from "~/features/sessions";
import type {
  GeneratedPlan,
  PlanDay,
  PlanExercisePrescription,
  PlanRequest,
  PlanWarning,
} from "./contract";
import { samePrescription } from "./day-summary";
import {
  type CandidateExercise,
  type ExerciseContext,
  estimateDayWorkMinutes,
  isExerciseAvailable,
  prescriptionSeconds,
} from "./generate";
import type { EffectiveProfile, Range } from "./profiles";

export const PROGRESSION_LEVERS = ["sets", "rir", "variant", "reps"] as const;
export type ProgressionLever = (typeof PROGRESSION_LEVERS)[number] | "none";
export type RegenerationKind = "renew" | "adjust";

export type PlanFeedbackEntry = {
  difficulty: FeedbackDifficulty | null;
  hadDiscomfort: boolean | null;
  exerciseSlug: string | null;
};

export type FeedbackSummary = {
  answered: number;
  easy: number;
  justRight: number;
  tooHard: number;
  discomfortBySlug: Record<string, number>;
};

export type FeedbackMajority = FeedbackDifficulty | null;

export function summarizeFeedback(entries: readonly PlanFeedbackEntry[]): FeedbackSummary {
  const discomfort = new Map<string, number>();
  let easy = 0;
  let justRight = 0;
  let tooHard = 0;

  for (const entry of entries) {
    if (entry.difficulty === "easy") easy += 1;
    if (entry.difficulty === "just_right") justRight += 1;
    if (entry.difficulty === "too_hard") tooHard += 1;

    if (entry.hadDiscomfort === true && entry.exerciseSlug) {
      discomfort.set(entry.exerciseSlug, (discomfort.get(entry.exerciseSlug) ?? 0) + 1);
    }
  }

  const discomfortBySlug = Object.fromEntries(
    [...discomfort.entries()].sort(([a], [b]) => a.localeCompare(b)),
  );

  return {
    answered: easy + justRight + tooHard,
    easy,
    justRight,
    tooHard,
    discomfortBySlug,
  };
}

/**
 * Mayoría simple con desempate conservador: muy duro > justo > fácil.
 * Sin respuestas, no hay mayoría.
 */
export function feedbackMajority(summary: FeedbackSummary): FeedbackMajority {
  if (summary.answered === 0) return null;

  const maximum = Math.max(summary.easy, summary.justRight, summary.tooHard);

  if (summary.tooHard === maximum) return "too_hard";
  if (summary.justRight === maximum) return "just_right";

  return "easy";
}

/** Un ejercicio entra en la regla de molestia si se repite al menos `threshold` veces. */
export function repeatedDiscomfortSlugs(summary: FeedbackSummary, threshold = 2): string[] {
  return Object.entries(summary.discomfortBySlug)
    .filter(([, count]) => count >= threshold)
    .map(([slug]) => slug)
    .sort();
}

export type ProgressionBaseExercise = {
  slug: string;
  primaryMuscles: MuscleGroup[];
  prescription: PlanExercisePrescription["prescription"];
};

export type ProgressionDecision = {
  kind: RegenerationKind;
  majority: FeedbackMajority;
  feedback: FeedbackSummary;
  lever: ProgressionLever;
  rotation: number;
  excludedSlugs: string[];
  regressionsBySlug: Record<string, string>;
  harderBySlug: Record<string, string>;
  warnings: PlanWarning[];
};

const LEVEL_ORDER = ["beginner", "intermediate", "advanced"] as const;

function levelRank(level: CandidateExercise["level"]): number {
  return LEVEL_ORDER.indexOf(level);
}

function contextFor(request: PlanRequest): ExerciseContext {
  return {
    place: request.place,
    equipment: request.equipment,
    level: request.level,
    limitations: request.limitations,
  };
}

function currentCatalogExercise(
  slug: string,
  catalog: readonly CandidateExercise[],
): CandidateExercise | null {
  return catalog.find((exercise) => exercise.slug === slug) ?? null;
}

/** Variante más exigente y compatible del mismo grupo de equivalencia. */
export function harderVariantFor(
  slug: string,
  request: PlanRequest,
  catalog: readonly CandidateExercise[],
  excluded: ReadonlySet<string>,
): CandidateExercise | null {
  const current = currentCatalogExercise(slug, catalog);

  if (
    !current ||
    current.equivalenceGroup === "mobility" ||
    current.equivalenceGroup === "cardio"
  ) {
    return null;
  }

  const currentRank = levelRank(current.level);

  return (
    catalog
      .filter(
        (candidate) =>
          candidate.slug !== current.slug &&
          candidate.equivalenceGroup === current.equivalenceGroup &&
          levelRank(candidate.level) > currentRank &&
          levelRank(candidate.level) <= levelRank(request.level) &&
          !excluded.has(candidate.slug) &&
          isExerciseAvailable(candidate, contextFor(request)),
      )
      .sort((a, b) => levelRank(a.level) - levelRank(b.level) || a.slug.localeCompare(b.slug))[0] ??
    null
  );
}

export function highHalfRange(range: Range): Range {
  return { min: Math.ceil((range.min + range.max) / 2), max: range.max };
}

function canRaiseReps(prescription: PlanExercisePrescription["prescription"]): boolean {
  if (prescription.kind !== "strength") return false;

  return prescription.reps.min < highHalfRange(prescription.reps).min;
}

function canLowerRir(
  prescription: PlanExercisePrescription["prescription"],
  profile: EffectiveProfile,
): boolean {
  if (prescription.kind !== "strength") return false;

  return prescription.rir > Math.max(2, profile.rir.min);
}

function chooseLever(
  activeExercises: readonly ProgressionBaseExercise[],
  profile: EffectiveProfile,
  request: PlanRequest,
  catalog: readonly CandidateExercise[],
  excluded: ReadonlySet<string>,
): { lever: ProgressionLever; harderBySlug: Record<string, string> } {
  const main = activeExercises.filter(
    (exercise) =>
      exercise.prescription.kind === "strength" || exercise.prescription.kind === "isometric",
  );

  if (
    main.some(
      (exercise) =>
        (exercise.prescription.kind === "strength" || exercise.prescription.kind === "isometric") &&
        exercise.prescription.sets < profile.sets.max,
    )
  ) {
    return { lever: "sets", harderBySlug: {} };
  }

  if (main.some((exercise) => canLowerRir(exercise.prescription, profile))) {
    return { lever: "rir", harderBySlug: {} };
  }

  const harderBySlug: Record<string, string> = {};

  for (const exercise of main) {
    if (exercise.prescription.kind !== "strength") continue;

    const harder = harderVariantFor(exercise.slug, request, catalog, excluded);

    if (harder) harderBySlug[exercise.slug] = harder.slug;
  }

  if (Object.keys(harderBySlug).length > 0) {
    return { lever: "variant", harderBySlug };
  }

  if (main.some((exercise) => canRaiseReps(exercise.prescription))) {
    return { lever: "reps", harderBySlug: {} };
  }

  return { lever: "none", harderBySlug: {} };
}

function safetyAdjustments(
  slugs: readonly string[],
  request: PlanRequest,
  catalog: readonly CandidateExercise[],
): {
  excludedSlugs: string[];
  regressionsBySlug: Record<string, string>;
  warnings: PlanWarning[];
} {
  const excluded = new Set<string>();
  const regressionsBySlug: Record<string, string> = {};
  const warnings: PlanWarning[] = [];

  for (const slug of slugs) {
    const current = currentCatalogExercise(slug, catalog);
    const regression = current?.regressionSlug
      ? currentCatalogExercise(current.regressionSlug, catalog)
      : null;

    if (
      regression &&
      regression.slug !== slug &&
      !excluded.has(regression.slug) &&
      isExerciseAvailable(regression, contextFor(request))
    ) {
      regressionsBySlug[slug] = regression.slug;
      warnings.push({ code: "discomfort_regression", detail: slug });
    } else {
      excluded.add(slug);
      warnings.push({ code: "discomfort_excluded", detail: slug });
    }
  }

  return {
    excludedSlugs: [...excluded].sort(),
    regressionsBySlug,
    warnings,
  };
}

/**
 * Decide una sola palanca y las sustituciones de seguridad. Los valores son
 * provisionales y están documentados en `motor-de-planes.md`; el llamador
 * inyecta el feedback y el catálogo, así que la función es determinista.
 */
export function decideProgression(input: {
  kind: RegenerationKind;
  request: PlanRequest;
  profile: EffectiveProfile;
  activeExercises: readonly ProgressionBaseExercise[];
  feedback: readonly PlanFeedbackEntry[];
  catalog: readonly CandidateExercise[];
}): ProgressionDecision {
  const { kind, request, profile, activeExercises, feedback, catalog } = input;
  const summary = summarizeFeedback(feedback);
  const majority = feedbackMajority(summary);
  const repeated = repeatedDiscomfortSlugs(summary);
  const safety = safetyAdjustments(repeated, request, catalog);
  const excluded = new Set(safety.excludedSlugs);

  if (kind === "adjust") {
    return {
      kind,
      majority,
      feedback: summary,
      lever: "none",
      rotation: 0,
      ...safety,
      harderBySlug: {},
    };
  }

  if (repeated.length > 0) {
    return {
      kind,
      majority,
      feedback: summary,
      lever: "none",
      rotation: 1,
      ...safety,
      harderBySlug: {},
    };
  }

  if (majority === "too_hard") {
    return {
      kind,
      majority,
      feedback: summary,
      lever: "none",
      rotation: 0,
      ...safety,
      harderBySlug: {},
      warnings: [{ code: "no_progression", detail: "too_hard" }],
    };
  }

  if (majority === "just_right") {
    return {
      kind,
      majority,
      feedback: summary,
      lever: "none",
      rotation: 1,
      ...safety,
      harderBySlug: {},
    };
  }

  if (majority === "easy") {
    const choice = chooseLever(activeExercises, profile, request, catalog, excluded);

    return {
      kind,
      majority,
      feedback: summary,
      lever: choice.lever,
      rotation: 0,
      ...safety,
      harderBySlug: choice.harderBySlug,
    };
  }

  return {
    kind,
    majority,
    feedback: summary,
    lever: "none",
    rotation: 1,
    ...safety,
    harderBySlug: {},
  };
}

function applySets(
  plan: GeneratedPlan,
  profile: EffectiveProfile,
  request: PlanRequest,
): { plan: GeneratedPlan; applied: boolean } {
  let applied = false;
  const budgetSeconds = request.sessionMinutes * 60;

  const days = plan.days.map((day) => {
    let usedSeconds = day.exercises.reduce(
      (total, exercise) => total + prescriptionSeconds(exercise.prescription),
      0,
    );

    return {
      ...day,
      exercises: day.exercises.map((exercise) => {
        const prescription = exercise.prescription;

        if (
          (prescription.kind !== "strength" && prescription.kind !== "isometric") ||
          prescription.sets >= profile.sets.max
        ) {
          return exercise;
        }

        const oneSetSeconds = prescriptionSeconds({ ...prescription, sets: 1 });

        if (usedSeconds + oneSetSeconds > budgetSeconds) return exercise;

        applied = true;
        usedSeconds += oneSetSeconds;

        return {
          ...exercise,
          prescription: { ...prescription, sets: prescription.sets + 1 },
        };
      }),
    };
  });

  return { plan: { ...plan, days }, applied };
}

function applyRir(
  plan: GeneratedPlan,
  profile: EffectiveProfile,
): { plan: GeneratedPlan; applied: boolean } {
  let applied = false;
  const floor = Math.max(2, profile.rir.min);

  const days = plan.days.map((day) => ({
    ...day,
    exercises: day.exercises.map((exercise) => {
      const prescription = exercise.prescription;

      if (prescription.kind !== "strength" || prescription.rir <= floor) return exercise;

      applied = true;

      return {
        ...exercise,
        prescription: { ...prescription, rir: prescription.rir - 1 },
      };
    }),
  }));

  return { plan: { ...plan, days }, applied };
}

function applyReps(plan: GeneratedPlan): { plan: GeneratedPlan; applied: boolean } {
  let applied = false;

  const days = plan.days.map((day) => ({
    ...day,
    exercises: day.exercises.map((exercise) => {
      const prescription = exercise.prescription;

      if (prescription.kind !== "strength") return exercise;

      const high = highHalfRange(prescription.reps);

      if (prescription.reps.min >= high.min) return exercise;

      applied = true;

      return {
        ...exercise,
        prescription: { ...prescription, reps: high },
      };
    }),
  }));

  return { plan: { ...plan, days }, applied };
}

function applyVariants(
  plan: GeneratedPlan,
  harderBySlug: Readonly<Record<string, string>>,
): { plan: GeneratedPlan; applied: boolean } {
  let applied = false;

  const days = plan.days.map((day) => {
    const used = new Set(day.exercises.map((exercise) => exercise.exerciseSlug));

    return {
      ...day,
      exercises: day.exercises.map((exercise) => {
        const replacement = harderBySlug[exercise.exerciseSlug];

        if (!replacement || used.has(replacement)) return exercise;

        used.add(replacement);
        applied = true;

        return { ...exercise, exerciseSlug: replacement };
      }),
    };
  });

  return { plan: { ...plan, days }, applied };
}

export type ProgressionApplication = {
  plan: GeneratedPlan;
  lever: ProgressionLever;
  applied: boolean;
};

/**
 * Aplica una sola palanca, en el orden acordado. Si la elegida no cambia nada
 * (topes, tiempo o variante ya usada), prueba la siguiente. Nunca aplica dos.
 */
export function applyProgression(
  plan: GeneratedPlan,
  decision: ProgressionDecision,
  profile: EffectiveProfile,
  request: PlanRequest,
): ProgressionApplication {
  const order = decision.lever === "none" ? [] : PROGRESSION_LEVERS;

  for (const lever of order) {
    let result: { plan: GeneratedPlan; applied: boolean };

    if (lever === "sets") result = applySets(plan, profile, request);
    else if (lever === "rir") result = applyRir(plan, profile);
    else if (lever === "variant") result = applyVariants(plan, decision.harderBySlug);
    else result = applyReps(plan);

    if (result.applied) {
      return { plan: result.plan, lever, applied: true };
    }
  }

  return { plan, lever: "none", applied: false };
}

/**
 * Sustituye por la regresión los ejercicios con molestia repetida. Si la
 * regresión ya está en el día, retira el ejercicio para no duplicarlo.
 */
export function applySafetyAdjustments(
  plan: GeneratedPlan,
  decision: ProgressionDecision,
): GeneratedPlan {
  const excluded = new Set(decision.excludedSlugs);

  const days = plan.days.map((day) => {
    const used = new Set(day.exercises.map((exercise) => exercise.exerciseSlug));
    const exercises: PlanExercisePrescription[] = [];

    for (const exercise of day.exercises) {
      if (excluded.has(exercise.exerciseSlug)) continue;

      const regression = decision.regressionsBySlug[exercise.exerciseSlug];

      if (!regression) {
        exercises.push(exercise);
        continue;
      }

      if (used.has(regression)) continue;

      used.add(regression);
      exercises.push({ ...exercise, exerciseSlug: regression });
    }

    return { ...day, exercises };
  });

  return { ...plan, days };
}

export type PlanExerciseChange = {
  type: "added" | "removed" | "changed";
  slug: string;
  previous?: PlanExercisePrescription["prescription"];
  next?: PlanExercisePrescription["prescription"];
};

export type PlanDayDiff = {
  dayIndex: number;
  category: PlanDay["category"];
  changes: PlanExerciseChange[];
};

/** Cambios por día entre el plan anterior y el candidato, sin tocar la base. */
export function diffPlans(previous: GeneratedPlan, next: GeneratedPlan): PlanDayDiff[] {
  const previousByDay = new Map(previous.days.map((day) => [day.dayIndex, day]));
  const nextByDay = new Map(next.days.map((day) => [day.dayIndex, day]));
  const indexes = [...new Set([...previousByDay.keys(), ...nextByDay.keys()])].sort(
    (a, b) => a - b,
  );

  return indexes.map((dayIndex) => {
    const before = previousByDay.get(dayIndex);
    const after = nextByDay.get(dayIndex);
    const beforeBySlug = new Map(
      (before?.exercises ?? []).map((exercise) => [exercise.exerciseSlug, exercise.prescription]),
    );
    const afterBySlug = new Map(
      (after?.exercises ?? []).map((exercise) => [exercise.exerciseSlug, exercise.prescription]),
    );
    const slugs = [...new Set([...beforeBySlug.keys(), ...afterBySlug.keys()])].sort();
    const changes: PlanExerciseChange[] = [];

    for (const slug of slugs) {
      const previousPrescription = beforeBySlug.get(slug);
      const nextPrescription = afterBySlug.get(slug);

      if (previousPrescription && !nextPrescription) {
        changes.push({ type: "removed", slug, previous: previousPrescription });
      } else if (!previousPrescription && nextPrescription) {
        changes.push({ type: "added", slug, next: nextPrescription });
      } else if (
        previousPrescription &&
        nextPrescription &&
        !samePrescription(previousPrescription, nextPrescription)
      ) {
        changes.push({
          type: "changed",
          slug,
          previous: previousPrescription,
          next: nextPrescription,
        });
      }
    }

    return {
      dayIndex,
      category: after?.category ?? before?.category ?? "full_body",
      changes,
    };
  });
}

export const RENEWAL_MIN_DAYS = 14;
export const RENEWAL_SUGGESTED_DAYS = 28;

export type ProgressionSnapshot = {
  kind: RegenerationKind;
  basePlanId: string;
  engineVersion: string;
  feedback: FeedbackSummary;
  majority: FeedbackMajority;
  lever: ProgressionLever;
  rotation: number;
  excludedSlugs: string[];
  regressedSlugs: Record<string, string>;
  warnings: PlanWarning[];
  provisional: true;
};

export type RenewalState = {
  days: number;
  available: boolean;
  suggested: boolean;
};

export function renewalState(createdAt: Date, now: Date): RenewalState {
  const days = Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / 86_400_000));

  return {
    days,
    available: days >= RENEWAL_MIN_DAYS,
    suggested: days >= RENEWAL_SUGGESTED_DAYS,
  };
}

/** Minutos del día después de aplicar la palanca; sirve para pruebas. */
export function dayMinutes(day: PlanDay): number {
  return estimateDayWorkMinutes(day);
}
