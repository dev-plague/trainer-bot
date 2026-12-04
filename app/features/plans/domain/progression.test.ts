import { describe, expect, it } from "vitest";
import type { GeneratedPlan, PlanExercisePrescription, PlanRequest } from "./contract";
import type { CandidateExercise } from "./generate";
import { profileFor } from "./profiles";
import {
  applyProgression,
  applySafetyAdjustments,
  decideProgression,
  diffPlans,
  feedbackMajority,
  harderVariantFor,
  highHalfRange,
  type PlanFeedbackEntry,
  type ProgressionBaseExercise,
  type ProgressionDecision,
  renewalState,
  repeatedDiscomfortSlugs,
  summarizeFeedback,
} from "./progression";

function exercise(
  slug: string,
  level: CandidateExercise["level"] = "beginner",
  overrides: Partial<CandidateExercise> = {},
): CandidateExercise {
  return {
    slug,
    place: "home",
    level,
    equipment: [],
    equivalenceGroup: "push",
    mobilityPhase: null,
    primaryMuscles: ["chest"],
    measure: "reps",
    contraindications: [],
    isComplex: false,
    regressionSlug: null,
    ...overrides,
  };
}

const request: PlanRequest = {
  goal: "strength",
  level: "intermediate",
  daysPerWeek: 3,
  sessionMinutes: 120,
  place: "home",
  equipment: [],
  limitations: "",
  mode: "flexible",
};

const profile = profileFor(request.goal, request.level);

type StrengthPrescription = Extract<PlanExercisePrescription["prescription"], { kind: "strength" }>;

function strengthPrescription(overrides: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    kind: "strength",
    sets: profile.sets.max,
    reps: profile.reps,
    rir: profile.rir.max,
    restSeconds: profile.restSeconds.max,
    ...overrides,
  };
}

function baseExercise(
  slug = "flexion",
  overrides: Partial<ProgressionBaseExercise> = {},
): ProgressionBaseExercise {
  return {
    slug,
    primaryMuscles: ["chest"],
    prescription: strengthPrescription(),
    ...overrides,
  };
}

function generatedPlan(
  slug = "flexion",
  prescription: ProgressionBaseExercise["prescription"] = baseExercise(slug).prescription,
): GeneratedPlan {
  return {
    engineVersion: "5",
    goal: request.goal,
    level: request.level,
    mode: request.mode,
    warnings: [],
    days: [
      {
        dayIndex: 0,
        category: "full_body",
        isRest: false,
        exercises: [{ exerciseSlug: slug, prescription }],
      },
    ],
  };
}

function decision(overrides: Partial<ProgressionDecision> = {}): ProgressionDecision {
  return {
    kind: "renew",
    majority: "easy",
    feedback: summarizeFeedback([]),
    lever: "sets",
    rotation: 0,
    excludedSlugs: [],
    regressionsBySlug: {},
    harderBySlug: {},
    warnings: [],
    ...overrides,
  };
}

describe("summarizeFeedback", () => {
  it("cuenta durezas y molestias por ejercicio", () => {
    const entries: PlanFeedbackEntry[] = [
      { difficulty: "easy", hadDiscomfort: true, exerciseSlug: "flexion" },
      { difficulty: "just_right", hadDiscomfort: true, exerciseSlug: "flexion" },
      { difficulty: "too_hard", hadDiscomfort: false, exerciseSlug: null },
      { difficulty: null, hadDiscomfort: null, exerciseSlug: null },
    ];

    expect(summarizeFeedback(entries)).toEqual({
      answered: 3,
      easy: 1,
      justRight: 1,
      tooHard: 1,
      discomfortBySlug: { flexion: 2 },
    });
  });
});

describe("feedbackMajority", () => {
  it("desempata por lo más conservador", () => {
    expect(
      feedbackMajority({ answered: 6, easy: 2, justRight: 2, tooHard: 2, discomfortBySlug: {} }),
    ).toBe("too_hard");
    expect(
      feedbackMajority({ answered: 5, easy: 2, justRight: 2, tooHard: 1, discomfortBySlug: {} }),
    ).toBe("just_right");
    expect(
      feedbackMajority({ answered: 4, easy: 2, justRight: 1, tooHard: 1, discomfortBySlug: {} }),
    ).toBe("easy");
  });

  it("sin respuestas no hay mayoría", () => {
    expect(feedbackMajority(summarizeFeedback([]))).toBeNull();
  });
});

