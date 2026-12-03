const DEFAULT_TIME_ZONE = "America/Bogota";
const WEEK_COUNT = 8;

export type HistorySession = {
  kind: "plan" | "free";
  status: "in_progress" | "completed" | "abandoned";
  completedAt: Date | null;
  planId: string | null;
};

export type HistoryPlan = {
  id: string;
  daysPerWeek: number;
  createdAt: Date;
};

export type WeekSummary = {
  /** Lunes de la semana en la zona de la persona, formato YYYY-MM-DD. */
  startDate: string;
  endDate: string;
  planned: number | null;
  planCompleted: number;
  freeCompleted: number;
};

export type ProgressHistory = {
  timeZone: string;
  totalCompleted: number;
  totalPlan: number;
  totalFree: number;
  currentWeek: WeekSummary | null;
  weeks: WeekSummary[];
};

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });

    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return DEFAULT_TIME_ZONE;

  return isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE;
}

function localParts(date: Date, timeZone: string): { year: string; month: string; day: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)?.value ?? "1970";

  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

/** Fecha local YYYY-MM-DD en la zona de la persona. */
export function localDateKey(date: Date, timeZone: string): string {
  const { year, month, day } = localParts(date, timeZone);

  return `${year}-${month}-${day}`;
}

function toUtcDate(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);

  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
}

function fromUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(key: string, days: number): string {
  const date = toUtcDate(key);
  date.setUTCDate(date.getUTCDate() + days);

  return fromUtcDate(date);
}

/** Lunes de la semana de una fecha local; el domingo pertenece a la semana anterior. */
export function mondayOf(key: string): string {
  const day = toUtcDate(key).getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;

  return addDays(key, offset);
}

export function weekKeysFor(now: Date, timeZone: string, count = WEEK_COUNT): string[] {
  const currentMonday = mondayOf(localDateKey(now, timeZone));

  return Array.from({ length: count }, (_, index) => addDays(currentMonday, -7 * index)).reverse();
}

function planAtWeekEnd(
  plans: readonly HistoryPlan[],
  weekEnd: string,
  timeZone: string,
): HistoryPlan | null {
  return (
    [...plans]
      .filter((plan) => localDateKey(plan.createdAt, timeZone) <= weekEnd)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null
  );
}

/**
 * Agrega sesiones completadas por semana local. La semana empieza el lunes a
 * las 00:00 de la zona de la persona. Las planificadas salen del plan vigente
 * al cierre de cada semana; una sesión descartada o en curso no cuenta.
 */
export function buildProgressHistory(input: {
  sessions: readonly HistorySession[];
  plans: readonly HistoryPlan[];
  now: Date;
  timeZone?: string | null;
  weeks?: number;
}): ProgressHistory {
  const timeZone = resolveTimeZone(input.timeZone);
  const count = input.weeks ?? WEEK_COUNT;
  const weekKeys = weekKeysFor(input.now, timeZone, count);
  const weekSet = new Set(weekKeys);
  const counts = new Map<string, { plan: number; free: number }>();

  for (const session of input.sessions) {
    if (session.status !== "completed" || !session.completedAt) continue;

    const weekKey = mondayOf(localDateKey(session.completedAt, timeZone));

    if (!weekSet.has(weekKey)) continue;

    const bucket = counts.get(weekKey) ?? { plan: 0, free: 0 };

    if (session.kind === "plan") bucket.plan += 1;
    else bucket.free += 1;
    counts.set(weekKey, bucket);
  }

  const weeks: WeekSummary[] = weekKeys.map((startDate) => {
    const endDate = addDays(startDate, 6);
    const plan = planAtWeekEnd(input.plans, endDate, timeZone);
    const bucket = counts.get(startDate) ?? { plan: 0, free: 0 };

    return {
      startDate,
      endDate,
      planned: plan?.daysPerWeek ?? null,
      planCompleted: bucket.plan,
      freeCompleted: bucket.free,
    };
  });

  const completed = input.sessions.filter(
    (session) => session.status === "completed" && session.completedAt,
  );

  return {
    timeZone,
    totalCompleted: completed.length,
    totalPlan: completed.filter((session) => session.kind === "plan").length,
    totalFree: completed.filter((session) => session.kind === "free").length,
    currentWeek: weeks.at(-1) ?? null,
    weeks,
  };
}

/** Formatea una fecha YYYY-MM-DD sin desplazarla por zona horaria. */
export function weekLabel(startDate: string, locale = "es"): string {
  const [year, month, day] = startDate.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));

  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}
