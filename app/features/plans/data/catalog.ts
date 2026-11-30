import { inArray } from "drizzle-orm";

import { exercise } from "~/features/exercises/data/schema";
import type { MobilityPhase } from "~/features/exercises/domain/exercise-seed";
import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import { db } from "~/shared/db/client";
import type { CandidateExercise } from "../domain/generate";

/** Catálogo completo como datos: el motor no sabe que existe una base. */
export async function loadCandidateExercises(): Promise<CandidateExercise[]> {
  return db
    .select({
      slug: exercise.slug,
      place: exercise.place,
      level: exercise.level,
      equipment: exercise.equipment,
      equivalenceGroup: exercise.equivalenceGroup,
      mobilityPhase: exercise.mobilityPhase,
      primaryMuscles: exercise.primaryMuscles,
      measure: exercise.measure,
      contraindications: exercise.contraindications,
      isComplex: exercise.isComplex,
    })
    .from(exercise);
}

export type FocusedExerciseDetails = {
  slug: string;
  name: string;
  primaryMuscles: MuscleGroup[];
  mobilityPhase: MobilityPhase | null;
};

/** Nombres y músculos para la vista previa de una sesión libre. */
export async function loadExerciseDetails(
  slugs: readonly string[],
): Promise<FocusedExerciseDetails[]> {
  if (slugs.length === 0) return [];

  return db
    .select({
      slug: exercise.slug,
      name: exercise.name,
      primaryMuscles: exercise.primaryMuscles,
      mobilityPhase: exercise.mobilityPhase,
    })
    .from(exercise)
    .where(inArray(exercise.slug, [...slugs]));
}