describe("repeatedDiscomfortSlugs", () => {
  it("solo repite desde el umbral", () => {
    expect(
      repeatedDiscomfortSlugs({
        answered: 0,
        easy: 0,
        justRight: 0,
        tooHard: 0,
        discomfortBySlug: { a: 1, b: 2, c: 3 },
      }),
    ).toEqual(["b", "c"]);
  });
});

describe("harderVariantFor", () => {
  it("elige una variante de nivel superior sin pasar el nivel de la persona", () => {
    const catalog = [exercise("basica", "beginner"), exercise("media", "intermediate")];

    expect(harderVariantFor("basica", request, catalog, new Set())?.slug).toBe("media");
  });

  it("no propone complejos a principiantes", () => {
    const beginnerRequest = { ...request, level: "beginner" as const };
    const catalog = [
      exercise("basica", "beginner"),
      exercise("compleja", "intermediate", { isComplex: true }),
    ];

    expect(harderVariantFor("basica", beginnerRequest, catalog, new Set())).toBeNull();
  });
});

describe("decideProgression", () => {
  it("una mayoría de muy duro no progresa", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [baseExercise()],
      feedback: [
        { difficulty: "too_hard", hadDiscomfort: null, exerciseSlug: null },
        { difficulty: "too_hard", hadDiscomfort: null, exerciseSlug: null },
        { difficulty: "easy", hadDiscomfort: null, exerciseSlug: null },
      ],
      catalog: [exercise("flexion")],
    });

    expect(result.lever).toBe("none");
    expect(result.rotation).toBe(0);
    expect(result.warnings).toContainEqual({ code: "no_progression", detail: "too_hard" });
  });

  it("una mayoría fácil elige +1 serie", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [{ ...baseExercise(), prescription: strengthPrescription({ sets: 2 }) }],
      feedback: [{ difficulty: "easy", hadDiscomfort: null, exerciseSlug: null }],
      catalog: [exercise("flexion")],
    });

    expect(result.lever).toBe("sets");
  });

  it("si las series están al tope, baja RIR", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [baseExercise()],
      feedback: [{ difficulty: "easy", hadDiscomfort: null, exerciseSlug: null }],
      catalog: [exercise("flexion", "intermediate")],
    });

    expect(result.lever).toBe("rir");
  });

  it("si series y RIR están al tope, propone variante", () => {
    const current = baseExercise();
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [
        {
          ...current,
          prescription: strengthPrescription({ rir: profile.rir.min }),
        },
      ],
      feedback: [{ difficulty: "easy", hadDiscomfort: null, exerciseSlug: null }],
      catalog: [exercise("flexion", "beginner"), exercise("flexion-avanzada", "intermediate")],
    });

    expect(result.lever).toBe("variant");
    expect(result.harderBySlug).toEqual({ flexion: "flexion-avanzada" });
  });

  it("si no hay variante, sube a la parte alta de las repeticiones", () => {
    const current = baseExercise("flexion", {});
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [
        {
          ...current,
          prescription: strengthPrescription({
            rir: profile.rir.min,
            reps: { min: 8, max: 12 },
          }),
        },
      ],
      feedback: [{ difficulty: "easy", hadDiscomfort: null, exerciseSlug: null }],
      catalog: [exercise("flexion", "intermediate")],
    });

    expect(result.lever).toBe("reps");
  });

  it("justo rota A/B sin subir volumen", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [baseExercise()],
      feedback: [{ difficulty: "just_right", hadDiscomfort: null, exerciseSlug: null }],
      catalog: [exercise("flexion")],
    });

    expect(result.lever).toBe("none");
    expect(result.rotation).toBe(1);
  });

  it("sin feedback rota A/B", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [baseExercise()],
      feedback: [],
      catalog: [exercise("flexion")],
    });

    expect(result.lever).toBe("none");
    expect(result.rotation).toBe(1);
  });

  it("ajustar no aplica palanca aunque haya feedback fácil", () => {
    const result = decideProgression({
      kind: "adjust",
      request,
      profile,
      activeExercises: [{ ...baseExercise(), prescription: strengthPrescription({ sets: 2 }) }],
      feedback: [{ difficulty: "easy", hadDiscomfort: null, exerciseSlug: null }],
      catalog: [exercise("flexion")],
    });

    expect(result.lever).toBe("none");
    expect(result.rotation).toBe(0);
  });

  it("molestia repetida propone regresión y no progresa", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [baseExercise("flexion")],
      feedback: [
        { difficulty: "easy", hadDiscomfort: true, exerciseSlug: "flexion" },
        { difficulty: "easy", hadDiscomfort: true, exerciseSlug: "flexion" },
      ],
      catalog: [
        exercise("flexion", "beginner", { regressionSlug: "flexion-rodillas" }),
        exercise("flexion-rodillas", "beginner"),
      ],
    });

    expect(result.lever).toBe("none");
    expect(result.regressionsBySlug).toEqual({ flexion: "flexion-rodillas" });
    expect(result.warnings).toContainEqual({
      code: "discomfort_regression",
      detail: "flexion",
    });
  });

  it("molestia repetida sin regresión excluye el ejercicio", () => {
    const result = decideProgression({
      kind: "renew",
      request,
      profile,
      activeExercises: [baseExercise("flexion")],
      feedback: [
        { difficulty: "easy", hadDiscomfort: true, exerciseSlug: "flexion" },
        { difficulty: "easy", hadDiscomfort: true, exerciseSlug: "flexion" },
      ],
      catalog: [exercise("flexion")],
    });

    expect(result.excludedSlugs).toEqual(["flexion"]);
    expect(result.regressionsBySlug).toEqual({});
  });
});

