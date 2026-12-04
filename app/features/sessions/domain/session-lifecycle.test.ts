import { describe, expect, it } from "vitest";

import { canDiscardSession, discardOutcome } from "./session-lifecycle";

describe("discardOutcome", () => {
  it("deja el día del plan pendiente y no lo cuenta para la semana", () => {
    expect(discardOutcome("plan")).toEqual({
      status: "abandoned",
      dayRemainsPending: true,
      countsForWeek: false,
      keepsLogs: true,
    });
  });

  it("trata igual una sesión libre y conserva sus registros", () => {
    expect(discardOutcome("free")).toEqual(discardOutcome("plan"));
  });
});

describe("canDiscardSession", () => {
  it("solo permite descartar una sesión en curso", () => {
    expect(canDiscardSession("in_progress")).toBe(true);
    expect(canDiscardSession("completed")).toBe(false);
    expect(canDiscardSession("abandoned")).toBe(false);
  });
});
