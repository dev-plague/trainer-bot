import { describe, expect, it } from "vitest";

import { EXERCISES } from "~/features/exercises/data/seed-data";
import { EXERCISE_LEVELS, validateSeed } from "~/features/exercises/domain/exercise-seed";
import {
  bodyRegionOfMuscle,
  MUSCLE_GROUPS,
  type MuscleGroup,
} from "~/features/exercises/domain/muscles";
import type { FocusedSessionRequest, GeneratedFocusedSession } from "./focused-session";
import { generateFocusedSession, recentMusclesFor } from "./focused-session";
import type { CandidateExercise } from "./generate";
import { profileFor } from "./profiles";

const { exercises: seeds } = validateSeed(EXERCISES);
const bySlug = new Map(seeds.map((exercise) => [exercise.slug, exercise]));
const catalog: CandidateExercise[] = seeds.map((exercise) => ({
  slug: exercise.slug,
  place: exercise.place,
  level: exercise.level,
  equipment: exercise.equipment,
  equivalenceGroup: exercise.equivalenceGroup,
  mobilityPhase: exercise.mobilityPhase ?? null,
  primaryMuscles: exercise.primaryMuscles,
  measure: exercise.measure,
  contraindications: exercise.contraindications,
  isComplex: exercise.isComplex,
}));

function build(
  muscles: MuscleGroup[],
  level: (typeof EXERCISE_LEVELS)[number],
  sessionMinutes = 60,
  overrides: Partial<FocusedSessionRequest> = {},
) {
  return generateFocusedSession(
    {
      muscles,
      sessionMinutes,
      goal: "strength",
      level,
      place: "home",
      equipment: [],
      limitations: "",
      recentMuscles: [],
      ...overrides,
    },
    catalog,
  );
}

function mainExercises(result: GeneratedFocusedSession) {
  return result.exercises.filter((exercise) => {
    const seed = bySlug.get(exercise.exerciseSlug);

    return seed && seed.equivalenceGroup !== "mobility" && seed.equivalenceGroup !== "cardio";
  });
}

function mobilityExercises(result: GeneratedFocusedSession, phase?: "warmup" | "cooldown") {
  return result.exercises.filter((exercise) => {
    const seed = bySlug.get(exercise.exerciseSlug);

    return seed?.mobilityPhase === phase;
  });
}

function countCovering(result: GeneratedFocusedSession, muscle: MuscleGroup) {
  return mainExercises(result).filter((exercise) =>
    bySlug.get(exercise.exerciseSlug)?.primaryMuscles.includes(muscle),
  ).length;
}

