import { useEffect, useRef, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData } from "react-router";
import { toast } from "sonner";
import { z } from "zod";

import { common } from "~/content/common";
import { muscleLabel } from "~/content/exercises";
import {
  focusedWarningText,
  freeSessionText,
  muscleList,
  muscleSentenceList,
} from "~/content/free-session";
import { prescriptionText } from "~/content/plans";
import { MUSCLE_GROUPS, type MuscleGroup } from "~/features/exercises/domain/muscles";
import { requireReadyUser } from "~/features/onboarding";
import {
  FOCUSED_MAX_MUSCLES,
  type FocusedSessionRequest,
  type FocusedSessionWarning,
  generateFocusedSession,
  type PlanExercisePrescription,
  recentMusclesFor,
} from "~/features/plans";
import {
  discardFreeSession,
  getInProgressFreeSessionForUser,
  getRecentTraining,
  startFreeSession,
} from "~/features/sessions";
import { cn } from "~/shared/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/shared/ui/alert-dialog";
import { Badge } from "~/shared/ui/badge";
import { Button } from "~/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/shared/ui/card";
import { ExerciseTypeBadge, MuscleBadges } from "~/shared/ui/exercise-meta";
import { AlertIcon, CheckIcon, ChevronLeftIcon, DumbbellIcon } from "~/shared/ui/icons";
import { PageHeader } from "~/shared/ui/page-header";
import { getActivePlan } from "../data/active-plan";
import { loadCandidateExercises, loadExerciseDetails } from "../data/catalog";
import type { Route } from "./+types/free-session";

const freeSessionSchema = z.object({
  intent: z.enum(["preview", "start", "discard"]),
  muscles: z.array(z.enum(MUSCLE_GROUPS)).default([]),
  sessionMinutes: z.coerce.number().int().min(20).max(120).default(45),
  timezoneOffsetMinutes: z.coerce.number().int().min(-840).max(840).default(0),
  sessionId: z.uuid().optional(),
});

type FocusedExerciseView = {
  slug: string;
  name: string;
  primaryMuscles: MuscleGroup[];
  mobilityPhase: "warmup" | "cooldown" | null;
  prescription: PlanExercisePrescription["prescription"];
};

