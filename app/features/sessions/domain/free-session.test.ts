import { describe, expect, it } from "vitest";

import { freeSessionValues } from "./free-session";

describe("freeSessionValues", () => {
  it("crea una sesión libre sin día de plan", () => {
    const values = freeSessionValues("user-1", {
      muscles: ["glutes"],
      sessionMinutes: 60,
      goal: "strength",
      level: "intermediate",
      place: "home",
      equipment: [],
      limitations: "",
      recentMuscles: [],
    });

    expect(values).toEqual({
      userId: "user-1",
      kind: "free",
      planDayId: null,
      focusMuscles: ["glutes"],
      targetMinutes: 60,
      status: "in_progress",
    });
  });
});
