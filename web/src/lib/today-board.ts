import { occurrences, type Series } from "./recurrence";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";

/**
 * Animal-list marks until the pet page reads dashboard_today.
 * The dashboard dials do not use this count.
 * A timed plan due today is one slot. An untimed plan is times-per-period slots
 * (1 to 12). Medications are kind "med" or CarePlan.KIND_MED "medication".
 * Harvest plans are not on these dials.
 * A log counts as done when its action is given or skipped (or omitted); snoozed does not.
 */
export const MED_KIND = "med";
/** CarePlan.KIND_MED. The web also keeps the short "med" kind. */
export const MED_KIND_FULL = "medication";

/**
 * Chores.isMine: unassigned is mine. Otherwise assignee_id or assignee_kid_key_id must be me.
 * Events are never passed through this filter.
 */
export function planIsMine(
  plan: { assigneeId?: string | null; kidKeyId?: string | null },
  userId: string | null | undefined,
): boolean {
  const me = (userId ?? "").trim().toLowerCase();
  if (!me) return false;
  const user = (plan.assigneeId ?? "").trim().toLowerCase();
  const kid = (plan.kidKeyId ?? "").trim().toLowerCase();
  if (!user && !kid) return true;
  return user === me || kid === me;
}

export type DialPlan = {
  id: string;
  kind: string;
  hour: number | null;
  repeat: string;
  interval: number;
  weekdays: number;
  until: Date | null;
  start: Date;
  timesPerPeriod: number;
  petActive: boolean;
  /** "skip" drops a missed window. Anything else still counts it, the phone's still-do default. */
  ifMissed?: "still" | "skip";
};

export type DialLog = {
  planId: string;
  at: Date;
  action: string;
  review?: string | null;
};

export type DialTotals = { done: number; total: number };

/** Null until the events-done count is supplied. Do not treat a missing count as zero. */
export function eventsDoneCount(): number | null {
  return null;
}

export function isMedicationKind(kind: string): boolean {
  const key = kind.trim().toLowerCase();
  return key === MED_KIND || key === MED_KIND_FULL;
}

/** Animal list marks until the pet page reads dashboard_today. The dashboard dials do not use this. */
export function todayDials(
  plans: DialPlan[],
  logs: DialLog[],
  now: Date,
  timeZone: string,
): { care: DialTotals; meds: DialTotals } {
  const parts = zonedParts(now, timeZone);
  const dayStart = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  const dayEnd = addCalendarDays(dayStart, 1, timeZone);
  const care = { done: 0, total: 0 };
  const meds = { done: 0, total: 0 };
  for (const plan of plans) {
    if (!plan.petActive) continue;
    const kind = plan.kind.trim().toLowerCase();
    if (kind === "harvest" || kind === "") continue;
    const bucket = isMedicationKind(kind) ? meds : care;
    const slots = slotsToday(plan, dayStart, dayEnd, timeZone, logs);
    if (slots === 0) continue;
    const filled = Math.min(slots, doneLogs(plan, logs, dayStart, dayEnd, timeZone));
    bucket.total += slots;
    bucket.done += filled;
  }
  return { care, meds };
}

/** @deprecated Use DialPlan. Kept so older callers keep compiling. */
export type RingPlan = DialPlan;
/** @deprecated Use DialLog. */
export type RingLog = DialLog;
/** @deprecated Use DialTotals. */
export type RingTotals = DialTotals;
/** @deprecated Use todayDials. */
export const todayRings = todayDials;

function slotsToday(plan: DialPlan, dayStart: Date, dayEnd: Date, timeZone: string, logs: DialLog[]): number {
  const timed = plan.hour != null && plan.hour >= 0;
  if (timed) {
    if (dueOnDay(plan, dayStart, dayEnd, timeZone)) return 1;
    return missedCarry(plan, dayStart, timeZone, logs) ? 1 : 0;
  }
  if (weekPeriod(plan)) {
    if (!showsUntimed(plan, dayStart, dayEnd, timeZone)) return 0;
    // Earlier days of the week are "This week", not the dial for today. The last day is the main row.
    if (zonedParts(dayStart, timeZone).weekday !== 0) return 0;
    return clampTimes(plan.timesPerPeriod);
  }
  if (!showsUntimed(plan, dayStart, dayEnd, timeZone)) return 0;
  return clampTimes(plan.timesPerPeriod);
}

