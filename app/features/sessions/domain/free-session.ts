import type { FocusedSessionRequest } from "~/features/plans";

/**
 * Valores de una sesión libre. Nunca incluye `planDayId`: la sesión no se cuelga
 * de un día del plan y, por tanto, no puede alterar la próxima sesión.
 */
export function freeSessionValues(userId: string, request: FocusedSessionRequest) {
  return {
    userId,
    kind: "free" as const,
    planDayId: null,
    focusMuscles: [...request.muscles],
    targetMinutes: request.sessionMinutes,
    status: "in_progress" as const,
  };
}