describe("generateFocusedSession", () => {
  it("genera una sesión válida para cada grupo y nivel con equipo ninguno", () => {
    for (const muscle of MUSCLE_GROUPS) {
      for (const level of EXERCISE_LEVELS) {
        const result = build([muscle], level);
        const main = mainExercises(result);
        const profile = profileFor("strength", level);

        expect(main.length, `${muscle}:${level}`).toBeGreaterThan(0);
        expect(main.length, `${muscle}:${level}`).toBeLessThanOrEqual(4);
        expect(result.exercises.length).toBeLessThanOrEqual(8);
        expect(
          main.some((exercise) =>
            bySlug.get(exercise.exerciseSlug)?.primaryMuscles.includes(muscle),
          ),
          `${muscle}:${level}`,
        ).toBe(true);

        for (const exercise of main) {
          const prescription = exercise.prescription;

          if (prescription.kind === "strength") {
            expect(prescription.sets).toBeGreaterThanOrEqual(profile.sets.min);
            expect(prescription.sets).toBeLessThanOrEqual(profile.sets.max);
            expect(prescription.reps).toEqual(profile.reps);
            expect(prescription.rir).toBeGreaterThanOrEqual(profile.rir.min);
            expect(prescription.rir).toBeLessThanOrEqual(profile.rir.max);
            expect(prescription.restSeconds).toBe(profile.restSeconds.max);
          } else if (prescription.kind === "isometric") {
            expect(prescription.sets).toBeGreaterThanOrEqual(profile.sets.min);
            expect(prescription.sets).toBeLessThanOrEqual(profile.sets.max);
            expect(prescription.seconds).toEqual(profile.isometricSeconds);
            expect(prescription.restSeconds).toBeLessThanOrEqual(45);
          } else {
            throw new Error(`${muscle}:${level} incluyó una prescripción que no es de fuerza`);
          }
        }

        expect(
          result.exercises.some(
            (exercise) => bySlug.get(exercise.exerciseSlug)?.mobilityPhase === "warmup",
          ),
        ).toBe(true);
        expect(
          result.exercises.some(
            (exercise) => bySlug.get(exercise.exerciseSlug)?.mobilityPhase === "cooldown",
          ),
        ).toBe(true);
      }
    }
  });

  it("respeta los topes por grupo y por sesión", () => {
    const one = build(["glutes"], "intermediate", 90);
    expect(mainExercises(one).length).toBeLessThanOrEqual(4);

    const two = build(["glutes", "chest"], "intermediate", 90);
    expect(mainExercises(two).length).toBeLessThanOrEqual(6);
    expect(countCovering(two, "glutes")).toBeLessThanOrEqual(3);
    expect(countCovering(two, "chest")).toBeLessThanOrEqual(3);

    const three = build(["glutes", "chest", "core"], "intermediate", 90);
    expect(mainExercises(three).length).toBeLessThanOrEqual(6);
    expect(countCovering(three, "glutes")).toBeLessThanOrEqual(2);
    expect(countCovering(three, "chest")).toBeLessThanOrEqual(2);
    expect(countCovering(three, "core")).toBeLessThanOrEqual(2);
  });

  it("acorta la sesión y avisa en vez de inflar volumen", () => {
    const result = build(["glutes"], "intermediate", 90);

    expect(result.estimatedMinutes).toBeLessThan(90);
    expect(result.warnings).toContainEqual({
      code: "time_capped",
      detail: String(result.estimatedMinutes),
    });
    expect(mainExercises(result).length).toBeLessThanOrEqual(4);
  });

  it("respeta lesiones y excluye complejos para principiantes", () => {
    const result = build(["quads", "glutes", "core"], "beginner", 60, {
      limitations: "dolor de rodilla",
    });
    const main = mainExercises(result);

    for (const exercise of main) {
      const seed = bySlug.get(exercise.exerciseSlug);

      expect(seed?.isComplex).toBe(false);
      expect(seed?.contraindications.join(" ").toLowerCase()).not.toContain("rodilla");
    }

    if (main.length === 0) {
      expect(result.warnings.some((warning) => warning.code === "muscle_not_covered")).toBe(true);
    }
  });

  it("elige calentamiento y enfriamiento del tren de los músculos elegidos", () => {
    const glutes = build(["glutes"], "intermediate");
    const chest = build(["chest"], "intermediate");
    const mixed = build(["glutes", "chest"], "intermediate");

    for (const exercise of mobilityExercises(glutes)) {
      const seed = bySlug.get(exercise.exerciseSlug);

      expect(seed?.primaryMuscles.some((muscle) => bodyRegionOfMuscle(muscle) === "lower")).toBe(
        true,
      );
    }

    for (const exercise of mobilityExercises(chest)) {
      const seed = bySlug.get(exercise.exerciseSlug);

      expect(seed?.primaryMuscles.some((muscle) => bodyRegionOfMuscle(muscle) === "upper")).toBe(
        true,
      );
    }

    const mixedRegions = new Set(
      mobilityExercises(mixed, "warmup").flatMap((exercise) =>
        (bySlug.get(exercise.exerciseSlug)?.primaryMuscles ?? [])
          .map((muscle) => bodyRegionOfMuscle(muscle))
          .filter((region) => region !== null),
      ),
    );

    expect(mixedRegions.has("lower")).toBe(true);
    expect(mixedRegions.has("upper")).toBe(true);
  });

  it("avisa solo de los grupos entrenados hoy o ayer", () => {
    const withRecent = build(["glutes"], "intermediate", 60, {
      recentMuscles: [{ muscle: "glutes", when: "yesterday" }],
    });

    expect(withRecent.warnings).toContainEqual({
      code: "recently_trained",
      detail: "glutes",
      when: "yesterday",
    });

    const withOtherMuscle = build(["glutes"], "intermediate", 60, {
      recentMuscles: [{ muscle: "chest", when: "today" }],
    });

    expect(withOtherMuscle.warnings.some((warning) => warning.code === "recently_trained")).toBe(
      false,
    );
  });
});

describe("recentMusclesFor", () => {
  it("clasifica hoy y ayer con la fecha local y descarta lo anterior", () => {
    const now = new Date("2026-11-30T15:00:00Z");
    const history = [
      { muscle: "glutes" as const, completedAt: new Date("2026-11-30T02:00:00Z") },
      { muscle: "chest" as const, completedAt: new Date("2026-11-30T14:00:00Z") },
      { muscle: "quads" as const, completedAt: new Date("2026-11-28T15:00:00Z") },
      { muscle: "glutes" as const, completedAt: new Date("2026-11-30T14:30:00Z") },
    ];

    const result = recentMusclesFor(["glutes", "chest", "quads"], history, now, 300);

    expect(result).toEqual(
      expect.arrayContaining([
        { muscle: "glutes", when: "today" },
        { muscle: "chest", when: "today" },
      ]),
    );
    expect(result.some((entry) => entry.muscle === "quads")).toBe(false);
  });
});
