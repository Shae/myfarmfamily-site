import { occurrences, repeatLabel, type Series } from "./recurrence";
import { parseRrule } from "./rrule";
import { zonedParts, zonedTimeToUtc } from "./time";
import type { CalendarEventRow, CarePlanRow, PetRow } from "./types";

export type AgendaItem = {
  id: string;
  at: Date;
  title: string;
  detail: string;
  color: string;
  source: "event" | "care";
  petId: string | null;
  planId: string | null;
  kind: string;
  allDay: boolean;
  /** The event or care plan this row came from. */
  sourceId?: string;
};

const EVENT_COLOR = "var(--mff-leaf)";
const CARE_COLOR = "var(--mff-warn)";

export function monthRange(anchor: Date, timeZone: string): { from: Date; to: Date; label: string } {
  const parts = zonedParts(anchor, timeZone);
  const from = zonedTimeToUtc(parts.year, parts.month, 1, 0, 0, timeZone);
  const nextMonth = parts.month === 12 ? 1 : parts.month + 1;
  const nextYear = parts.month === 12 ? parts.year + 1 : parts.year;
  const to = zonedTimeToUtc(nextYear, nextMonth, 1, 0, 0, timeZone);
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "long",
    year: "numeric",
  }).format(from);
  return { from, to, label };
}

export function shiftMonth(anchor: Date, delta: number, timeZone: string): Date {
  const parts = zonedParts(anchor, timeZone);
  return zonedTimeToUtc(parts.year, parts.month + delta, 1, 12, 0, timeZone);
}

export function itemsForRange(
  events: CalendarEventRow[],
  plans: CarePlanRow[],
  pets: PetRow[],
  from: Date,
  to: Date,
): AgendaItem[] {
  const names = new Map(pets.map((pet) => [pet.id, pet.name]));
  const items: AgendaItem[] = [];
  for (const event of events) {
    if (event.deleted_at) continue;
    const parsed = parseRrule(event.rrule);
    const series: Series = {
      start: new Date(event.starts_at),
      repeat: parsed.repeat,
      interval: parsed.interval,
      weekdays: parsed.weekdays,
      until: parsed.until,
      timeZone: event.time_zone || "UTC",
    };
    if (!event.rrule.trim()) series.repeat = "none";
    for (const at of occurrences(series, from, to, 40)) {
      items.push({
        id: `${event.id}-${at.toISOString()}`,
        at,
        title: event.summary || "Event",
        detail: event.location || event.event_type || "Event",
        color: safeColor(event.color) || EVENT_COLOR,
        source: "event",
        sourceId: event.id,
        petId: null,
        planId: null,
        kind: event.event_type || "event",
        allDay: event.all_day,
      });
    }
  }
  for (const plan of plans) {
    if (!plan.calendar_on) continue;
    const petName = plan.pet_id ? names.get(plan.pet_id) : null;
    const title = plan.title || plan.kind;
    const detail = [petName, repeatLabel({
      repeat: plan.repeat,
      interval: plan.repeat_interval,
      weekdays: plan.weekdays,
      afterUnit: plan.after_unit,
    })]
      .filter(Boolean)
      .join(" · ");
    if (plan.repeat.trim().toLowerCase() === "after") {
      if (!plan.first_due) continue;
      const at = careInstant(plan.first_due, plan.hour, plan.minute);
      if (at >= from && at < to) {
        items.push(careItem(plan, at, title, detail));
      }
      continue;
    }
    const series = careSeries(plan);
    for (const at of occurrences(series, from, to, 40)) {
      items.push(careItem(plan, at, title, detail));
    }
  }
  items.sort((a, b) => a.at.getTime() - b.at.getTime());
  return items;
}

function careItem(plan: CarePlanRow, at: Date, title: string, detail: string): AgendaItem {
  return {
    id: `${plan.id}-${at.toISOString()}`,
    at,
    title,
    detail,
    color: safeColor(plan.color) || CARE_COLOR,
    source: "care",
    sourceId: plan.id,
    petId: plan.pet_id,
    planId: plan.id,
    kind: plan.kind,
    allDay: !plan.timed || plan.hour == null || plan.hour < 0,
  };
}

function careSeries(plan: CarePlanRow): Series {
  const zone = browserZone();
  const seed = plan.window_start || plan.created_at.slice(0, 10);
  const start = careInstant(seed, plan.hour, plan.minute);
  return {
    start,
    repeat: plan.repeat || "daily",
    interval: plan.repeat_interval || 1,
    weekdays: plan.weekdays || 0,
    until: plan.until_at ? new Date(plan.until_at) : plan.window_end ? careInstant(plan.window_end, 23, 59) : null,
    timeZone: zone,
  };
}

function careInstant(day: string, hour: number | null, minute: number | null): Date {
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const zone = browserZone();
  if (!match) return new Date(day);
  const timed = hour != null && hour >= 0;
  return zonedTimeToUtc(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    timed ? hour : 0,
    timed ? minute ?? 0 : 0,
    zone,
  );
}

function browserZone(): string {
  if (typeof Intl === "undefined") return "UTC";
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function safeColor(value: string): string | null {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : null;
}

export function dayKey(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}
