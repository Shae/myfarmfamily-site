import { isMyFarm, type KeyOption } from "./key-session";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";
import type { AgendaItem } from "./schedule";

export type CalendarMode = "agenda" | "day" | "week" | "month";

export type DisplayFilter = {
  events: boolean;
  care: boolean;
  meds: boolean;
  harvest: boolean;
};

export const DISPLAY_DEFAULT: DisplayFilter = { events: true, care: true, meds: true, harvest: true };

const DISPLAY_KEYS = {
  events: "calendar.showEvents",
  care: "calendar.showCare",
  meds: "calendar.showMeds",
  harvest: "calendar.showHarvest",
} as const;

export function readDisplayFilter(store: Pick<Storage, "getItem"> | null | undefined): DisplayFilter {
  if (!store) return { ...DISPLAY_DEFAULT };
  return {
    events: store.getItem(DISPLAY_KEYS.events) !== "0",
    care: store.getItem(DISPLAY_KEYS.care) !== "0",
    meds: store.getItem(DISPLAY_KEYS.meds) !== "0",
    harvest: store.getItem(DISPLAY_KEYS.harvest) !== "0",
  };
}

export function writeDisplayFilter(store: Pick<Storage, "setItem">, filter: DisplayFilter): void {
  store.setItem(DISPLAY_KEYS.events, filter.events ? "1" : "0");
  store.setItem(DISPLAY_KEYS.care, filter.care ? "1" : "0");
  store.setItem(DISPLAY_KEYS.meds, filter.meds ? "1" : "0");
  store.setItem(DISPLAY_KEYS.harvest, filter.harvest ? "1" : "0");
}

export function eventWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  const scopes = input.key.scopes;
  if (scopes && ("events.write" in scopes || "events_write" in scopes)) {
    return scopes["events.write"] !== false && scopes.events_write !== false;
  }
  return input.key.kind.trim().toLowerCase() === "family";
}

export function itemMatchesDisplay(item: AgendaItem, filter: DisplayFilter): boolean {
  if (item.source === "event") return filter.events;
  const kind = item.kind.trim().toLowerCase();
  if (kind === "med" || kind === "medication" || kind === "meds") return filter.meds;
  if (kind === "harvest") return filter.harvest;
  return filter.care;
}

export function dayRange(anchor: Date, timeZone: string): { from: Date; to: Date; label: string } {
  const parts = zonedParts(anchor, timeZone);
  const from = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  const to = addCalendarDays(from, 1, timeZone);
  const label = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long", month: "long", day: "numeric" }).format(from);
  return { from, to, label };
}

export function weekRange(anchor: Date, timeZone: string): { from: Date; to: Date; label: string } {
  const parts = zonedParts(anchor, timeZone);
  const start = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  const from = addCalendarDays(start, -parts.weekday, timeZone);
  const to = addCalendarDays(from, 7, timeZone);
  const label = new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric" }).format(from);
  return { from, to, label };
}

export function agendaRange(now: Date, timeZone: string): { from: Date; to: Date; label: string } {
  const parts = zonedParts(now, timeZone);
  const from = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  const to = addCalendarDays(from, 7, timeZone);
  return { from, to, label: "Agenda" };
}

export function shiftByDays(anchor: Date, days: number, timeZone: string): Date {
  return addCalendarDays(anchor, days, timeZone);
}

export const EVENT_TYPES = [
  { value: "Appointment", label: "Appointment" },
  { value: "Birthday", label: "Birthday" },
  { value: "Vaccination", label: "Vaccination" },
  { value: "Grooming", label: "Grooming" },
];

export const REPEAT_OPTIONS = [
  { value: "none", label: "Once" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];
