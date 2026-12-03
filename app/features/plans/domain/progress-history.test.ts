import { describe, expect, it } from "vitest";

import {
  addDays,
  buildProgressHistory,
  type HistoryPlan,
  type HistorySession,
  localDateKey,
  mondayOf,
  resolveTimeZone,
  weekKeysFor,
  weekLabel,
} from "./progress-history";

function plan(id: string, createdAt: string, daysPerWeek: number): HistoryPlan {
  return { id, createdAt: new Date(createdAt), daysPerWeek };
}

function session(
  completedAt: string | null,
  kind: HistorySession["kind"] = "plan",
  status: HistorySession["status"] = "completed",
): HistorySession {
  return {
    kind,
    status,
    completedAt: completedAt ? new Date(completedAt) : null,
    planId: kind === "plan" ? "plan-a" : null,
  };
}

describe("mondayOf", () => {
  it("lleva el domingo a la semana que empieza el lunes anterior", () => {
    expect(mondayOf("2026-12-06")).toBe("2026-11-30");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
  });
});

describe("weekKeysFor", () => {
  it("devuelve 8 semanas de lunes a domingo en la zona de la persona", () => {
    const keys = weekKeysFor(new Date("2026-12-06T23:00:00Z"), "America/Bogota");

    expect(keys).toHaveLength(8);
    expect(keys.at(0)).toBe("2026-10-12");
    expect(keys.at(-1)).toBe("2026-11-30");
  });

  it("cambia de semana al cruzar la medianoche local", () => {
    const instant = new Date("2026-12-06T23:30:00Z");

    expect(weekKeysFor(instant, "America/Bogota").at(-1)).toBe("2026-11-30");
    expect(weekKeysFor(instant, "Europe/Madrid").at(-1)).toBe("2026-12-07");
  });
});

describe("localDateKey", () => {
  it("usa la fecha local de la zona, no UTC", () => {
    const instant = new Date("2026-12-07T03:30:00Z");

    expect(localDateKey(instant, "America/Bogota")).toBe("2026-12-06");
    expect(localDateKey(instant, "Europe/Madrid")).toBe("2026-12-07");
  });
});

describe("resolveTimeZone", () => {
  it("cae a Bogotá si falta o no es válida", () => {
    expect(resolveTimeZone(null)).toBe("America/Bogota");
    expect(resolveTimeZone("No/Existe")).toBe("America/Bogota");
    expect(resolveTimeZone("Europe/Madrid")).toBe("Europe/Madrid");
  });
});

describe("buildProgressHistory", () => {
  const plans = [
    plan("plan-a", "2026-11-20T12:00:00Z", 3),
    plan("plan-b", "2026-12-03T12:00:00Z", 2),
  ];
  const sessions = [
    session("2026-11-24T18:00:00Z"),
    session("2026-12-01T18:00:00Z"),
    session("2026-12-02T18:00:00Z", "free"),
    session("2026-12-03T18:00:00Z", "plan", "abandoned"),
    session("2026-12-04T18:00:00Z", "plan", "in_progress"),
  ];

  it("cuenta completadas por semana y usa el plan vigente al cierre", () => {
    const history = buildProgressHistory({
      sessions,
      plans,
      now: new Date("2026-12-06T18:00:00Z"),
      timeZone: "America/Bogota",
    });
    const current = history.weeks.at(-1);
    const previous = history.weeks.at(-2);
    const beforePlans = history.weeks.at(0);

    expect(current).toMatchObject({
      startDate: "2026-11-30",
      planned: 2,
      planCompleted: 1,
      freeCompleted: 1,
    });
    expect(previous).toMatchObject({
      startDate: "2026-11-23",
      planned: 3,
      planCompleted: 1,
      freeCompleted: 0,
    });
    expect(beforePlans?.planned).toBeNull();
  });

  it("una sesión del plan anterior cuenta aunque el plan se regenere a mitad de semana", () => {
    const history = buildProgressHistory({
      sessions: [session("2026-12-01T18:00:00Z")],
      plans,
      now: new Date("2026-12-06T18:00:00Z"),
      timeZone: "America/Bogota",
    });

    expect(history.weeks.at(-1)).toMatchObject({
      startDate: "2026-11-30",
      planned: 2,
      planCompleted: 1,
    });
  });

  it("las descartadas y las que siguen en curso no cuentan", () => {
    const history = buildProgressHistory({
      sessions: [
        session("2026-12-03T18:00:00Z", "plan", "abandoned"),
        session("2026-12-04T18:00:00Z", "plan", "in_progress"),
      ],
      plans,
      now: new Date("2026-12-06T18:00:00Z"),
      timeZone: "America/Bogota",
    });

    expect(history.totalCompleted).toBe(0);
    expect(history.weeks.at(-1)).toMatchObject({ planCompleted: 0, freeCompleted: 0 });
  });

  it("separa las sesiones libres del plan y da el total histórico", () => {
    const history = buildProgressHistory({
      sessions: [
        session("2026-12-01T18:00:00Z"),
        session("2026-12-02T18:00:00Z", "free"),
        session("2026-12-05T18:00:00Z", "free"),
        session("2026-10-01T18:00:00Z"),
      ],
      plans,
      now: new Date("2026-12-06T18:00:00Z"),
      timeZone: "America/Bogota",
    });

    expect(history.totalCompleted).toBe(4);
    expect(history.totalPlan).toBe(2);
    expect(history.totalFree).toBe(2);
  });

  it("asigna el mismo instante a semanas distintas según la zona", () => {
    const instant = "2026-12-07T03:30:00Z";
    const now = new Date("2026-12-07T02:00:00Z");
    const bogota = buildProgressHistory({
      sessions: [session(instant)],
      plans,
      now,
      timeZone: "America/Bogota",
      weeks: 2,
    });
    const madrid = buildProgressHistory({
      sessions: [session(instant)],
      plans,
      now,
      timeZone: "Europe/Madrid",
      weeks: 2,
    });

    expect(bogota.weeks.at(-1)?.startDate).toBe("2026-11-30");
    expect(madrid.weeks.at(-1)?.startDate).toBe("2026-12-07");
    expect(bogota.weeks.at(-1)?.planCompleted).toBe(1);
    expect(madrid.weeks.at(-1)?.planCompleted).toBe(1);
  });

  it("devuelve exactamente la ventana de 8 semanas", () => {
    const history = buildProgressHistory({
      sessions: [],
      plans,
      now: new Date("2026-12-06T18:00:00Z"),
      timeZone: "America/Bogota",
    });

    expect(history.weeks).toHaveLength(8);
    expect(history.currentWeek).toBe(history.weeks.at(-1));
  });
});

describe("helpers", () => {
  it("suma días sin cruzar zonas horarias", () => {
    expect(addDays("2026-12-06", 1)).toBe("2026-12-07");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
  });

  it("formatea la etiqueta de semana en español", () => {
    expect(weekLabel("2026-11-30")).toContain("30");
  });
});
