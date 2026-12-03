export type SessionKind = "plan" | "free";
export type SessionStatus = "in_progress" | "completed" | "abandoned";

export const DISCARDED_SESSION_STATUS = "abandoned" as const;

export type DiscardOutcome = {
  status: typeof DISCARDED_SESSION_STATUS;
  dayRemainsPending: true;
  countsForWeek: false;
  keepsLogs: true;
};

/**
 * Descartar es igual para una sesión del plan y una libre: la sesión deja de
 * estar en curso, pero sus registros se conservan y el día del plan no se
 * marca como completado.
 */
export function discardOutcome(_kind: SessionKind): DiscardOutcome {
  return {
    status: DISCARDED_SESSION_STATUS,
    dayRemainsPending: true,
    countsForWeek: false,
    keepsLogs: true,
  };
}

/** Solo una sesión en curso se puede descartar. */
export function canDiscardSession(status: SessionStatus): boolean {
  return status === "in_progress";
}