function weekPeriod(plan: DialPlan): boolean {
  return plan.repeat.trim().toLowerCase() === "weekly" && Math.max(1, plan.interval || 1) <= 1;
}

/** A long-interval miss that is still due counts on today's dial. A due day in the next week does not. */
function missedCarry(plan: DialPlan, dayStart: Date, timeZone: string, logs: DialLog[]): boolean {
  const repeat = plan.repeat.trim().toLowerCase();
  const interval = Math.max(1, plan.interval || 1);
  const long = interval > 1 || repeat === "monthly" || repeat === "yearly";
  if (!long || plan.ifMissed === "skip") return false;
  const lookback = addCalendarDays(dayStart, -400, timeZone);
  const series: Series = {
    start: plan.start,
    repeat: plan.repeat || "daily",
    interval,
    weekdays: plan.weekdays || 0,
    until: plan.until,
    timeZone,
  };
  const hits = occurrences(series, lookback, dayStart, 400).filter((at) => at.getTime() < dayStart.getTime());
  const last = hits.at(-1);
  if (!last) return false;
  return !logs.some(
    (log) =>
      log.planId === plan.id &&
      countsAsDone(log.action, log.review) &&
      log.at.getTime() >= last.getTime() &&
      log.at.getTime() < dayStart.getTime(),
  );
}

function showsUntimed(plan: DialPlan, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
  const repeat = plan.repeat.trim().toLowerCase();
  const interval = Math.max(1, plan.interval || 1);
  if (repeat === "weekly" && interval <= 1) {
    if (plan.start.getTime() > dayEnd.getTime()) return false;
    if (plan.until && dayStart.getTime() > plan.until.getTime()) return false;
    return true;
  }
  return dueOnDay(plan, dayStart, dayEnd, timeZone);
}

function dueOnDay(plan: DialPlan, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
  const series: Series = {
    start: plan.start,
    repeat: plan.repeat || "daily",
    interval: plan.interval || 1,
    weekdays: plan.weekdays || 0,
    until: plan.until,
    timeZone,
  };
  return occurrences(series, dayStart, dayEnd, 4).length > 0;
}

function doneLogs(plan: DialPlan, logs: DialLog[], dayStart: Date, dayEnd: Date, timeZone: string): number {
  const timed = plan.hour != null && plan.hour >= 0;
  const week = !timed && plan.repeat.trim().toLowerCase() === "weekly" && Math.max(1, plan.interval || 1) <= 1;
  const from = week ? weekStart(dayStart, timeZone) : dayStart;
  const to = week ? new Date(weekStart(dayStart, timeZone).getTime() + 7 * 86_400_000) : dayEnd;
  let count = 0;
  for (const log of logs) {
    if (log.planId !== plan.id) continue;
    if (!countsAsDone(log.action, log.review)) continue;
    if (log.at.getTime() >= from.getTime() && log.at.getTime() < to.getTime()) count += 1;
  }
  return count;
}

function weekStart(dayStart: Date, timeZone: string): Date {
  const parts = zonedParts(dayStart, timeZone);
  const mondayIndex = parts.weekday === 0 ? 6 : parts.weekday - 1;
  return zonedTimeToUtc(parts.year, parts.month, parts.day - mondayIndex, 0, 0, timeZone);
}

export function clampTimes(times: number): number {
  const value = Number.isFinite(times) && times > 0 ? Math.floor(times) : 1;
  return Math.max(1, Math.min(12, value));
}

/** Chores.countsAsDone: given or skipped, and not sent back for redo. */
export function countsAsDone(action: string, reviewStatus?: string | null): boolean {
  const value = action.trim().toLowerCase();
  if (value !== "given" && value !== "skipped" && value !== "skip") return false;
  return (reviewStatus ?? "").trim().toLowerCase() !== "redo";
}

/** Open keys, same filter as DashboardRepository.openSeatCounts. Family keys only on a Family plan. */
export function openSeatCounts(
  familyPlan: boolean,
  counts: { family: number; vet: number; sitter: number; general: number },
): { kind: "family" | "vet" | "sitter" | "general"; available: number }[] {
  const order = ["family", "vet", "sitter", "general"] as const;
  return order.flatMap((kind) => {
    const available = counts[kind];
    if (available <= 0) return [];
    if (kind === "family" && !familyPlan) return [];
    return [{ kind, available }];
  });
}
