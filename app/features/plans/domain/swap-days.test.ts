import { describe, expect, it } from "vitest";

import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type { PlanDayCategory } from "./contract";
import {
  consecutiveMuscleWarning,
  nextPendingDay,
  type SwapDay,
  type SwapDaySource,
  swapPendingDays,
  toSwapDays,
} from "./swap-days";

const day = (
  id: string,
  dayIndex: number,
  primaryMuscles: MuscleGroup[],
  completed = false,
  category: PlanDayCategory = "full_body",
): SwapDay => ({ id, dayIndex, category, completed, primaryMuscles });

describe("swapPendingDays", () => {
  it("intercambia dos días pendientes sin cambiar su contenido", () => {
    const days = [day("a", 0, ["chest"]), day("b", 1, ["back"]), day("c", 2, ["quads"])];

    const result = swapPendingDays(days, "a", "c", "flexible");

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.days.map((item) => item.id)).toEqual(["c", "b", "a"]);
    expect(result.days.find((item) => item.id === "a")).toMatchObject({
      dayIndex: 2,
      primaryMuscles: ["chest"],
    });
    expect(result.fromDayIndex).toBe(0);
    expect(result.toDayIndex).toBe(2);
    expect(days[0]?.dayIndex).toBe(0);
  });

  it("rechaza un día completado", () => {
    const days = [day("a", 0, ["chest"], true), day("b", 1, ["back"])];

    expect(swapPendingDays(days, "a", "b", "flexible")).toEqual({
      ok: false,
      reason: "completed_day",
    });
  });

  it("rechaza el mismo día", () => {
    const days = [day("a", 0, ["chest"]), day("b", 1, ["back"])];

    expect(swapPendingDays(days, "a", "a", "flexible")).toEqual({
      ok: false,
      reason: "same_day",
    });
  });

  it("rechaza la operación en modo estricto", () => {
    const days = [day("a", 0, ["chest"]), day("b", 1, ["back"])];

    expect(swapPendingDays(days, "a", "b", "strict")).toEqual({
      ok: false,
      reason: "strict_mode",
    });
  });

  it("rechaza un día que no está en el plan", () => {
    const days = [day("a", 0, ["chest"]), day("b", 1, ["back"])];

    expect(swapPendingDays(days, "a", "z", "flexible")).toEqual({
      ok: false,
      reason: "unknown_day",
    });
  });

  it("avisa cuando el cambio deja músculos principales repetidos seguidos", () => {
    const days = [
      day("a", 0, ["chest"]),
      day("b", 1, ["back"]),
      day("c", 2, ["quads"]),
      day("d", 3, ["chest"]),
    ];

    const result = swapPendingDays(days, "b", "d", "flexible");

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.days.map((item) => item.id)).toEqual(["a", "d", "c", "b"]);
    expect(result.warning).toEqual({
      dayIds: ["a", "d"],
      dayIndexes: [0, 1],
      muscles: ["chest"],
    });
  });

  it("no avisa cuando los días consecutivos no comparten músculos", () => {
    const days = [
      day("a", 0, ["chest"]),
      day("b", 1, ["back"]),
      day("c", 2, ["quads"]),
      day("d", 3, ["chest"]),
    ];

    const result = swapPendingDays(days, "c", "d", "flexible");

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.warning).toBeNull();
  });

  it("no repite un aviso de una pareja que ya era consecutiva", () => {
    const days = [day("a", 0, ["chest"]), day("b", 1, ["chest"]), day("c", 2, ["back"])];

    const result = swapPendingDays(days, "a", "b", "flexible");

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.warning).toBeNull();
  });

  it("recalcula la próxima sesión según el orden nuevo", () => {
    const days = [day("a", 0, ["chest"], true), day("b", 1, ["back"]), day("c", 2, ["quads"])];

    expect(nextPendingDay(days)?.id).toBe("b");

    const result = swapPendingDays(days, "b", "c", "flexible");

    expect(result.ok).toBe(true);

    if (!result.ok) return;

    expect(result.nextPendingDay?.id).toBe("c");
    expect(result.nextPendingDay?.dayIndex).toBe(1);
  });
});

describe("consecutiveMuscleWarning", () => {
  it("ignora el core porque aparece en casi todos los días", () => {
    expect(consecutiveMuscleWarning([day("a", 0, ["core"]), day("b", 1, ["core"])])).toBeNull();
  });
});

describe("toSwapDays", () => {
  it("no marca como completado un día cuya sesión se descartó", () => {
    const sources: SwapDaySource[] = [
      {
        id: "a",
        dayIndex: 0,
        category: "full_body",
        exercises: [{ primaryMuscles: ["chest"], prescription: { kind: "strength" } }],
      },
      {
        id: "b",
        dayIndex: 1,
        category: "upper",
        exercises: [{ primaryMuscles: ["back"], prescription: { kind: "strength" } }],
      },
    ];

    // Una sesión `abandoned` no aporta índices completados, así que el día sigue pendiente.
    const days = toSwapDays(sources, []);

    expect(days.every((day) => !day.completed)).toBe(true);
    expect(nextPendingDay(days)?.id).toBe("a");
  });

  it("deriva la finalización y los grupos principales sin movilidad ni cardio", () => {
    const sources: SwapDaySource[] = [
      {
        id: "a",
        dayIndex: 0,
        category: "upper",
        exercises: [
          { primaryMuscles: ["back"], prescription: { kind: "strength" } },
          { primaryMuscles: ["chest"], prescription: { kind: "strength" } },
          { primaryMuscles: ["back"], prescription: { kind: "strength" } },
          { primaryMuscles: ["quads"], prescription: { kind: "mobility" } },
          { primaryMuscles: ["quads", "glutes"], prescription: { kind: "cardio" } },
        ],
      },
      {
        id: "b",
        dayIndex: 1,
        category: "lower",
        exercises: [{ primaryMuscles: ["core"], prescription: { kind: "isometric" } }],
      },
    ];

    const result = toSwapDays(sources, [1]);

    expect(result[0]).toMatchObject({
      id: "a",
      completed: false,
      primaryMuscles: ["chest", "back"],
    });
    expect(result[1]).toMatchObject({
      id: "b",
      completed: true,
      primaryMuscles: ["core"],
    });
  });
});
