import { useEffect, useRef, useState } from "react";
import {
  Form,
  Link,
  Outlet,
  redirect,
  useFetcher,
  useLoaderData,
  useSearchParams,
} from "react-router";
import { toast } from "sonner";
import { z } from "zod";

import { common } from "~/content/common";
import { exercisesText } from "~/content/exercises";
import { freeSessionText, muscleSentenceList } from "~/content/free-session";
import {
  plansText,
  prescriptionDetailText,
  prescriptionText,
  swapAnnouncementText,
  swapDayName,
  swapSuccessText,
  warningText,
} from "~/content/plans";
import { progressText } from "~/content/progress";
import { sessionsText } from "~/content/sessions";
import { requireReadyUser } from "~/features/onboarding";
import {
  getCompletedDayIndices,
  getInProgressFreeSessionForUser,
  getInProgressSessionForUser,
} from "~/features/sessions";
import { Badge } from "~/shared/ui/badge";
import { Button } from "~/shared/ui/button";
import { Card, CardContent } from "~/shared/ui/card";
import { MuscleBadges } from "~/shared/ui/exercise-meta";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  DumbbellIcon,
  ExerciseTypeIcon,
  PlanIcon,
  SuccessIcon,
  SwapIcon,
} from "~/shared/ui/icons";
import { PageHeader } from "~/shared/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/shared/ui/tabs";
import { getActivePlan } from "../data/active-plan";
import { swapPlanDays } from "../data/swap-days";
import { sharedDayPrescription } from "../domain/day-summary";
import { estimatePrescriptionMinutes } from "../domain/generate";
import { renewalState } from "../domain/progression";
import { nextPendingDay, toSwapDays } from "../domain/swap-days";
import type { Route } from "./+types/plan-view";
import { RirHelp } from "./rir-help";
import { SwapDaysSheet } from "./swap-days-sheet";

const swapRequestSchema = z.object({
  intent: z.literal("swap"),
  fromDayId: z.uuid(),
  toDayId: z.uuid(),
});

