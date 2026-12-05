/**
 * Pet page Today board. Ports CareSlots.java and PetTodayBoardV2.java at app 19ab78ea.
 * Today's Progress circles are dials.
 */

import { missedLogId } from "./care-log";
import { occurrences, type Series } from "./recurrence";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";
import { clampTimes, countsAsDone, isMedicationKind } from "./today-board";

export const SKIP = "skip";
export const STILL = "still";
export const MISSED = "missed";

export type PetTodayPlan = {
  id: string;
  kind: string;
  title: string;
  hour: number | null;
  minute: number | null;
  timed?: boolean;
  repeat: string;
  interval: number;
  weekdays: number;
  until: Date | null;
  start: Date;
  timesPerPeriod: number;
  ifMissed?: string | null;
  areaId?: string | null;
  plantingId?: string | null;
};

export type PetTodayLog = {
  id: string;
  planId?: string | null;
  kind: string;
  action?: string | null;
  at: Date;
  dueAt?: string | null;
  review?: string | null;
  who?: string | null;
};

export type PetTodaySlot = {
  planId: string;
  kind: string;
  title: string;
  dueAt: string;
  done: boolean;
  overdue: boolean;
  overdueDays: number;
  logId: string | null;
  who: string;
  whenMillis: number;
  checks: number;
  missedLogId: string | null;
};

export type PetTodayRow = {
  kind: string;
  title: string;
  slots: PetTodaySlot[];
};

export type PetTodayBoard = {
  rows: PetTodayRow[];
  done: number;
  total: number;
  streak: number;
};

const OVERDUE_LOOKBACK_DAYS = 400;
const STREAK_LOOKBACK_DAYS = 60;
const DAY_MS = 86_400_000;

export function ifMissedRule(plan: PetTodayPlan): "skip" | "still" | "missed" {
  if ((plan.plantingId ?? "").trim() || (plan.areaId ?? "").trim()) {
    const repeat = plan.repeat.trim().toLowerCase();
    const n = Math.max(1, plan.interval || 1);
    return repeat === "daily" && n === 1 ? SKIP : STILL;
  }
  const own = (plan.ifMissed ?? "").trim().toLowerCase();
  if (own === SKIP || own === STILL || own === MISSED) return own;
  return defaultIfMissed(plan.kind, plan.repeat, plan.interval);
}

export function defaultIfMissed(kind: string, repeat: string, interval: number): "skip" | "still" | "missed" {
  const k = kind.trim().toLowerCase();
  if (k === "med" || isMedicationKind(k)) return MISSED;
  if (k === "feed" || k === "water") return SKIP;
  return longInterval(repeat, interval) ? STILL : SKIP;
}

/** Once, weekly, monthly, yearly, after, or every 2+ days. Daily n=1 is not long. */
export function longInterval(repeat: string, interval: number): boolean {
  const r = repeat.trim().toLowerCase();
  return r === "none" || r === "" || r === "weekly" || r === "monthly" || r === "yearly" || r === "after" || (r === "daily" && Math.max(1, interval || 1) > 1);
}

export function stillDo(plan: PetTodayPlan): boolean {
  return ifMissedRule(plan) === STILL;
}

export function planIsTimed(plan: PetTodayPlan): boolean {
  if (plan.timed === false) return false;
  return plan.hour != null && plan.hour >= 0;
}

export function weekPeriod(plan: PetTodayPlan): boolean {
  if (planIsTimed(plan)) return false;
  return plan.repeat.trim().toLowerCase() === "weekly" && Math.max(1, plan.interval || 1) <= 1;
}

export function todayHeaderText(done: number, total: number): string {
  if (total <= 0) return "Nothing due today";
  return `${done} of ${total} done`;
}

export function streakLabel(streak: number): string {
  if (streak <= 0) return "";
  return `${streak} day streak`;
}

export function overdueLabel(overdueDays: number, dueAt: string, timeZone: string): string {
  if (overdueDays >= 2) return `Overdue by ${overdueDays} days`;
  if (overdueDays === 1) return "Overdue by 1 day";
  const time = clockOf(dueAt, timeZone);
  return time ? `Overdue · ${time}` : "Overdue";
}

export function firstOpenSlot(board: PetTodayBoard, kind: string): PetTodaySlot | null {
  const key = kind.trim().toLowerCase();
  const row = board.rows.find((item) => item.kind === key);
  return row?.slots.find((slot) => !slot.done) ?? null;
}

export function fillCounts(count: number, slots: number): number[] {
  const n = clampTimes(slots);
  const logs = Math.max(0, count);
  const out = Array.from({ length: n }, (_, i) => (i < logs ? 1 : 0));
  if (logs > n) out[n - 1] += logs - n;
  return out;
}

