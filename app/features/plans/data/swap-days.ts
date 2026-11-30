import { eq } from "drizzle-orm";

import { getCompletedDayIndices } from "~/features/sessions";
import { db } from "~/shared/db/client";
import type { DaySwapRejection } from "../domain/swap-days";
import { swapPendingDays, toSwapDays } from "../domain/swap-days";
import { getActivePlan } from "./active-plan";
import { planDay } from "./schema";

/**
 * Valor que no usa ningún día. El índice único `(plan_id, day_index)` obliga a
 * pasar por un hueco libre dentro de la misma transacción.
 */
const TEMPORARY_DAY_INDEX = -1;

export type SwapPlanDaysResult =
  | { ok: false; reason: DaySwapRejection }
  | {
      ok: true;
      fromId: string;
      toId: string;
      fromDayIndex: number;
      toDayIndex: number;
      warning: [number, number] | null;
      nextPendingDayIndex: number | null;
    };

/**
 * Persiste el intercambio de dos días pendientes del plan activo. Valida con la
 * regla pura antes de escribir y solo cambia `plan_day.day_index`.
 */
export async function swapPlanDays(
  userId: string,
  fromDayId: string,
  toDayId: string,
): Promise<SwapPlanDaysResult> {
  const activePlan = await getActivePlan(userId);

  if (!activePlan) return { ok: false, reason: "unknown_day" };

  const completedDayIndices = await getCompletedDayIndices(userId, activePlan.id);
  const days = toSwapDays(activePlan.days, completedDayIndices);
  const result = swapPendingDays(days, fromDayId, toDayId, activePlan.mode);

  if (!result.ok) return result;

  await db.transaction(async (tx) => {
    await tx
      .update(planDay)
      .set({ dayIndex: TEMPORARY_DAY_INDEX })
      .where(eq(planDay.id, result.fromDayId));

    await tx
      .update(planDay)
      .set({ dayIndex: result.fromDayIndex })
      .where(eq(planDay.id, result.toDayId));

    await tx
      .update(planDay)
      .set({ dayIndex: result.toDayIndex })
      .where(eq(planDay.id, result.fromDayId));
  });

  return {
    ok: true,
    fromId: result.fromDayId,
    toId: result.toDayId,
    fromDayIndex: result.fromDayIndex,
    toDayIndex: result.toDayIndex,
    warning: result.warning?.dayIndexes ?? null,
    nextPendingDayIndex: result.nextPendingDay?.dayIndex ?? null,
  };
}
