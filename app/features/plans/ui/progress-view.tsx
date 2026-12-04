import { useEffect } from "react";
import { Link, useLoaderData, useNavigate, useSearchParams } from "react-router";
import { z } from "zod";

import { common } from "~/content/common";
import { progressText } from "~/content/progress";
import { requireReadyUser } from "~/features/onboarding";
import { Button } from "~/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/shared/ui/card";
import { PageHeader } from "~/shared/ui/page-header";
import { getProgressHistory } from "../data/progress-history";
import { resolveTimeZone, weekLabel } from "../domain/progress-history";
import type { Route } from "./+types/progress-view";

const querySchema = z.object({
  tz: z.string().max(64).nullable().optional(),
});

export function meta() {
  return [{ title: `${progressText.title} · ${common.appName}` }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { session } = await requireReadyUser(request, "/progreso");
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    tz: url.searchParams.get("tz"),
  });
  const timeZone = resolveTimeZone(parsed.success ? parsed.data.tz : null);
  const history = await getProgressHistory(session.user.id, timeZone);

  return { history };
}

export default function ProgressView() {
  const { history } = useLoaderData<typeof loader>();
  const weeks = [...history.weeks].reverse();
  const current = history.currentWeek;
  const hasAny = history.totalCompleted > 0;

  return (
    <div className="space-y-8">
      <TimeZoneSync current={history.timeZone} />
      <PageHeader
        eyebrow={common.appName}
        title={progressText.title}
        description={progressText.subtitle}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {progressText.totalLabel}
            </p>
            <p className="text-3xl font-semibold tabular-nums">{history.totalCompleted}</p>
            <p className="text-xs text-muted-foreground">
              {progressText.totalDetail(history.totalPlan, history.totalFree)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {progressText.thisWeekTitle}
            </p>
            <p className="text-sm leading-relaxed">
              {current?.planned
                ? progressText.thisWeek(current.planCompleted, current.planned)
                : progressText.thisWeekNoPlan}
            </p>
            <p className="text-xs text-muted-foreground">
              {progressText.thisWeekFree(current?.freeCompleted ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {progressText.howTitle}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {progressText.honestNote}
            </p>
          </CardContent>
        </Card>
      </div>

      {!hasAny ? (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-base">{progressText.emptyTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {progressText.emptyBody}
            </p>
            <Button asChild className="w-full sm:w-auto">
              <Link to="/plan">{progressText.emptyAction}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <section className="space-y-3" aria-labelledby="semanas">
          <h2 id="semanas" className="text-lg font-semibold tracking-tight">
            {progressText.weeksTitle}
          </h2>
          <ul className="space-y-2">
            {weeks.map((week, index) => {
              const isCurrent = index === 0;
              const percent =
                week.planned && week.planned > 0
                  ? Math.min(100, Math.round((week.planCompleted / week.planned) * 100))
                  : 0;

              return (
                <li
                  key={week.startDate}
                  className={`rounded-xl border bg-card p-4 shadow-sm ${
                    isCurrent ? "border-primary/30 bg-primary/5" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="text-sm font-semibold">
                      {progressText.weekLabel(weekLabel(week.startDate))}
                      {isCurrent ? (
                        <span className="ml-2 text-xs font-normal text-primary">
                          {progressText.thisWeekTitle}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {week.planned === null
                        ? progressText.noPlan
                        : progressText.planDone(week.planCompleted, week.planned)}
                      {week.freeCompleted > 0
                        ? ` · ${progressText.freeCount(week.freeCompleted)}`
                        : ""}
                    </p>
                  </div>

                  <div
                    role="img"
                    aria-label={
                      week.planned === null
                        ? progressText.noPlan
                        : progressText.barLabel(
                            week.planCompleted,
                            week.planned,
                            weekLabel(week.startDate),
                          )
                    }
                    className="mt-3 h-3 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-chart-1 transition-[width]"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * La zona del servidor no siempre es la de la persona. Si el navegador conoce
 * una zona IANA distinta, se recarga una vez con `?tz=`.
 */
function TimeZoneSync({ current }: { current: string }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    let timeZone: string | null = null;

    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
      timeZone = null;
    }

    if (!timeZone || timeZone === current || searchParams.get("tz") === timeZone) return;

    const next = new URLSearchParams(searchParams);
    next.set("tz", timeZone);
    navigate(`/progreso?${next.toString()}`, { replace: true });
  }, [current, navigate, searchParams]);

  return null;
}
