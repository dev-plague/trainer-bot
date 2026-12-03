import {
  type ActionFunctionArgs,
  Form,
  Link,
  type LoaderFunctionArgs,
  redirect,
  useActionData,
  useLoaderData,
} from "react-router";
import { z } from "zod";

import { common } from "~/content/common";
import { plansText, prescriptionText, warningText } from "~/content/plans";
import { requireReadyUser } from "~/features/onboarding";
import { Badge } from "~/shared/ui/badge";
import { Button } from "~/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/shared/ui/card";
import { AlertIcon } from "~/shared/ui/icons";
import { PageHeader } from "~/shared/ui/page-header";
import { getActivePlan } from "../data/active-plan";
import {
  previewRegeneration,
  type RegenerationPreview,
  regeneratePlanForUser,
} from "../data/regenerate-service";
import { type PlanRequest, planRequestSchema } from "../domain/contract";
import type { RegenerationKind } from "../domain/progression";
import { PlanRequestFields } from "./plan-request-fields";

function kindFromRequest(request: Request): RegenerationKind {
  return new URL(request.url).pathname.endsWith("/renovar") ? "renew" : "adjust";
}

function parseRequest(formData: FormData) {
  return planRequestSchema.safeParse({
    goal: formData.get("goal"),
    level: formData.get("level"),
    daysPerWeek: Number(formData.get("daysPerWeek")),
    sessionMinutes: Number(formData.get("sessionMinutes")),
    place: formData.get("place"),
    equipment: formData.getAll("equipment"),
    limitations: String(formData.get("limitations") ?? ""),
    mode: formData.get("mode"),
  });
}

export function meta() {
  return [{ title: `${plansText.regeneration.previewTitle} · ${common.appName}` }];
}

export async function loader({ request }: LoaderFunctionArgs) {
  const kind = kindFromRequest(request);
  const { session } = await requireReadyUser(
    request,
    kind === "renew" ? "/plan/renovar" : "/plan/ajustar",
  );

  if (kind === "renew") {
    const preview = await previewRegeneration(session.user.id, "renew");

    if (!preview) return redirect("/plan/nuevo");

    return { kind, preview } as const;
  }

  const activePlan = await getActivePlan(session.user.id);

  if (!activePlan) return redirect("/plan/nuevo");

  return { kind, defaults: activePlan.inputs } as const;
}

export async function action({ request }: ActionFunctionArgs) {
  const kind = kindFromRequest(request);
  const { session } = await requireReadyUser(
    request,
    kind === "renew" ? "/plan/renovar" : "/plan/ajustar",
  );
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "preview" && kind === "adjust") {
    const parsed = parseRequest(formData);

    if (!parsed.success) {
      return {
        kind: "error" as const,
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
        formError: plansText.formError,
      };
    }

    const preview = await previewRegeneration(session.user.id, "adjust", parsed.data);

    if (!preview) return redirect("/plan/nuevo");

    return { kind: "preview" as const, preview };
  }

  if (intent === "confirm") {
    let input: PlanRequest | undefined;

    if (kind === "adjust") {
      const raw = formData.get("request");

      if (typeof raw !== "string") {
        return {
          kind: "error" as const,
          fieldErrors: {},
          formError: plansText.regeneration.error,
        };
      }

      try {
        const parsed = planRequestSchema.safeParse(JSON.parse(raw));

        if (!parsed.success) {
          return {
            kind: "error" as const,
            fieldErrors: z.flattenError(parsed.error).fieldErrors,
            formError: plansText.regeneration.error,
          };
        }

        input = parsed.data;
      } catch {
        return {
          kind: "error" as const,
          fieldErrors: {},
          formError: plansText.regeneration.error,
        };
      }
    }

    const result = await regeneratePlanForUser(session.user.id, kind, input);

    if (!result) return redirect("/plan/nuevo");

    return redirect("/plan?regenerado=1");
  }

  return redirect(kind === "renew" ? "/plan/renovar" : "/plan/ajustar");
}

export default function RegeneratePlan() {
  const loaderData = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const preview =
    actionData?.kind === "preview"
      ? actionData.preview
      : loaderData.kind === "renew"
        ? loaderData.preview
        : null;
  const kind = loaderData.kind;
  const defaults = loaderData.kind === "adjust" ? loaderData.defaults : null;
  const fieldErrors = actionData?.kind === "error" ? actionData.fieldErrors : undefined;
  const formError = actionData?.kind === "error" ? actionData.formError : null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={common.appName}
        title={
          kind === "renew" ? plansText.regeneration.renewTitle : plansText.regeneration.adjustTitle
        }
        description={
          kind === "renew"
            ? plansText.regeneration.renewSubtitle
            : plansText.regeneration.adjustSubtitle
        }
      >
        {preview?.renewal.suggested ? <Badge>{plansText.regeneration.renewSuggested}</Badge> : null}
      </PageHeader>

      {kind === "adjust" && defaults && !preview ? (
        <Form method="post" className="space-y-4" noValidate>
          <input type="hidden" name="intent" value="preview" />
          {formError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {formError}
            </p>
          ) : null}
          <PlanRequestFields defaults={defaults} errors={fieldErrors} />
          <p className="rounded-xl border bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {plansText.regeneration.limitationsNotice}
          </p>
          <Button type="submit" size="lg" className="w-full">
            {plansText.regeneration.previewTitle}
          </Button>
        </Form>
      ) : preview ? (
        <PlanPreview
          preview={preview}
          kind={kind}
          canConfirm={kind !== "renew" || preview.renewal.available}
        />
      ) : null}
    </div>
  );
}