export function buildPetToday(
  plans: PetTodayPlan[],
  logs: PetTodayLog[],
  now: Date,
  timeZone: string,
): PetTodayBoard {
  const dayStart = startOfDay(now, timeZone);
  const rows = rowsFor(plans, logs, dayStart, now, timeZone, true);
  const { done, total } = score(rows);
  return { rows, done, total, streak: streakDays(plans, logs, dayStart, now, timeZone) };
}

function streakDays(
  plans: PetTodayPlan[],
  logs: PetTodayLog[],
  today: Date,
  now: Date,
  timeZone: string,
): number {
  let streak = 0;
  let day = today;
  for (let back = 0; back < STREAK_LOOKBACK_DAYS; back += 1) {
    const rows = rowsFor(plans, logs, day, now, timeZone, false);
    const { done, total } = score(rows);
    if (total > 0) {
      if (done === total) streak += 1;
      else if (back > 0) break;
    }
    day = addCalendarDays(day, -1, timeZone);
  }
  return streak;
}

function rowsFor(
  plans: PetTodayPlan[],
  logs: PetTodayLog[],
  dayStart: Date,
  now: Date,
  timeZone: string,
  includeOverdue: boolean,
): PetTodayRow[] {
  const grouped = new Map<string, PetTodayRow>();
  const dayEnd = addCalendarDays(dayStart, 1, timeZone);
  const viewingToday = startOfDay(now, timeZone).getTime() === dayStart.getTime();

  for (const plan of plans) {
    const kind = plan.kind.trim().toLowerCase();
    if (!kind || kind === "harvest") continue;
    const untimed = !planIsTimed(plan);
    const dueToday = untimed ? showsUntimed(plan, dayStart, dayEnd, timeZone) : dueOnDay(plan, dayStart, dayEnd, timeZone);
    const long = longInterval(plan.repeat, plan.interval);
    let lastOverdueDay: Date | null = null;
    if (!dueToday) {
      if (!includeOverdue || !long || !stillDo(plan)) continue;
      lastOverdueDay = lastDueDayBefore(plan, dayStart, timeZone);
      if (!lastOverdueDay) continue;
      const lastDue = dueMillisForDay(plan, lastOverdueDay, timeZone);
      if (completedBeforeDay(logs, plan, lastDue, dayStart)) continue;
    }

    const title = (plan.title || kind).trim();
    const key = kind;
    let row = grouped.get(key);
    if (!row) {
      row = { kind, title, slots: [] };
      grouped.set(key, row);
    } else if (!row.title) row.title = title;

    if (dueToday && untimed) {
      const period = weekPeriod(plan)
        ? weekBounds(dayStart, timeZone)
        : { from: dayStart, to: dayEnd };
      const inPeriod = matchingPeriod(logs, plan, period.from, period.to);
      const slots = clampTimes(plan.timesPerPeriod);
      const counts = fillCounts(inPeriod.length, slots);
      const slotDue = dueMillisForDay(plan, dayStart, timeZone);
      for (let i = 0; i < slots; i += 1) {
        const filledBy = i < inPeriod.length ? (i === slots - 1 ? inPeriod[inPeriod.length - 1] : inPeriod[i]) : null;
        row.slots.push(
          makeSlot(plan, row.title, slotDue, counts[i] > 0, false, 0, filledBy, counts[i], logs),
        );
      }
      continue;
    }

    if (dueToday) {
      const due = dueMillisForDay(plan, dayStart, timeZone);
      const hits = matchingDay(logs, plan, dayStart, dayEnd);
      const done = hits.length > 0;
      const overdue = !done && due.getTime() > 0 && due.getTime() < now.getTime() && viewingToday;
      row.slots.push(makeSlot(plan, row.title, due, done, overdue, 0, hits.at(-1) ?? null, hits.length, logs));
      continue;
    }

    if (lastOverdueDay) {
      const due = dueMillisForDay(plan, lastOverdueDay, timeZone);
      const hits = matchingAfterDue(logs, plan, due, dayStart);
      const done = hits.length > 0;
      const overdueDays = done ? 0 : Math.max(1, Math.round((dayStart.getTime() - lastOverdueDay.getTime()) / DAY_MS));
      row.slots.push(makeSlot(plan, row.title, due, done, !done, overdueDays, hits.at(-1) ?? null, hits.length, logs));
    }
  }

  return [...grouped.values()]
    .filter((row) => row.slots.length > 0)
    .map((row) => ({ ...row, slots: latestMissOnly(row.slots, plans, now) }));
}

function latestMissOnly(slots: PetTodaySlot[], plans: PetTodayPlan[], now: Date): PetTodaySlot[] {
  let keep = -1;
  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i];
    if (!slot.overdue) continue;
    const plan = plans.find((item) => item.id === slot.planId);
    if (slot.overdueDays === 0 && plan && !stillDo(plan) && laterStarted(slots, slot, now)) continue;
    if (keep < 0 || new Date(slot.dueAt).getTime() > new Date(slots[keep].dueAt).getTime()) keep = i;
  }
  return slots.map((slot, i) => (slot.overdue && i !== keep ? { ...slot, overdue: false, overdueDays: 0 } : slot));
}