describe("applyProgression", () => {
  it("suma una serie sin pasar el tope del perfil", () => {
    const plan = generatedPlan("flexion", {
      kind: "strength",
      sets: 2,
      reps: { min: 8, max: 12 },
      rir: 2,
      restSeconds: 90,
    });
    const result = applyProgression(plan, decision({ lever: "sets" }), profile, request);

    expect(result.applied).toBe(true);
    expect(result.lever).toBe("sets");

    if (result.plan.days[0]?.exercises[0]?.prescription.kind !== "strength") return;

    expect(result.plan.days[0].exercises[0].prescription.sets).toBe(3);
  });

  it("baja RIR sin bajar del mínimo", () => {
    const plan = generatedPlan("flexion", {
      kind: "strength",
      sets: 3,
      reps: { min: 8, max: 12 },
      rir: 3,
      restSeconds: 90,
    });
    const result = applyProgression(plan, decision({ lever: "rir" }), profile, request);

    if (result.plan.days[0]?.exercises[0]?.prescription.kind !== "strength") return;

    expect(result.plan.days[0].exercises[0].prescription.rir).toBe(2);
  });

  it("sube a la parte alta del rango de repeticiones", () => {
    const plan = generatedPlan("flexion", {
      kind: "strength",
      sets: 3,
      reps: { min: 8, max: 12 },
      rir: 2,
      restSeconds: 90,
    });
    const result = applyProgression(plan, decision({ lever: "reps" }), profile, request);

    if (result.plan.days[0]?.exercises[0]?.prescription.kind !== "strength") return;

    expect(result.plan.days[0].exercises[0].prescription.reps).toEqual({ min: 10, max: 12 });
  });

  it("cambia a la variante más exigente", () => {
    const plan = generatedPlan("flexion", {
      kind: "strength",
      sets: 3,
      reps: { min: 8, max: 12 },
      rir: 2,
      restSeconds: 90,
    });
    const result = applyProgression(
      plan,
      decision({ lever: "variant", harderBySlug: { flexion: "flexion-avanzada" } }),
      profile,
      request,
    );

    expect(result.plan.days[0]?.exercises[0]?.exerciseSlug).toBe("flexion-avanzada");
  });

  it("si la palanca elegida no cambia nada, prueba la siguiente", () => {
    const plan = generatedPlan("flexion", {
      kind: "strength",
      sets: 3,
      reps: { min: 8, max: 12 },
      rir: 3,
      restSeconds: 90,
    });
    const result = applyProgression(plan, decision({ lever: "sets" }), profile, request);

    expect(result.lever).toBe("rir");
  });

  it("no aplica nada si la decisión es none", () => {
    const plan = generatedPlan();
    const result = applyProgression(plan, decision({ lever: "none" }), profile, request);

    expect(result.plan).toEqual(plan);
    expect(result.lever).toBe("none");
  });
});

