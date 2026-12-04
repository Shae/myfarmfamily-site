import { occurrences, type Series } from "./recurrence";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";

/**
 * Today's rings follow PetTodayBoardV2 + CareSlots + DashboardTodos.todayTotal.
 * A timed plan due today is one slot. An untimed plan is times-per-period slots
 * (1 to 12). Medications are kind "med" only. Harvest plans are not on these rings.
 * A log counts as done when its action is given or skipped (or omitted); snoozed does not.
 *
 * Events-done is a separate source. This module does not invent it.
 */
export const MED_KIND = "med";

export type RingPlan = {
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
};

export type RingLog = {
  planId: string;
  at: Date;
  action: string;
};

export type RingTotals = { done: number; total: number };

/** Null until the events-done count is supplied. Do not treat a missing count as zero. */
export function eventsDoneCount(): number | null {
  return null;
}

export function isMedicationKind(kind: string): boolean {
  return kind.trim().toLowerCase() === MED_KIND;
}

export function todayRings(
  plans: RingPlan[],
  logs: RingLog[],
  now: Date,
  timeZone: string,
): { care: RingTotals; meds: RingTotals } {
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
    const slots = slotsToday(plan, dayStart, dayEnd, timeZone);
    if (slots === 0) continue;
    const filled = Math.min(slots, doneLogs(plan, logs, dayStart, dayEnd, timeZone));
    bucket.total += slots;
    bucket.done += filled;
  }
  return { care, meds };
}

function slotsToday(plan: RingPlan, dayStart: Date, dayEnd: Date, timeZone: string): number {
  const timed = plan.hour != null && plan.hour >= 0;
  if (timed) return dueOnDay(plan, dayStart, dayEnd, timeZone) ? 1 : 0;
  if (!showsUntimed(plan, dayStart, dayEnd, timeZone)) return 0;
  return clampTimes(plan.timesPerPeriod);
}

function showsUntimed(plan: RingPlan, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
  const repeat = plan.repeat.trim().toLowerCase();
  const interval = Math.max(1, plan.interval || 1);
  if (repeat === "weekly" && interval <= 1) {
    if (plan.start.getTime() > dayEnd.getTime()) return false;
    if (plan.until && dayStart.getTime() > plan.until.getTime()) return false;
    return true;
  }
  return dueOnDay(plan, dayStart, dayEnd, timeZone);
}

function dueOnDay(plan: RingPlan, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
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

function doneLogs(plan: RingPlan, logs: RingLog[], dayStart: Date, dayEnd: Date, timeZone: string): number {
  const timed = plan.hour != null && plan.hour >= 0;
  const week = !timed && plan.repeat.trim().toLowerCase() === "weekly" && Math.max(1, plan.interval || 1) <= 1;
  const from = week ? weekStart(dayStart, timeZone) : dayStart;
  const to = week ? new Date(weekStart(dayStart, timeZone).getTime() + 7 * 86_400_000) : dayEnd;
  let count = 0;
  for (const log of logs) {
    if (log.planId !== plan.id) continue;
    if (!countsAsDone(log.action)) continue;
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

export function countsAsDone(action: string): boolean {
  const value = action.trim().toLowerCase();
  if (value === "snoozed" || value === "snooze") return false;
  return value === "" || value === "given" || value === "skipped" || value === "skip";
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
