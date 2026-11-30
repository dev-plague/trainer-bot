import { useState } from "react";

import { plansText, swapConfirmText, swapDayName } from "~/content/plans";
import { Button } from "~/shared/ui/button";
import { MuscleBadges } from "~/shared/ui/exercise-meta";
import { AlertIcon, SwapIcon } from "~/shared/ui/icons";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "~/shared/ui/sheet";
import type { PlanMode } from "../domain/contract";
import { type SwapDay, swapPendingDays } from "../domain/swap-days";

type SwapDaysSheetProps = {
  fromDayId: string | null;
  days: readonly SwapDay[];
  mode: PlanMode;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (fromDayId: string, toDayId: string) => void;
};

/**
 * Drawer de intercambio. Primero elige el otro día pendiente y después pide
 * confirmación; el aviso de músculos repetidos se adelanta ahí, sin bloquear.
 */
export function SwapDaysSheet({
  fromDayId,
  days,
  mode,
  submitting,
  onClose,
  onConfirm,
}: SwapDaysSheetProps) {
  const [targetDayId, setTargetDayId] = useState<string | null>(null);
  const fromDay = days.find((day) => day.id === fromDayId) ?? null;
  const targetDay = days.find((day) => day.id === targetDayId) ?? null;
  const options = days.filter((day) => !day.completed && day.id !== fromDayId);
  const preview =
    fromDay && targetDay ? swapPendingDays(days, fromDay.id, targetDay.id, mode) : null;
  const warning = preview?.ok ? preview.warning : null;

  return (
    <Sheet
      open={fromDay !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] gap-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)] sm:mx-auto sm:max-w-lg"
      >
        <SheetHeader className="border-b pr-14">
          <SheetTitle>{targetDay ? plansText.swap.confirmTitle : plansText.swap.title}</SheetTitle>
          <SheetDescription>
            {fromDay && targetDay
              ? swapConfirmText(fromDay.dayIndex + 1, targetDay.dayIndex + 1)
              : plansText.swap.subtitle}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 overflow-y-auto px-4 pb-6">
          {fromDay ? (
            targetDay ? (
              <>
                <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <DaySummary label={plansText.swap.currentLabel} day={fromDay} />
                  <span className="flex justify-center text-muted-foreground" aria-hidden="true">
                    <SwapIcon size={20} />
                  </span>
                  <DaySummary label={plansText.swap.targetLabel} day={targetDay} />
                </div>

                {warning ? (
                  <div className="flex gap-3 rounded-xl border bg-muted p-3" role="status">
                    <AlertIcon
                      size={18}
                      className="mt-0.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {plansText.swap.warning(warning.dayIndexes[0] + 1, warning.dayIndexes[1] + 1)}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 sm:flex-row-reverse">
                  <Button
                    type="button"
                    className="w-full sm:flex-1"
                    disabled={submitting}
                    onClick={() => onConfirm(fromDay.id, targetDay.id)}
                  >
                    {submitting ? plansText.swap.swapping : plansText.swap.confirm}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:flex-1"
                    disabled={submitting}
                    onClick={() => setTargetDayId(null)}
                  >
                    {plansText.swap.chooseAnother}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <DaySummary label={plansText.swap.currentLabel} day={fromDay} />

                <div className="space-y-2">
                  <h2 className="text-sm font-semibold">{plansText.swap.optionsLabel}</h2>

                  {options.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                      {plansText.swap.noOptions}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {options.map((option) => (
                        <li key={option.id}>
                          <button
                            type="button"
                            onClick={() => setTargetDayId(option.id)}
                            className="flex min-h-16 w-full flex-col items-start gap-2 rounded-xl border bg-card px-4 py-3 text-left shadow-sm transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
                          >
                            <span className="text-sm font-medium">
                              {swapDayName(option.dayIndex, option.category)}
                            </span>
                            {option.primaryMuscles.length > 0 ? (
                              <MuscleBadges muscles={option.primaryMuscles} max={3} />
                            ) : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DaySummary({ label, day }: { label: string; day: SwapDay }) {
  return (
    <div className="rounded-xl border bg-muted/40 p-4">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 font-medium">{swapDayName(day.dayIndex, day.category)}</p>
      {day.primaryMuscles.length > 0 ? (
        <MuscleBadges muscles={day.primaryMuscles} max={4} className="mt-2" />
      ) : null}
    </div>
  );
}