describe("applySafetyAdjustments", () => {
  it("sustituye por la regresión", () => {
    const result = applySafetyAdjustments(
      generatedPlan("flexion"),
      decision({ regressionsBySlug: { flexion: "flexion-rodillas" } }),
    );

    expect(result.days[0]?.exercises[0]?.exerciseSlug).toBe("flexion-rodillas");
  });

  it("retira el ejercicio si la regresión ya está en el día", () => {
    const plan = generatedPlan("flexion");
    plan.days[0]?.exercises.push({
      exerciseSlug: "flexion-rodillas",
      prescription: baseExercise("flexion-rodillas").prescription,
    });

    const result = applySafetyAdjustments(
      plan,
      decision({ regressionsBySlug: { flexion: "flexion-rodillas" } }),
    );

    expect(result.days[0]?.exercises.map((exercise) => exercise.exerciseSlug)).toEqual([
      "flexion-rodillas",
    ]);
  });
});

describe("diffPlans", () => {
  it("detecta entradas, salidas y cambios de prescripción", () => {
    const previous = generatedPlan();
    const next = generatedPlan("flexion-avanzada");
    next.days[0]?.exercises.push({
      exerciseSlug: "plancha",
      prescription: { kind: "isometric", sets: 2, seconds: { min: 20, max: 40 }, restSeconds: 45 },
    });

    const diff = diffPlans(previous, next);
    const changes = diff[0]?.changes ?? [];

    expect(changes.some((change) => change.type === "removed" && change.slug === "flexion")).toBe(
      true,
    );
    expect(
      changes.some((change) => change.type === "added" && change.slug === "flexion-avanzada"),
    ).toBe(true);
    expect(changes.some((change) => change.type === "added" && change.slug === "plancha")).toBe(
      true,
    );
  });

  it("no marca como cambio una prescripción idéntica", () => {
    const previous = generatedPlan();
    const next = generatedPlan();

    expect(diffPlans(previous, next)[0]?.changes).toEqual([]);
  });

  it("marca un cambio de prescripción del mismo ejercicio", () => {
    const previous = generatedPlan();
    const next = generatedPlan("flexion", {
      kind: "strength",
      sets: 3,
      reps: { min: 12, max: 15 },
      rir: 2,
      restSeconds: 90,
    });

    expect(diffPlans(previous, next)[0]?.changes[0]).toMatchObject({
      type: "changed",
      slug: "flexion",
    });
  });
});

describe("renewalState", () => {
  const created = new Date("2026-01-01T00:00:00Z");

  it("se abre a los 14 días y sugiere a los 28", () => {
    expect(renewalState(created, new Date("2026-01-15T00:00:00Z"))).toMatchObject({
      available: true,
      suggested: false,
    });
    expect(renewalState(created, new Date("2026-01-29T00:00:00Z"))).toMatchObject({
      available: true,
      suggested: true,
    });
  });

  it("no se abre antes de los 14 días", () => {
    expect(renewalState(created, new Date("2026-01-14T23:59:59Z"))).toMatchObject({
      available: false,
      suggested: false,
    });
  });
});

describe("highHalfRange", () => {
  it("sube el mínimo a la mitad del rango", () => {
    expect(highHalfRange({ min: 8, max: 12 })).toEqual({ min: 10, max: 12 });
    expect(highHalfRange({ min: 10, max: 15 })).toEqual({ min: 13, max: 15 });
  });
});

describe("determinismo", () => {
  it("la misma decisión y el mismo plan producen el mismo resultado", () => {
    const plan = generatedPlan();
    const current = decision({ lever: "rir" });
    const first = applyProgression(plan, current, profile, request);
    const second = applyProgression(plan, current, profile, request);

    expect(first).toEqual(second);
  });
});
