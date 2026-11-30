import { describe, expect, it } from "vitest";

import { EXERCISES } from "../data/seed-data";
import {
  EQUIVALENCE_GROUPS,
  EXERCISE_LEVELS,
  MOBILITY_PHASES,
  validateSeed,
} from "./exercise-seed";
import { MUSCLE_GROUPS } from "./muscles";

const { exercises, byGroup } = validateSeed(EXERCISES);

describe("invariante del catálogo", () => {
  it("cada patrón tiene un ejercicio sin equipo para principiantes", () => {
    const missing = EQUIVALENCE_GROUPS.filter(
      (group) =>
        !exercises.some(
          (exercise) =>
            exercise.equivalenceGroup === group &&
            exercise.equipment.length === 0 &&
            exercise.level === "beginner",
        ),
    );

    expect(missing).toEqual([]);
  });

  it("cada grupo tiene al menos dos ejercicios intercambiables", () => {
    const thin = EQUIVALENCE_GROUPS.filter((group) => (byGroup.get(group)?.length ?? 0) < 2);

    expect(thin).toEqual([]);
  });

  it("cada grupo muscular tiene un ejercicio sin equipo para cada nivel", () => {
    // La sesión libre solo usa fuerza e isométricos: la movilidad y el cardio
    // no cuentan como cobertura del grupo.
    const missing: string[] = [];

    for (const muscle of MUSCLE_GROUPS) {
      for (const level of EXERCISE_LEVELS) {
        const covered = exercises.some(
          (exercise) =>
            exercise.equipment.length === 0 &&
            exercise.level === level &&
            exercise.equivalenceGroup !== "mobility" &&
            exercise.equivalenceGroup !== "cardio" &&
            exercise.primaryMuscles.includes(muscle),
        );

        if (!covered) missing.push(`${muscle}:${level}`);
      }
    }

    expect(missing).toEqual([]);
  });

  it("la movilidad tiene calentamiento y enfriamiento sin equipo", () => {
    for (const phase of MOBILITY_PHASES) {
      const entries = exercises.filter(
        (exercise) => exercise.equivalenceGroup === "mobility" && exercise.mobilityPhase === phase,
      );

      expect(entries.length).toBeGreaterThanOrEqual(2);

      for (const entry of entries) {
        expect(entry.equipment).toEqual([]);
        expect(entry.source.length).toBeGreaterThan(0);
      }
    }
  });
});