export function meta() {
  return [{ title: `${freeSessionText.title} · ${common.appName}` }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { session } = await requireReadyUser(request, "/plan/libre");
  const activePlan = await getActivePlan(session.user.id);

  if (!activePlan) return redirect("/plan/nuevo");

  const inProgress = await getInProgressFreeSessionForUser(session.user.id);

  return {
    plan: {
      goal: activePlan.goal,
      level: activePlan.level,
      place: activePlan.place,
      equipment: activePlan.equipment,
      limitations: activePlan.limitations,
      sessionMinutes: activePlan.sessionMinutes,
    },
    inProgress: inProgress
      ? {
          id: inProgress.id,
          focusMuscles: inProgress.focusMuscles,
          targetMinutes: inProgress.targetMinutes,
        }
      : null,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const { session } = await requireReadyUser(request, "/plan/libre");
  const formData = await request.formData();
  const parsed = freeSessionSchema.safeParse({
    intent: formData.get("intent"),
    muscles: formData.getAll("muscles"),
    sessionMinutes: formData.get("sessionMinutes") ?? undefined,
    timezoneOffsetMinutes: formData.get("timezoneOffsetMinutes") ?? undefined,
    sessionId: formData.get("sessionId") ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false as const, reason: "invalid" as const };
  }

  if (parsed.data.intent === "discard") {
    if (!parsed.data.sessionId) {
      return { ok: false as const, reason: "invalid" as const };
    }

    const discarded = await discardFreeSession(session.user.id, parsed.data.sessionId);

    return discarded
      ? { ok: true as const, intent: "discarded" as const }
      : { ok: false as const, reason: "not_found" as const };
  }

  const muscles = [...new Set(parsed.data.muscles)];

  if (muscles.length === 0 || muscles.length > FOCUSED_MAX_MUSCLES) {
    return { ok: false as const, reason: "muscles" as const };
  }

  const activePlan = await getActivePlan(session.user.id);

  if (!activePlan) return redirect("/plan/nuevo");

  const now = new Date();
  const [catalog, history] = await Promise.all([
    loadCandidateExercises(),
    getRecentTraining(session.user.id, new Date(now.getTime() - 48 * 60 * 60 * 1000)),
  ]);
  const recentMuscles = recentMusclesFor(muscles, history, now, parsed.data.timezoneOffsetMinutes);
  const focusedRequest: FocusedSessionRequest = {
    muscles,
    sessionMinutes: parsed.data.sessionMinutes,
    goal: activePlan.goal,
    level: activePlan.level,
    place: activePlan.place,
    equipment: activePlan.equipment,
    limitations: activePlan.limitations,
    recentMuscles,
  };
  const generated = generateFocusedSession(focusedRequest, catalog);

  if (parsed.data.intent === "start") {
    const sessionId = await startFreeSession(session.user.id, focusedRequest, generated);

    return sessionId
      ? redirect(`/sesion/${sessionId}`)
      : { ok: false as const, reason: "no_session" as const };
  }

  const details = await loadExerciseDetails(
    generated.exercises.map((exercise) => exercise.exerciseSlug),
  );
  const detailBySlug = new Map(details.map((detail) => [detail.slug, detail]));
  const exercises: FocusedExerciseView[] = [];

  for (const item of generated.exercises) {
    const detail = detailBySlug.get(item.exerciseSlug);

    if (!detail) continue;

    exercises.push({
      slug: detail.slug,
      name: detail.name,
      primaryMuscles: detail.primaryMuscles,
      mobilityPhase: detail.mobilityPhase,
      prescription: item.prescription,
    });
  }

  return {
    ok: true as const,
    intent: "preview" as const,
    muscles: generated.muscles,
    requestedMinutes: generated.requestedMinutes,
    estimatedMinutes: generated.estimatedMinutes,
    warnings: generated.warnings,
    exercises,
  };
}

export default function FreeSession() {
  const { plan, inProgress } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [minutes, setMinutes] = useState(plan.sessionMinutes);
  const [showForm, setShowForm] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const handledData = useRef<typeof fetcher.data>(undefined);
  const submitting = fetcher.state !== "idle";
  const preview = fetcher.data?.ok && fetcher.data.intent === "preview" ? fetcher.data : null;
  const timeOptions = [...new Set([20, 30, 45, 60, 90, plan.sessionMinutes])].sort((a, b) => a - b);

  useEffect(() => {
    const data = fetcher.data;

    if (!data || data === handledData.current) return;

    handledData.current = data;

    if (!data.ok) {
      toast.error(
        data.reason === "not_found"
          ? freeSessionText.discardError
          : data.reason === "muscles" || data.reason === "invalid"
            ? freeSessionText.noMuscles
            : freeSessionText.noSession,
      );
      return;
    }

    if (data.intent === "discarded") {
      toast.success(freeSessionText.discarded);
      setAnnouncement(freeSessionText.discarded);
      setMuscles([]);
      setShowForm(true);
      return;
    }

    setShowForm(false);
    setAnnouncement(
      `${freeSessionText.previewTitle}. ${freeSessionText.estimated(data.estimatedMinutes)}.`,
    );
  }, [fetcher.data]);

  const toggleMuscle = (muscle: MuscleGroup) => {
    setShowForm(true);
    setMuscles((current) => {
      if (current.includes(muscle)) return current.filter((item) => item !== muscle);
      if (current.length >= FOCUSED_MAX_MUSCLES) return current;

      return [...current, muscle];
    });
  };

  const selectMinutes = (value: number) => {
    setShowForm(true);
    setMinutes(value);
  };

  const submit = (intent: "preview" | "start" | "discard", sessionId?: string) => {
    const data = new FormData();
    data.set("intent", intent);

    for (const muscle of muscles) data.append("muscles", muscle);

    data.set("sessionMinutes", String(minutes));
    data.set("timezoneOffsetMinutes", String(new Date().getTimezoneOffset()));

    if (sessionId) data.set("sessionId", sessionId);

    fetcher.submit(data, { method: "post" });
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <Button asChild variant="ghost" className="-ml-3 gap-1">
        <Link to="/plan">
          <ChevronLeftIcon size={16} />
          {freeSessionText.back}
        </Link>
      </Button>

      <PageHeader
        eyebrow={common.appName}
        title={freeSessionText.title}
        description={freeSessionText.subtitle}
      />

      {inProgress ? (
        <ResumeCard
          inProgress={inProgress}
          submitting={submitting}
          onDiscard={() => submit("discard", inProgress.id)}
        />
      ) : showForm || !preview ? (
        <Card>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">{freeSessionText.musclesLabel}</h2>
              <p className="text-sm text-muted-foreground">{freeSessionText.musclesHelp}</p>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {MUSCLE_GROUPS.map((muscle) => {
                  const selected = muscles.includes(muscle);
                  const disabled = !selected && muscles.length >= FOCUSED_MAX_MUSCLES;

                  return (
                    <Button
                      key={muscle}
                      type="button"
                      variant="outline"
                      aria-pressed={selected}
                      disabled={disabled}
                      onClick={() => toggleMuscle(muscle)}
                      className={cn(
                        "h-auto min-h-11 justify-start gap-2 py-2 whitespace-normal text-left",
                        selected &&
                          "border-primary bg-primary text-primary-foreground hover:bg-primary/95",
                      )}
                    >
                      {selected ? <CheckIcon size={16} /> : <DumbbellIcon size={16} />}
                      {muscleLabel(muscle)}
                    </Button>
                  );
                })}
              </div>

              <p className="text-xs text-muted-foreground">
                {muscles.length === 0
                  ? freeSessionText.noMuscles
                  : muscles.length >= FOCUSED_MAX_MUSCLES
                    ? freeSessionText.maxMuscles
                    : muscleList(muscles)}
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">{freeSessionText.timeLabel}</h2>
              <div className="flex flex-wrap gap-2">
                {timeOptions.map((option) => (
                  <Button
                    key={option}
                    type="button"
                    variant="outline"
                    aria-pressed={minutes === option}
                    onClick={() => selectMinutes(option)}
                    className={cn(
                      "min-h-11",
                      minutes === option &&
                        "border-primary bg-primary text-primary-foreground hover:bg-primary/95",
                    )}
                  >
                    {option} min
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{freeSessionText.timeHelp}</p>
            </div>

            <Button
              type="button"
              className="w-full gap-2"
              disabled={submitting || muscles.length === 0}
              onClick={() => submit("preview")}
            >
              <DumbbellIcon size={18} />
              {submitting ? freeSessionText.previewing : freeSessionText.preview}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <PreviewCard
          preview={preview}
          submitting={submitting}
          onStart={() => submit("start")}
          onChange={() => setShowForm(true)}
        />
      )}
    </div>
  );
}

function ResumeCard({
  inProgress,
  submitting,
  onDiscard,
}: {
  inProgress: {
    id: string;
    focusMuscles: MuscleGroup[];
    targetMinutes: number | null;
  };
  submitting: boolean;
  onDiscard: () => void;
}) {
  return (
    <Card className="border-primary/25 bg-primary/5">
      <CardContent className="space-y-4">
        <div className="flex gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <DumbbellIcon size={22} />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-semibold tracking-tight">
              {freeSessionText.resumeTitle}
            </h2>
            <p className="text-sm text-muted-foreground">
              {freeSessionText.resumeBody(muscleSentenceList(inProgress.focusMuscles))}
            </p>
            {inProgress.targetMinutes ? (
              <p className="text-xs text-muted-foreground">
                {freeSessionText.requested(inProgress.targetMinutes)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild className="w-full sm:flex-1">
            <Link to={`/sesion/${inProgress.id}`}>{freeSessionText.resume}</Link>
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="w-full text-destructive sm:flex-1"
                disabled={submitting}
              >
                {freeSessionText.discard}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>{freeSessionText.discardTitle}</AlertDialogTitle>
                <AlertDialogDescription>{freeSessionText.discardBody}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{freeSessionText.discardCancel}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={onDiscard}>
                  {freeSessionText.discardConfirm}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}

function PreviewCard({
  preview,
  submitting,
  onStart,
  onChange,
}: {
  preview: {
    muscles: MuscleGroup[];
    requestedMinutes: number;
    estimatedMinutes: number;
    warnings: FocusedSessionWarning[];
    exercises: FocusedExerciseView[];
  };
  submitting: boolean;
  onStart: () => void;
  onChange: () => void;
}) {
  const warmup = preview.exercises.filter((exercise) => exercise.mobilityPhase === "warmup");
  const cooldown = preview.exercises.filter((exercise) => exercise.mobilityPhase === "cooldown");
  const main = preview.exercises.filter((exercise) => exercise.mobilityPhase === null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{freeSessionText.previewTitle}</CardTitle>
        <p className="text-sm text-muted-foreground">{muscleList(preview.muscles)}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge variant="outline">{freeSessionText.estimated(preview.estimatedMinutes)}</Badge>
          <Badge variant="outline">{freeSessionText.requested(preview.requestedMinutes)}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {preview.warnings.length > 0 ? (
          <div className="flex gap-3 rounded-xl border bg-muted p-3">
            <AlertIcon
              size={18}
              className="mt-0.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">{freeSessionText.warningsTitle}</h3>
              <ul className="space-y-1 text-sm leading-relaxed text-muted-foreground">
                {preview.warnings.map((warning) => (
                  <li
                    key={`${warning.code}-${warning.detail ?? ""}-${
                      "when" in warning ? warning.when : ""
                    }`}
                  >
                    {focusedWarningText(warning, {
                      muscles: preview.muscles,
                      requestedMinutes: preview.requestedMinutes,
                    })}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        <PreviewBlock title={freeSessionText.warmup} exercises={warmup} />
        <PreviewBlock title={freeSessionText.main} exercises={main} />
        <PreviewBlock title={freeSessionText.cooldown} exercises={cooldown} />

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button
            type="button"
            className="w-full gap-2 sm:flex-1"
            disabled={submitting}
            onClick={onStart}
          >
            <DumbbellIcon size={18} />
            {submitting ? freeSessionText.starting : freeSessionText.start}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full sm:flex-1"
            disabled={submitting}
            onClick={onChange}
          >
            {freeSessionText.changeSelection}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function PreviewBlock({ title, exercises }: { title: string; exercises: FocusedExerciseView[] }) {
  if (exercises.length === 0) return null;

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="space-y-2">
        {exercises.map((exercise) => (
          <li key={exercise.slug} className="rounded-xl border bg-card p-3">
            <div className="flex items-start gap-3">
              <ExerciseTypeBadge kind={exercise.prescription.kind} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="font-medium">{exercise.name}</p>
                <p className="text-sm text-muted-foreground">
                  {prescriptionText(exercise.prescription)}
                </p>
                <MuscleBadges muscles={exercise.primaryMuscles} max={2} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