function laterStarted(slots: PetTodaySlot[], slot: PetTodaySlot, now: Date): boolean {
  const due = new Date(slot.dueAt).getTime();
  return slots.some((other) => other !== slot && other.overdueDays === 0 && new Date(other.dueAt).getTime() > due && new Date(other.dueAt).getTime() <= now.getTime());
}

function makeSlot(
  plan: PetTodayPlan,
  title: string,
  due: Date,
  done: boolean,
  overdue: boolean,
  overdueDays: number,
  filledBy: PetTodayLog | null,
  checks: number,
  logs: PetTodayLog[],
): PetTodaySlot {
  const dueAt = due.toISOString();
  return {
    planId: plan.id,
    kind: plan.kind,
    title,
    dueAt,
    done,
    overdue,
    overdueDays,
    logId: filledBy?.id ?? null,
    who: (filledBy?.who ?? "").trim(),
    whenMillis: filledBy?.at.getTime() ?? 0,
    checks: Math.max(0, checks),
    missedLogId: missedLogId(
      logs.map((log) => ({ id: log.id, planId: log.planId, dueAt: log.dueAt, action: log.action })),
      plan.id,
      dueAt,
    ),
  };
}

function score(rows: PetTodayRow[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const row of rows) {
    for (const slot of row.slots) {
      total += 1;
      if (slot.checks > 0) done += 1;
    }
  }
  return { done, total };
}

function matchingPeriod(logs: PetTodayLog[], plan: PetTodayPlan, from: Date, to: Date): PetTodayLog[] {
  return logs
    .filter((log) => log.planId === plan.id && countsAsDone(log.action ?? "", log.review) && log.at.getTime() >= from.getTime() && log.at.getTime() < to.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

function matchingDay(logs: PetTodayLog[], plan: PetTodayPlan, from: Date, to: Date): PetTodayLog[] {
  return matchingPeriod(logs, plan, from, to);
}

function matchingAfterDue(logs: PetTodayLog[], plan: PetTodayPlan, due: Date, dayStart: Date): PetTodayLog[] {
  return logs
    .filter((log) => log.planId === plan.id && countsAsDone(log.action ?? "", log.review) && log.at.getTime() >= due.getTime() && log.at.getTime() < dayStart.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

function completedBeforeDay(logs: PetTodayLog[], plan: PetTodayPlan, lastDue: Date, dayStart: Date): boolean {
  return logs.some(
    (log) =>
      log.planId === plan.id &&
      countsAsDone(log.action ?? "", log.review) &&
      log.at.getTime() >= lastDue.getTime() &&
      log.at.getTime() < dayStart.getTime(),
  );
}

function lastDueDayBefore(plan: PetTodayPlan, dayStart: Date, timeZone: string): Date | null {
  let day = addCalendarDays(dayStart, -1, timeZone);
  const minDay = startOfDay(plan.start, timeZone);
  for (let back = 0; back < OVERDUE_LOOKBACK_DAYS; back += 1) {
    if (day.getTime() < minDay.getTime()) break;
    const end = addCalendarDays(day, 1, timeZone);
    if (dueOnDay(plan, day, end, timeZone)) return day;
    day = addCalendarDays(day, -1, timeZone);
  }
  return null;
}

function showsUntimed(plan: PetTodayPlan, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
  if (weekPeriod(plan)) {
    if (plan.start.getTime() > dayEnd.getTime()) return false;
    if (plan.until && dayStart.getTime() > plan.until.getTime()) return false;
    return true;
  }
  return dueOnDay(plan, dayStart, dayEnd, timeZone);
}

function dueOnDay(plan: PetTodayPlan, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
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

function dueMillisForDay(plan: PetTodayPlan, dayStart: Date, timeZone: string): Date {
  const parts = zonedParts(dayStart, timeZone);
  const hour = planIsTimed(plan) ? (plan.hour ?? 0) : 0;
  const minute = plan.minute != null && plan.minute >= 0 ? plan.minute : 0;
  return zonedTimeToUtc(parts.year, parts.month, parts.day, hour, minute, timeZone);
}

function startOfDay(now: Date, timeZone: string): Date {
  const parts = zonedParts(now, timeZone);
  return zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
}

function weekBounds(dayStart: Date, timeZone: string): { from: Date; to: Date } {
  const parts = zonedParts(dayStart, timeZone);
  const mondayIndex = parts.weekday === 0 ? 6 : parts.weekday - 1;
  const from = zonedTimeToUtc(parts.year, parts.month, parts.day - mondayIndex, 0, 0, timeZone);
  return { from, to: new Date(from.getTime() + 7 * DAY_MS) };
}

function clockOf(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(date);
}
