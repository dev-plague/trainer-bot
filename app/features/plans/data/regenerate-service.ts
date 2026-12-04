import {
  type GeneratedPlan,
  type PlanRequest,
  type PlanWarning,
  planRequestSchema,
} from "../domain/contract";
import { generatePlan } from "../domain/generate";
import { profileFor } from "../domain/profiles";
import {
  applyProgression,
  applySafetyAdjustments,
  decideProgression,
  diffPlans,
  type PlanDayDiff,
  type ProgressionDecision,
  type ProgressionLever,
  type ProgressionSnapshot,
  type RegenerationKind,
  type RenewalState,
  renewalState,
} from "../domain/progression";
import { type ActivePlan, getActivePlan } from "./active-plan";
import { loadCandidateExercises, loadExerciseDetails } from "./catalog";
import { getPlanFeedback } from "./plan-feedback";
import { saveGeneratedPlan } from "./plan-repository";

export type RegenerationPreview = {
  kind: RegenerationKind;
  request: PlanRequest;
  activePlan: ActivePlan;
  generated: GeneratedPlan;
  decision: ProgressionDecision;
  appliedLever: ProgressionLever;
  diff: PlanDayDiff[];
  names: Record<string, string>;
  renewal: RenewalState;
};

function asGeneratedPlan(plan: ActivePlan): GeneratedPlan {
  return {
    engineVersion: plan.engineVersion,
    goal: plan.goal,
    level: plan.level,
    mode: plan.mode,
    warnings: plan.warnings,
    days: plan.days.map((day) => ({
      dayIndex: day.dayIndex,
      category: day.category,
      isRest: false,
      exercises: day.exercises.map((exercise) => ({
        exerciseSlug: exercise.slug,
        prescription: exercise.prescription,
      })),
    })),
  };
}

function mergeWarnings(warnings: readonly PlanWarning[]): PlanWarning[] {
  const seen = new Set<string>();

  return warnings.filter((warning) => {
    const key = `${warning.code}:${warning.detail ?? ""}`;

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });
}

export async function previewRegeneration(
  userId: string,
  kind: RegenerationKind,
  input?: unknown,
): Promise<RegenerationPreview | null> {
  const activePlan = await getActivePlan(userId);

  if (!activePlan) return null;

  const request =
    kind === "renew" ? activePlan.inputs : (planRequestSchema.parse(input) as PlanRequest);
  const [catalog, feedback] = await Promise.all([
    loadCandidateExercises(),
    getPlanFeedback(userId, activePlan.id),
  ]);
  const profile = profileFor(request.goal, request.level);
  const decision = decideProgression({
    kind,
    request,
    profile,
    activeExercises: activePlan.days.flatMap((day) => day.exercises),
    feedback,
    catalog,
  });
  const excluded = new Set(decision.excludedSlugs);
  const availableCatalog = catalog.filter((exercise) => !excluded.has(exercise.slug));
  const base = generatePlan(request, availableCatalog, { variantOffset: decision.rotation });
  const progression = applyProgression(base, decision, profile, request);
  const adjusted = applySafetyAdjustments(progression.plan, decision);
  const progressionWarnings: PlanWarning[] =
    kind === "renew" && decision.majority === "easy"
      ? progression.applied
        ? [{ code: "progression_applied", detail: progression.lever }]
        : [{ code: "no_progression", detail: "maxed" }]
      : [];
  const warnings = mergeWarnings([
    ...adjusted.warnings,
    ...decision.warnings,
    ...progressionWarnings,
  ]);
  const diff = diffPlans(asGeneratedPlan(activePlan), adjusted);
  const slugs = [
    ...new Set([
      ...activePlan.days.flatMap((day) => day.exercises.map((exercise) => exercise.slug)),
      ...adjusted.days.flatMap((day) => day.exercises.map((exercise) => exercise.exerciseSlug)),
    ]),
  ];
  const details = await loadExerciseDetails(slugs);
  const names = Object.fromEntries(details.map((exercise) => [exercise.slug, exercise.name]));
  const generated: GeneratedPlan = {
    ...adjusted,
    warnings: warnings.map((warning) =>
      warning.code === "discomfort_regression" || warning.code === "discomfort_excluded"
        ? { ...warning, detail: names[warning.detail ?? ""] ?? warning.detail }
        : warning,
    ),
  };

  return {
    kind,
    request,
    activePlan,
    generated,
    decision,
    appliedLever: progression.lever,
    diff,
    names,
    renewal: renewalState(activePlan.createdAt, new Date()),
  };
}

export type RegenerateResult = {
  planId: string;
  preview: RegenerationPreview;
};

/**
 * Genera, archiva el plan activo y guarda el nuevo en la misma transacción.
 * El feedback y el catálogo se vuelven a leer aquí: la vista previa no es una
 * fuente de verdad.
 */
export async function regeneratePlanForUser(
  userId: string,
  kind: RegenerationKind,
  input?: unknown,
): Promise<RegenerateResult | null> {
  const preview = await previewRegeneration(userId, kind, input);

  if (!preview) return null;

  const snapshot: ProgressionSnapshot = {
    kind,
    basePlanId: preview.activePlan.id,
    engineVersion: preview.generated.engineVersion,
    feedback: preview.decision.feedback,
    majority: preview.decision.majority,
    lever: preview.appliedLever,
    rotation: preview.decision.rotation,
    excludedSlugs: preview.decision.excludedSlugs,
    regressedSlugs: preview.decision.regressionsBySlug,
    warnings: preview.generated.warnings,
    provisional: true,
  };
  const planId = await saveGeneratedPlan(userId, preview.request, preview.generated, {
    sourcePlanId: preview.activePlan.id,
    regenerationKind: kind,
    progressionSnapshot: snapshot,
  });

  return { planId, preview };
}