export function meta() {
  return [{ title: `${plansText.planTitle} · ${common.appName}` }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { session } = await requireReadyUser(request, "/plan");
  const activePlan = await getActivePlan(session.user.id);

  if (!activePlan) {
    return redirect("/plan/nuevo");
  }

  const [inProgress, completedDays, freeInProgress] = await Promise.all([
    getInProgressSessionForUser(session.user.id),
    getCompletedDayIndices(session.user.id, activePlan.id),
    getInProgressFreeSessionForUser(session.user.id),
  ]);

  return {
    plan: activePlan,
    inProgress,
    completedDays,
    swapDays: toSwapDays(activePlan.days, completedDays),
    renewal: renewalState(activePlan.createdAt, new Date()),
    freeInProgress: freeInProgress
      ? {
          id: freeInProgress.id,
          focusMuscles: freeInProgress.focusMuscles,
          targetMinutes: freeInProgress.targetMinutes,
        }
      : null,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const { session } = await requireReadyUser(request, "/plan");
  const formData = await request.formData();
  const parsed = swapRequestSchema.safeParse({
    intent: formData.get("intent"),
    fromDayId: formData.get("fromDayId"),
    toDayId: formData.get("toDayId"),
  });

  if (!parsed.success) {
    return { ok: false as const, reason: "invalid_request" as const };
  }

  return swapPlanDays(session.user.id, parsed.data.fromDayId, parsed.data.toDayId);
}

export default function PlanView() {
  const { plan, inProgress, completedDays, swapDays, freeInProgress, renewal } =
    useLoaderData<typeof loader>();
  const [searchParams] = useSearchParams();
  const announcedRenewal = useRef(false);
  const completed = new Set(completedDays);
  const nextPending = nextPendingDay(swapDays);
  const nextDay = nextPending ? plan.days.find((day) => day.id === nextPending.id) : undefined;
  const featuredDay = inProgress
    ? plan.days.find((day) => day.dayIndex === inProgress.dayIndex)
    : nextDay;
  const featuredExercise =
    featuredDay?.exercises.find((exercise) => exercise.prescription.kind !== "mobility") ??
    featuredDay?.exercises[0];
  const weekComplete = !inProgress && !nextDay;
  const pendingCount = swapDays.filter((day) => !day.completed).length;
  const canSwap = plan.mode === "flexible" && pendingCount > 1;
  const [swapFromId, setSwapFromId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const swapFetcher = useFetcher<typeof action>();
  const handledSwapData = useRef<typeof swapFetcher.data>(undefined);
  const undoing = useRef(false);
  const swapping = swapFetcher.state !== "idle";

  useEffect(() => {
    if (announcedRenewal.current || searchParams.get("regenerado") !== "1") return;

    announcedRenewal.current = true;
    toast.success(plansText.regeneration.saved);
  }, [searchParams]);

  useEffect(() => {
    const data = swapFetcher.data;

    if (!data || data === handledSwapData.current) return;

    handledSwapData.current = data;

    if (undoing.current) {
      undoing.current = false;

      if (data.ok) {
        toast.success(plansText.swap.undone);
        setAnnouncement(plansText.swap.undone);
      } else {
        toast.error(plansText.swap.undoError);
      }

      return;
    }

    if (!data.ok) {
      toast.error(plansText.swap.errors[data.reason] ?? plansText.swap.error);
      return;
    }

    const message = swapSuccessText(data.fromDayIndex + 1, data.toDayIndex + 1);
    const warning = data.warning
      ? plansText.swap.warning(data.warning[0] + 1, data.warning[1] + 1)
      : undefined;

    toast.success(message, {
      description: warning,
      action: {
        label: plansText.swap.undo,
        onClick: () => {
          undoing.current = true;
          swapFetcher.submit(
            { intent: "swap", fromDayId: data.toId, toDayId: data.fromId },
            { method: "post", action: "/plan" },
          );
        },
      },
      duration: 8000,
    });

    setAnnouncement(
      swapAnnouncementText(
        data.fromDayIndex + 1,
        data.toDayIndex + 1,
        data.nextPendingDayIndex === null ? null : data.nextPendingDayIndex + 1,
      ),
    );
    setSwapFromId(null);
  }, [swapFetcher.data, swapFetcher.submit]);

  return (
    <div className="space-y-8">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      <PageHeader
        eyebrow={common.appName}
        title={plansText.planTitle}
        description={plansText.planSubtitle}
      >
        <div className="flex flex-wrap gap-2">
          <Badge>{plansText.goals[plan.goal]}</Badge>
          <Badge variant="secondary">{plansText.modesShort[plan.mode]}</Badge>
          <Badge variant="outline">
            {plan.daysPerWeek} {plansText.meta.days.toLowerCase()}
          </Badge>
          <Badge variant="outline">
            {plan.sessionMinutes} {plansText.meta.minutes.toLowerCase()}
          </Badge>
        </div>
      </PageHeader>

      {featuredDay ? (
        <Card className="relative overflow-hidden border-primary/25 bg-primary-surface text-primary-surface-foreground shadow-sm">
          <CardContent className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-[0.16em] text-accent-soft uppercase">
                  {inProgress ? plansText.continueSession : plansText.nextSession}
                </p>
                <h2 className="text-xl font-semibold tracking-tight text-primary-surface-foreground">
                  {plansText.dayLabel} {featuredDay.dayIndex + 1} ·{" "}
                  {plansText.categories[featuredDay.category]}
                </h2>
                <p className="text-sm text-accent-soft">
                  {plansText.exercisesCount(featuredDay.exercises.length)}
                </p>
              </div>
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-surface-foreground/10 text-accent-soft">
                <PlanIcon size={26} />
              </span>
            </div>

            {featuredExercise ? (
              <div className="flex items-center gap-3 rounded-xl border border-primary-surface-foreground/20 bg-primary-surface-foreground/10 p-3">
                <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary-surface-foreground/10 text-primary-surface-foreground">
                  <ExerciseTypeIcon kind={featuredExercise.prescription.kind} size={18} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-primary-surface-foreground">
                    {featuredExercise.name}
                  </p>
                  <p className="truncate text-xs text-accent-soft">
                    {prescriptionText(featuredExercise.prescription)}
                  </p>
                </div>
              </div>
            ) : null}

            {inProgress ? (
              <Button asChild size="lg" className="w-full gap-2">
                <Link to={`/sesion/${inProgress.id}`}>
                  {sessionsText.continue}
                  <ArrowRightIcon size={18} />
                </Link>
              </Button>
            ) : (
              <Form method="post" action="/sesion/nueva">
                <input type="hidden" name="planDayId" value={featuredDay.id} />
                <Button type="submit" size="lg" className="w-full gap-2">
                  {plansText.startDay}
                  <ArrowRightIcon size={18} />
                </Button>
              </Form>
            )}
          </CardContent>
        </Card>
      ) : weekComplete ? (
        <Card className="border-success/30 bg-success/5">
          <CardContent className="flex gap-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
              <SuccessIcon size={24} />
            </span>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">
                {plansText.weekCompleteTitle}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {plansText.weekCompleteBody}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {freeInProgress ? (
        <Card className="border-primary/25 bg-primary/5">
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <DumbbellIcon size={22} />
              </span>
              <div className="space-y-1">
                <h2 className="text-base font-semibold tracking-tight">
                  {freeSessionText.resumeTitle}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {freeSessionText.resumeBody(muscleSentenceList(freeInProgress.focusMuscles))}
                </p>
              </div>
            </div>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link to={`/sesion/${freeInProgress.id}`}>{freeSessionText.resume}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Button asChild variant="outline" className="w-full gap-2">
        <Link to="/plan/libre">
          <DumbbellIcon size={18} />
          {freeSessionText.entry}
        </Link>
      </Button>

      {plan.warnings.length > 0 ? (
        <Card className="border-border bg-muted">
          <CardContent className="flex gap-3">
            <AlertIcon size={20} className="mt-0.5 shrink-0 text-muted-foreground" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">{plansText.warningsTitle}</h2>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {plan.warnings.map((warning) => (
                  <li key={`${warning.code}-${warning.detail ?? ""}`}>{warningText(warning)}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Tabs
        defaultValue={`day-${featuredDay?.dayIndex ?? plan.days[0]?.dayIndex ?? 0}`}
        className="gap-4"
      >
        <TabsList
          className="grid h-auto w-full gap-1 rounded-xl bg-muted p-1"
          style={{ gridTemplateColumns: `repeat(${plan.days.length}, minmax(0, 1fr))` }}
        >
          {plan.days.map((day) => {
            const isCompleted = completed.has(day.dayIndex);

            return (
              <TabsTrigger
                key={day.dayIndex}
                value={`day-${day.dayIndex}`}
                aria-label={`${plansText.dayLabel} ${day.dayIndex + 1}${
                  isCompleted ? `, ${plansText.completed.toLowerCase()}` : ""
                }`}
                className="min-h-11 gap-1 px-1 text-xs"
              >
                {isCompleted ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex text-success group-data-[state=active]/tab:text-primary-surface-foreground"
                  >
                    <CheckIcon size={14} />
                  </span>
                ) : null}
                <span className="text-xs text-muted-foreground group-data-[state=active]/tab:text-primary-surface-foreground">
                  {plansText.dayLabel}
                </span>
                {day.dayIndex + 1}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {plan.days.map((day) => {
          const isCompleted = completed.has(day.dayIndex);
          const shared = sharedDayPrescription(day.exercises.map((item) => item.prescription));
          const hasStrength = day.exercises.some((item) => item.prescription.kind === "strength");
          const mobilityMinutes = (phase: "warmup" | "cooldown") =>
            Math.round(
              day.exercises
                .filter((exercise) => exercise.mobilityPhase === phase)
                .reduce(
                  (total, exercise) => total + estimatePrescriptionMinutes(exercise.prescription),
                  0,
                ),
            );
          const warmupMinutes = mobilityMinutes("warmup");
          const cooldownMinutes = mobilityMinutes("cooldown");

          return (
            <TabsContent key={day.dayIndex} value={`day-${day.dayIndex}`} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h2 className="text-sm font-semibold">{plansText.categories[day.category]}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {isCompleted ? (
                    <Badge variant="secondary" className="gap-1">
                      <CheckIcon size={12} />
                      {plansText.completed}
                    </Badge>
                  ) : null}
                  <Badge variant="outline">{plansText.exercisesCount(day.exercises.length)}</Badge>
                  {hasStrength ? <RirHelp /> : null}
                  {canSwap && !isCompleted ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSwapFromId(day.id)}
                      aria-label={`${plansText.swap.action}: ${swapDayName(day.dayIndex, day.category)}`}
                    >
                      <SwapIcon size={16} />
                      {plansText.swap.action}
                    </Button>
                  ) : null}
                </div>
              </div>

              {warmupMinutes > 0 || cooldownMinutes > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {plansText.mobilitySummary(warmupMinutes, cooldownMinutes)}
                </p>
              ) : null}

              {shared ? (
                <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">{plansText.sharedDayLabel}:</span>{" "}
                  {prescriptionText(shared)}
                </p>
              ) : null}

              {day.exercises.length === 0 ? (
                <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  {plansText.emptyDay}
                </p>
              ) : (
                <ul className="space-y-2">
                  {day.exercises.map((exercise) => {
                    const detail = prescriptionDetailText(exercise.prescription, shared);

                    return (
                      <li
                        key={exercise.slug}
                        className="rounded-xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-start gap-3">
                          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                            <ExerciseTypeIcon kind={exercise.prescription.kind} size={20} />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/ejercicios/${exercise.slug}`}
                                className="truncate font-medium underline-offset-4 hover:underline"
                              >
                                {exercise.name}
                              </Link>
                              {exercise.mobilityPhase ? (
                                <Badge variant="secondary">
                                  {exercisesText.mobilityPhases[exercise.mobilityPhase]}
                                </Badge>
                              ) : null}
                            </div>
                            {detail ? (
                              <p className="text-sm text-muted-foreground">{detail}</p>
                            ) : null}
                            <MuscleBadges muscles={exercise.primaryMuscles} max={2} />
                          </div>
                        </div>

                        {plan.mode === "flexible" ? (
                          <div className="mt-3 flex justify-end">
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/plan/ejercicio/${exercise.planExerciseId}`}>
                                {plansText.change}
                              </Link>
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}

              {day.exercises.length === 0 || isCompleted ? null : inProgress?.dayIndex ===
                day.dayIndex ? (
                <Button asChild variant="outline" className="w-full">
                  <Link to={`/sesion/${inProgress.id}`}>{sessionsText.continue}</Link>
                </Button>
              ) : (
                <Form method="post" action="/sesion/nueva">
                  <input type="hidden" name="planDayId" value={day.id} />
                  <Button type="submit" variant="outline" className="w-full">
                    {sessionsText.start}
                  </Button>
                </Form>
              )}
            </TabsContent>
          );
        })}
      </Tabs>

      <div className="space-y-2">
        <Button asChild variant="outline" className="w-full">
          <Link to="/progreso">{progressText.title}</Link>
        </Button>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button asChild variant="outline" className="justify-between">
            <Link to="/plan/ajustar">{plansText.regeneration.adjustAction}</Link>
          </Button>
          {renewal.available ? (
            <Button asChild variant="outline" className="justify-between">
              <Link to="/plan/renovar">
                <span>{plansText.regeneration.renewAction}</span>
                {renewal.suggested ? (
                  <Badge variant="secondary">{plansText.regeneration.renewSuggested}</Badge>
                ) : null}
              </Link>
            </Button>
          ) : (
            <p className="flex min-h-11 items-center rounded-lg border border-dashed px-3 text-xs leading-relaxed text-muted-foreground">
              {plansText.regeneration.renewWait(Math.max(1, 14 - renewal.days))}
            </p>
          )}
        </div>
        <Button asChild variant="ghost">
          <Link to="/plan/nuevo">{plansText.regenerate}</Link>
        </Button>
      </div>

      <Outlet />

      <SwapDaysSheet
        key={swapFromId ?? "closed"}
        fromDayId={swapFromId}
        days={swapDays}
        mode={plan.mode}
        submitting={swapping}
        onClose={() => setSwapFromId(null)}
        onConfirm={(fromDayId, toDayId) => {
          swapFetcher.submit(
            { intent: "swap", fromDayId, toDayId },
            { method: "post", action: "/plan" },
          );
        }}
      />
    </div>
  );
}
