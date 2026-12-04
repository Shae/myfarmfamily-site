import { animalBucket } from "./animals";
import { dayKey, itemsForRange, type AgendaItem } from "./schedule";
import { zonedParts, zonedTimeToUtc } from "./time";
import type { CalendarEventRow, CarePlanRow, PetRow } from "./types";

/** DashboardIds order, then the hidden-by-default set from DashboardLayout.defaults(). */
export const DASHBOARD_ORDER = [
  "today",
  "today_logs",
  "random_fact",
  "alerts",
  "stalls",
  "garden",
  "access",
  "locations",
  "money",
  "supplies",
  "account",
  "harvest",
  "breeding",
] as const;

export type DashboardCardId = (typeof DASHBOARD_ORDER)[number];

const HIDDEN = new Set<DashboardCardId>(["access", "harvest", "breeding"]);

export function visibleDashboardCards(): DashboardCardId[] {
  return DASHBOARD_ORDER.filter((id) => !HIDDEN.has(id));
}

/** PetProgressRingV2.centerText. Counts of 100 or more show 99. */
export function ringCenterText(done: number, total: number): string {
  const d = Math.max(0, done);
  const t = Math.max(0, total);
  if (d >= 100 || t >= 100) return "99";
  return `${d} / ${t}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(1)} ${units[index]}`;
}

export function formatMoney(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

const MED_KINDS = new Set(["medication", "med", "medicine", "dose"]);

export type LogHit = {
  id: string;
  petId: string | null;
  kind: string;
  body: string;
  at: string;
  planId: string | null;
};

export type DashInput = {
  now: Date;
  timeZone: string;
  family: boolean;
  petSlots: number;
  petUnlimited: boolean;
  pets: PetRow[];
  plans: CarePlanRow[];
  events: CalendarEventRow[];
  logs: LogHit[];
  places: { id: string; name: string }[];
  plantings: { label: string }[];
  spentCents: number;
  salesCents: number;
  supplyItems: number;
  supplyLow: number;
  supplyShopping: number;
  suppliesKnown: boolean;
  storageUsed: number | null;
  storageCapacity: number | null;
  wallet: number | null;
  fact: string | null;
};

export type AlertLine = { text: string; count: number };

export type DashModel = {
  rings: { care: [number, number]; meds: [number, number]; events: [number, number] };
  careToday: AgendaItem[];
  logs: { id: string; title: string; detail: string }[];
  fact: string | null;
  alerts: AlertLine[];
  zooTitle: string;
  stallsUsed: number;
  stallsCapacity: number | null;
  garden: { label: string; count: number }[];
  places: { id: string; name: string }[];
  money: { spent: string; sales: string; net: string } | null;
  supplies: { low: string; shopping: string } | null;
  suppliesEmpty: boolean;
  storageLabel: string | null;
  storageFraction: number;
  wallet: number | null;
};

export function buildDashboard(input: DashInput): DashModel {
  const names = new Map(input.pets.map((pet) => [pet.id, pet.name]));
  const start = dayStart(input.now, input.timeZone);
  const end = new Date(start.getTime() + 86_400_000);
  const todayItems = itemsForRange(input.events, input.plans, input.pets, start, end).filter(
    (item) => dayKey(item.at, input.timeZone) === dayKey(input.now, input.timeZone),
  );
  const loggedPlans = new Set(input.logs.map((log) => log.planId).filter((id): id is string => Boolean(id)));
  const care = todayItems.filter((item) => item.source === "care" && !MED_KINDS.has(item.kind.toLowerCase()));
  const meds = todayItems.filter((item) => item.source === "care" && MED_KINDS.has(item.kind.toLowerCase()));
  const events = todayItems.filter((item) => item.source === "event");
  const careDone = care.filter((item) => item.planId && loggedPlans.has(item.planId)).length;
  const medsDone = meds.filter((item) => item.planId && loggedPlans.has(item.planId)).length;

  const overdue = new Map<string, AlertLine>();
  for (const item of [...care, ...meds]) {
    if (item.at.getTime() > input.now.getTime()) continue;
    if (item.planId && loggedPlans.has(item.planId)) continue;
    const pet = item.petId ? names.get(item.petId) : "";
    const text = pet ? `${pet}'s ${item.title} is overdue` : `${item.title} is overdue`;
    const prev = overdue.get(text);
    if (prev) prev.count += 1;
    else overdue.set(text, { text, count: 1 });
  }

  const active = input.pets.filter((pet) => animalBucket(pet) === "active");
  const garden = new Map<string, number>();
  for (const planting of input.plantings) {
    const label = planting.label.trim() || "Planting";
    garden.set(label, (garden.get(label) ?? 0) + 1);
  }

  const money =
    input.spentCents === 0 && input.salesCents === 0
      ? null
      : {
          spent: formatMoney(input.spentCents),
          sales: formatMoney(input.salesCents),
          net: formatMoney(input.salesCents - input.spentCents),
        };

  const used = input.storageUsed;
  const capacity = input.storageCapacity;
  const storageLabel =
    used != null && capacity != null && capacity > 0 ? `${formatBytes(used)} of ${formatBytes(capacity)}` : null;

  return {
    rings: {
      care: [careDone, care.length],
      meds: [medsDone, meds.length],
      events: [0, events.length],
    },
    careToday: care,
    logs: input.logs.map((log) => ({
      id: log.id,
      title: log.body || log.kind,
      detail: [log.petId ? names.get(log.petId) : "", log.kind].filter(Boolean).join(" · "),
    })),
    fact: input.fact,
    alerts: [...overdue.values()],
    zooTitle: input.family ? "My Family Zoo" : "My Zoo",
    stallsUsed: active.length,
    stallsCapacity: input.petUnlimited ? null : input.petSlots,
    garden: [...garden.entries()].map(([label, count]) => ({ label, count })),
    places: input.places,
    money,
    supplies: input.suppliesKnown && input.supplyItems > 0
      ? { low: countPhrase(input.supplyLow, "low"), shopping: countPhrase(input.supplyShopping, "on the shopping list") }
      : null,
    suppliesEmpty: !input.suppliesKnown || input.supplyItems <= 0,
    storageLabel,
    storageFraction:
      used != null && capacity != null && capacity > 0 ? Math.max(0, Math.min(1, used / capacity)) : 0,
    wallet: input.wallet,
  };
}

function countPhrase(count: number, tail: string): string {
  return `${count} ${tail}`;
}

function dayStart(now: Date, timeZone: string): Date {
  const parts = zonedParts(now, timeZone);
  return zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
}