function PlanPreview({
  preview,
  kind,
  canConfirm,
}: {
  preview: RegenerationPreview;
  kind: RegenerationKind;
  canConfirm: boolean;
}) {
  const nameFor = (slug: string) => preview.names[slug] ?? slug;
  const importantWarnings = preview.generated.warnings.filter(
    (warning) => warning.code !== "progression_applied",
  );
  const changedDays = preview.diff.filter((day) => day.changes.length > 0);
  const feedback = preview.decision.feedback;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lo que leí de tus sesiones</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>{plansText.regeneration.feedbackSummary(feedback.answered)}</p>
          <p>
            {plansText.regeneration.majority[preview.decision.majority ?? "none"]}{" "}
            {preview.appliedLever !== "none"
              ? `Aplico ${plansText.regeneration.lever[preview.appliedLever]}.`
              : preview.decision.rotation > 0
                ? plansText.regeneration.rotation
                : "No subo el volumen."}
          </p>
          {preview.decision.excludedSlugs.length > 0 ? (
            <p>
              {preview.decision.excludedSlugs
                .map((slug) => plansText.regeneration.excluded(nameFor(slug)))
                .join(" ")}
            </p>
          ) : null}
          {Object.entries(preview.decision.regressionsBySlug).map(([from, to]) => (
            <p key={from}>{plansText.regeneration.regressed(nameFor(from), nameFor(to))}</p>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">
            {plansText.regeneration.previewTitle}
          </h2>
          <p className="text-sm text-muted-foreground">{plansText.regeneration.previewBody}</p>
        </div>

        {changedDays.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {plansText.regeneration.noChanges}
          </p>
        ) : (
          <ul className="space-y-2">
            {changedDays.map((day) => (
              <li key={day.dayIndex} className="rounded-xl border bg-card p-4 shadow-sm">
                <p className="text-sm font-semibold">
                  {plansText.regeneration.dayChanges(day.dayIndex + 1)} ·{" "}
                  {plansText.categories[day.category]}
                </p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {day.changes.map((change) => (
                    <li key={`${change.type}-${change.slug}`}>
                      {change.type === "added" && change.next
                        ? `${plansText.regeneration.changeAdded(nameFor(change.slug))} ${prescriptionText(change.next)}`
                        : change.type === "removed" && change.previous
                          ? `${plansText.regeneration.changeRemoved(nameFor(change.slug))} ${prescriptionText(change.previous)}`
                          : change.previous && change.next
                            ? plansText.regeneration.changeChanged(
                                nameFor(change.slug),
                                prescriptionText(change.previous),
                                prescriptionText(change.next),
                              )
                            : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}

        {importantWarnings.length > 0 ? (
          <Card className="border-border bg-muted">
            <CardContent className="flex gap-3">
              <AlertIcon size={20} className="mt-0.5 shrink-0 text-muted-foreground" />
              <ul className="space-y-1 text-sm text-muted-foreground">
                {importantWarnings.map((warning) => (
                  <li key={`${warning.code}-${warning.detail ?? ""}`}>{warningText(warning)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {!canConfirm ? (
        <p className="rounded-xl border bg-muted px-3 py-2 text-sm text-muted-foreground">
          {plansText.regeneration.renewWait(Math.max(1, 14 - preview.renewal.days))}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        {canConfirm ? (
          <Form method="post" className="flex-1">
            <input type="hidden" name="intent" value="confirm" />
            {kind === "adjust" ? (
              <input type="hidden" name="request" value={JSON.stringify(preview.request)} />
            ) : null}
            <Button type="submit" size="lg" className="w-full">
              {plansText.regeneration.confirm}
            </Button>
          </Form>
        ) : null}
        <Button asChild variant="outline" className="flex-1">
          <Link to={kind === "adjust" ? "/plan/ajustar" : "/plan"}>
            {kind === "adjust" ? plansText.regeneration.adjustTitle : plansText.regeneration.cancel}
          </Link>
        </Button>
      </div>
    </div>
  );
}
