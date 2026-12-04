import { addCalendarDays, addCalendarMonths, dayNumber, zonedParts, zonedTimeToUtc } from "./time";

/** Monday = bit 0 … Sunday = bit 6. Same as the Android Recurrence.DAY_BITS. */
export const DAY_BITS = [1, 2, 4, 8, 16, 32, 64] as const;
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type Series = {
  start: Date;
  repeat: string;
  interval: number;
  weekdays: number;
  until?: Date | null;
  timeZone: string;
};

export function repeats(kind: string): boolean {
  const value = kind.trim().toLowerCase();
  return value !== "" && value !== "none" && value !== "after";
}

export function weekdayBit(jsSunday0: number): number {
  const index = jsSunday0 === 0 ? 6 : jsSunday0 - 1;
  return DAY_BITS[index] ?? 1;
}

export function weekdayNames(mask: number): string {
  const names: string[] = [];
  for (let i = 0; i < DAY_BITS.length; i += 1) {
    if ((mask & DAY_BITS[i]) !== 0) names.push(DAY_NAMES[i]);
  }
  return names.join(", ");
}

export function repeatLabel(input: {
  repeat: string;
  interval: number;
  weekdays: number;
  afterUnit?: string | null;
}): string {
  const kind = input.repeat.trim().toLowerCase();
  const every = Math.max(1, input.interval || 1);
  if (kind === "after") {
    const unit = (input.afterUnit || "day").toLowerCase();
    const word = unit.startsWith("week") ? "week" : unit.startsWith("month") ? "month" : "day";
    const plural = every === 1 ? word : `${word}s`;
    return every === 1 ? "After it's done" : `Every ${every} ${plural} after it's done`;
  }
  if (!repeats(kind)) return "Once";
  if (kind === "daily") return every === 1 ? "Every day" : `Every ${every} days`;
  if (kind === "weekly") {
    const days = weekdayNames(input.weekdays);
    if (every === 1) return days ? `Weekly on ${days}` : "Weekly";
    return days ? `Every ${every} weeks on ${days}` : `Every ${every} weeks`;
  }
  if (kind === "monthly") return every === 1 ? "Monthly" : `Every ${every} months`;
  if (kind === "yearly") return every === 1 ? "Yearly" : `Every ${every} years`;
  return "Custom repeat";
}

function exclusiveEnd(series: Series, to: Date): number {
  if (!series.until) return to.getTime();
  return Math.min(to.getTime(), series.until.getTime() + 86_400_000);
}

/**
 * Occurrences in [from, to). Matches the Android subset: daily, weekly
 * (weekday bitmask), monthly, yearly. UNTIL includes that calendar day,
 * the same way Recurrence adds one day to untilMillis.
 */
export function occurrences(series: Series, from: Date, to: Date, cap: number): Date[] {
  if (cap < 1 || from.getTime() >= to.getTime()) return [];
  const kind = series.repeat.trim().toLowerCase();
  const end = exclusiveEnd(series, to);
  if (!repeats(kind)) {
    const start = series.start.getTime();
    if (start >= from.getTime() && start < end) return [series.start];
    return [];
  }
  if (kind === "weekly") return expandWeekly(series, from, end, cap);
  return expandStepped(series, kind, from, end, cap);
}

function expandStepped(series: Series, kind: string, from: Date, end: number, cap: number): Date[] {
  const zone = series.timeZone;
  const interval = Math.max(1, series.interval || 1);
  const seed = zonedParts(series.start, zone);
  let cursor = series.start;
  const out: Date[] = [];
  let guard = 0;
  while (guard < 80 && cursor.getTime() + roughStep(kind, interval) < from.getTime()) {
    cursor = step(cursor, kind, interval, zone, seed.day);
    guard += 1;
  }
  guard = 0;
  while (guard < 2500 && out.length < cap) {
    const time = cursor.getTime();
    if (time >= end) break;
    if (time >= from.getTime() && time >= series.start.getTime()) out.push(cursor);
    const next = step(cursor, kind, interval, zone, seed.day);
    if (next.getTime() <= time) break;
    cursor = next;
    guard += 1;
  }
  return out;
}

function step(cursor: Date, kind: string, interval: number, zone: string, seedDay: number): Date {
  if (kind === "monthly") return addCalendarMonths(cursor, interval, zone, seedDay);
  if (kind === "yearly") return addCalendarMonths(cursor, interval * 12, zone, seedDay);
  return addCalendarDays(cursor, interval, zone);
}

function roughStep(kind: string, interval: number): number {
  if (kind === "monthly") return interval * 28 * 86_400_000;
  if (kind === "yearly") return interval * 365 * 86_400_000;
  return interval * 86_400_000;
}

function expandWeekly(series: Series, from: Date, end: number, cap: number): Date[] {
  const zone = series.timeZone;
  const interval = Math.max(1, series.interval || 1);
  const seed = zonedParts(series.start, zone);
  let mask = series.weekdays;
  if (mask === 0) mask = weekdayBit(seed.weekday);
  const startDay = dayNumber(series.start, zone);
  const fromDay = dayNumber(from, zone);
  let day = Math.max(startDay, fromDay - 7);
  const startMonday = mondayNumber(startDay);
  const out: Date[] = [];
  let guard = 0;
  while (guard < 800 && out.length < cap) {
    if (day * 86_400_000 >= end && zonedTimeToUtcFromDay(day, 0, 0, zone).getTime() >= end) break;
    if (day >= startDay && day >= fromDay) {
      const noon = zonedTimeToUtcFromDay(day, 12, 0, zone);
      const bit = weekdayBit(zonedParts(noon, zone).weekday);
      if ((mask & bit) !== 0) {
        const weeks = Math.floor((mondayNumber(day) - startMonday) / 7);
        if (weeks % interval === 0) {
          const at = zonedTimeToUtcFromDay(day, seed.hour, seed.minute, zone);
          if (at.getTime() >= from.getTime() && at.getTime() < end && at.getTime() >= series.start.getTime()) {
            out.push(at);
          }
        }
      }
    }
    day += 1;
    if (zonedTimeToUtcFromDay(day, 0, 0, zone).getTime() >= end && day > fromDay + 40) break;
    guard += 1;
  }
  return out;
}

function mondayNumber(day: number): number {
  const date = new Date(day * 86_400_000);
  const js = date.getUTCDay();
  const offset = js === 0 ? 6 : js - 1;
  return day - offset;
}

function zonedTimeToUtcFromDay(day: number, hour: number, minute: number, zone: string): Date {
  const date = new Date(day * 86_400_000);
  return zonedTimeToUtc(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), hour, minute, zone);
}
