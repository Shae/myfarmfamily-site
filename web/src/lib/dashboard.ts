import { animalBucket } from "./animals";
import { animalGlyph, animalTypeKey, plantGlyph, typeSlug } from "./type-icons";
import { collectAlerts } from "./alert-build";
import { careLogTitle } from "./log-line";
import { suppliesLow, suppliesShopping } from "./dashboard-copy";
import { defaultLayout, visibleCards, type DashboardCardId, type DashLayout } from "./layout";
import { dayKey, itemsForRange, type AgendaItem } from "./schedule";
import { zonedParts, zonedTimeToUtc } from "./time";
import { clampTimes, countsAsDone, eventsDoneCount, todayRings, type RingPlan } from "./today-board";
import type { CalendarEventRow, CarePlanRow, PetRow } from "./types";

export { defaultLayout, visibleCards, type DashboardCardId, type DashLayout };

/** Phone default: Harvest, Breeding, and Timed keys stay hidden until a saved layout shows them. */
export function visibleDashboardCards(layout: DashLayout = defaultLayout()): DashboardCardId[] {
  return visibleCards(layout);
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

export type LogHit = {
  id: string;
  petId: string | null;
  kind: string;
  body: string;
  at: string;
  planId: string | null;
  action: string;
  icon: string;
  review?: string | null;
  batchId?: string | null;
  batchLabel?: string | null;
  author?: string | null;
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
  openKeys: { kind: "family" | "vet" | "sitter" | "general"; available: number }[];
  plantings: { label: string; typeId?: string; stage?: string; count?: number }[];
  plantTypes?: { id: string; name: string; icon: string; tint?: number | null }[];
  careRoles?: Record<string, string>;
  plantSlots?: number | null;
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
  layout?: DashLayout;
  /** From today_events_ring. Null means the count was not loaded. */
  eventsRing?: { done: number; total: number } | null;
  accessEnding?: number;
  unread?: number;
  transfers?: number;
  gifts?: number;
  invites?: number;
  support?: number;
  planEndsDays?: number | null;
  breedingDue?: number;
  harvestDue?: number;
  seedLow?: number;
  /** calendar_event_links of type location: event id to Place ids. */
  eventPlaces?: Record<string, string[]>;
};

export type AlertLine = { text: string; count: number; icon: string };

/** One My Zoo square. typeId is the app type key, not the display label. */
export type TypeCell = {
  typeId: string;
  label: string;
  count: number;
  own: "mine" | "all" | "shared";
  bucket: "own" | "care";
  glyph: string | null;
  role: string;
};

/** tint is a BedTint palette index (0..63), not a colour. */
export type GardenCell = { id: string; label: string; glyph: string; count: number; tint: number | null };

/** Empty stall squares. More than 12 becomes 11 squares and one +N cell. */
export function emptyStallFaces(unused: number): { squares: number; more: number } {
  const count = Math.max(0, Math.floor(unused));
  if (count <= 12) return { squares: count, more: 0 };
  return { squares: 11, more: count - 11 };
}

/** Active animals, one cell per type. Care grants are their own group. Family own cells use own=all. */
export function stallTypeCells(
  pets: Array<Partial<PetRow> & { id: string; user_id?: string | null }>,
  options?: { family?: boolean; care?: Map<string, string> },
): TypeCell[] {
  const care = options?.care ?? new Map<string, string>();
  const ownFlag = options?.family ? "all" : "mine";
  const counts = new Map<string, TypeCell>();
  for (const pet of pets) {
    if (animalBucket(pet as PetRow) !== "active") continue;
    const label = (pet.type || pet.kind || pet.common_name || "Animal").trim() || "Animal";
    const typeId = animalTypeKey(pet) || "Animal";
    const inCare = care.has(pet.id);
    const bucket = inCare ? "care" : "own";
    const own = inCare ? "shared" : ownFlag;
    const key = `${bucket}\u0000${typeId}`;
    const row = counts.get(key);
    if (row) {
      row.count += 1;
      continue;
    }
    counts.set(key, {
      typeId,
      label,
      count: 1,
      own,
      bucket,
      glyph: animalGlyph(typeId, pet.animal_group ?? ""),
      role: inCare ? care.get(pet.id) || "shared" : "",
    });
  }
  return [...counts.values()].sort(
    (a, b) =>
      (a.bucket === b.bucket ? 0 : a.bucket === "care" ? -1 : 1) ||
      b.count - a.count ||
      a.label.localeCompare(b.label),
  );
}

/** One row on Today's Progress Card. Untimed plans get one circle per times-per-period, up to 12. */
export type CareCheckRow = {
  key: string;
  planId: string;
  petId: string;
  kind: string;
  title: string;
  detail: string;
  dueAt: string;
  slots: number;
  doneIds: string[];
};

export function careCheckRows(
  items: AgendaItem[],
  plans: CarePlanRow[],
  logs: LogHit[],
  start: Date,
  end: Date,
): CareCheckRow[] {
  const byPlan = new Map(plans.map((plan) => [plan.id, plan]));
  const seen = new Set<string>();
  const rows: CareCheckRow[] = [];
  for (const item of items) {
    if (!item.planId || !item.petId || seen.has(item.planId)) continue;
    seen.add(item.planId);
    const plan = byPlan.get(item.planId);
    const timed = Boolean(plan?.timed && plan.hour != null && plan.hour >= 0);
    const slots = timed ? 1 : clampTimes(plan?.times_per_period ?? 1);
    const doneIds = logs
      .filter((log) => log.planId === item.planId && countsAsDone(log.action, log.review))
      .filter((log) => {
        const at = new Date(log.at).getTime();
        return at >= start.getTime() && at < end.getTime();
      })
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((log) => log.id);
    rows.push({
      key: item.planId,
      planId: item.planId,
      petId: item.petId,
      kind: item.kind,
      title: item.title,
      detail: item.detail,
      dueAt: item.at.toISOString(),
      slots,
      doneIds,
    });
  }
  return rows;
}

export type DashModel = {
  rings: { care: [number, number]; meds: [number, number]; events: [number | null, number] };
  careToday: AgendaItem[];
  careChecks: CareCheckRow[];
  medChecks: CareCheckRow[];
  animals: { id: string; name: string }[];
  logs: { id: string; title: string; detail: string; petId: string | null }[];
  fact: string | null;
  alerts: AlertLine[];
  zooTitle: string;
  gardenTitle: string;
  stallTypes: TypeCell[];
  stallsUsed: number;
  stallsCapacity: number | null;
  garden: GardenCell[];
  gardenTracked: number;
  plantSlots: number | null;
  places: { id: string; name: string }[];
  openKeys: { kind: "family" | "vet" | "sitter" | "general"; available: number }[];
  /** Null until the events-done source exists. The total is still the appointments today. */
  eventsDone: number | null;
  eventLines: { title: string; detail: string }[];
  money: { spent: string; sales: string; net: string } | null;
  supplies: { low: string; shopping: string } | null;
  suppliesEmpty: boolean;
  storageLabel: string | null;
  storageFraction: number;
  wallet: number | null;
  layout: DashLayout;
};

export function buildDashboard(input: DashInput): DashModel {
  const names = new Map(input.pets.map((pet) => [pet.id, pet.name]));
  const start = dayStart(input.now, input.timeZone);
  const end = new Date(start.getTime() + 86_400_000);
  const todayItems = itemsForRange(input.events, input.plans, input.pets, start, end).filter(
    (item) => dayKey(item.at, input.timeZone) === dayKey(input.now, input.timeZone),
  );
  const activeIds = new Set(input.pets.filter((pet) => animalBucket(pet) === "active").map((pet) => pet.id));
  const rings = todayRings(
    input.plans.map((plan) => toRingPlan(plan, input.timeZone, activeIds)),
    input.logs
      .filter((log): log is LogHit & { planId: string } => Boolean(log.planId))
      .map((log) => ({ planId: log.planId, at: new Date(log.at), action: log.action, review: log.review })),
    input.now,
    input.timeZone,
  );
  const care = todayItems.filter((item) => item.source === "care" && item.kind.trim().toLowerCase() !== "med");
  const meds = todayItems.filter((item) => item.source === "care" && item.kind.trim().toLowerCase() === "med");
  const events = todayItems.filter((item) => item.source === "event");
  const donePlans = new Set(
    input.logs.filter((log) => log.planId && countsAsDone(log.action, log.review)).map((log) => log.planId),
  );

  const overdue = new Map<string, AlertLine>();
  for (const item of care) {
    if (item.at.getTime() > input.now.getTime()) continue;
    if (item.planId && donePlans.has(item.planId)) continue;
    const pet = item.petId ? names.get(item.petId) : "";
    const text = pet ? `${pet}'s ${item.title} is overdue` : `${item.title} is overdue`;
    const plan = input.plans.find((row) => row.id === item.planId);
    const icon = (plan?.icon || plan?.kind || item.kind || "calendar").trim().toLowerCase() || "calendar";
    const prev = overdue.get(text);
    if (prev) prev.count += 1;
    else overdue.set(text, { text, count: 1, icon });
  }

  const active = input.pets.filter((pet) => animalBucket(pet) === "active");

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
      care: [rings.care.done, rings.care.total],
      meds: [rings.meds.done, rings.meds.total],
      events: input.eventsRing
        ? [input.eventsRing.done, input.eventsRing.total]
        : [eventsDoneCount(), events.length],
    },
    careToday: care,
    careChecks: careCheckRows(care, input.plans, input.logs, start, end),
    medChecks: careCheckRows(meds, input.plans, input.logs, start, end),
    animals: input.pets
      .filter((pet) => animalBucket(pet) === "active")
      .map((pet) => ({ id: pet.id, name: pet.name })),
    logs: todayLogCards(input.logs, names, activeIds),
    fact: input.fact,
    alerts: collectAlerts({
      overdue: [...overdue.values()],
      accessEnding: input.accessEnding ?? 0,
      unread: input.unread ?? 0,
      transfers: input.transfers ?? 0,
      gifts: input.gifts ?? 0,
      invites: input.invites ?? 0,
      support: input.support ?? 0,
      storagePct: used != null && capacity != null && capacity > 0 ? (used / capacity) * 100 : null,
      outOfSlots: input.petSlots > 0 && !input.petUnlimited && active.length >= input.petSlots,
      planEndsDays: input.planEndsDays ?? null,
      breedingDue: input.breedingDue ?? 0,
      harvestDue: input.harvestDue ?? 0,
      seedLow: input.seedLow ?? 0,
    }),
    zooTitle: input.family ? "My Family Zoo" : "My Zoo",
    gardenTitle: input.family ? "My Family Garden" : "My Garden",
    stallTypes: stallTypeCells(input.pets, {
      family: input.family,
      care: new Map(Object.entries(input.careRoles ?? {})),
    }),
    stallsUsed: active.length,
    stallsCapacity: input.petUnlimited ? null : input.petSlots,
    garden: gardenCells(input.plantTypes, input.plantings),
    gardenTracked: input.plantTypes?.length ?? gardenCells(input.plantTypes, input.plantings).length,
    plantSlots: input.plantSlots ?? 12,
    places: input.places,
    openKeys: input.openKeys,
    eventsDone: input.eventsRing ? input.eventsRing.done : eventsDoneCount(),
    eventLines: events.map((item) => ({ title: item.title, detail: item.detail })),
    layout: input.layout ?? defaultLayout(),
    money,
    supplies: input.suppliesKnown && input.supplyItems > 0
      ? { low: suppliesLow(input.supplyLow), shopping: suppliesShopping(input.supplyShopping) }
      : null,
    suppliesEmpty: !input.suppliesKnown || input.supplyItems <= 0,
    storageLabel,
    storageFraction:
      used != null && capacity != null && capacity > 0 ? Math.max(0, Math.min(1, used / capacity)) : 0,
    wallet: input.wallet,
  };
}

export function todayLogCards(
  logs: LogHit[],
  names: Map<string, string>,
  activeIds: Set<string>,
): DashModel["logs"] {
  const visible = logs.filter((log) => {
    if (log.action.trim().toLowerCase() === "unknown") return false;
    if (log.petId && !activeIds.has(log.petId)) return false;
    return true;
  });
  const groups = new Map<string, LogHit[]>();
  const singles: LogHit[] = [];
  for (const log of visible) {
    if (!log.batchId) {
      singles.push(log);
      continue;
    }
    const list = groups.get(log.batchId) ?? [];
    list.push(log);
    groups.set(log.batchId, list);
  }
  const cards: DashModel["logs"] = [];
  for (const [batchId, rows] of groups) {
    const first = rows[0];
    if (!first) continue;
    cards.push({
      id: batchId,
      title: first.batchLabel || `${rows.length} animals`,
      detail: clock(first.at),
      petId: null,
    });
  }
  for (const log of singles) {
    const pet = log.petId ? names.get(log.petId) ?? "" : "";
    const who = log.author ? `by ${log.author}` : "";
    cards.push({
      id: log.id,
      title: careLogTitle(log.kind, log.body),
      detail: [pet, clock(log.at), who].filter(Boolean).join(" · "),
      petId: log.petId,
    });
  }
  return cards;
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

const IN_GROUND = new Set(["transplanted", "established", "growing", "flowering", "fruiting", "harvesting", "planted"]);

/** One cell per plant type. Plantings only fill in when no type rows were loaded. */
export function gardenCells(
  types: { id?: string; name: string; icon: string; tint?: number | null }[] | undefined,
  plantings: { label: string; typeId?: string; stage?: string; count?: number }[],
  options?: { activeOnly?: boolean },
): GardenCell[] {
  const counts = plantingCounts(plantings);
  if (types && types.length > 0) {
    const rows = types.map((type) => ({
      id: type.id || typeSlug(type.name),
      label: type.name.trim() || "Plant",
      glyph: plantGlyph(type.icon || type.name),
      count: counts.get(type.id || "") ?? 0,
      tint: type.tint ?? null,
    }));
    rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return options?.activeOnly ? rows.filter((row) => row.count > 0) : rows;
  }
  const names = new Map<string, number>();
  for (const row of plantings) {
    const label = row.label.trim();
    if (!label) continue;
    names.set(label, (names.get(label) ?? 0) + (row.count && row.count > 0 ? row.count : 1));
  }
  return [...names.entries()]
    .map(([label, count]) => ({ id: typeSlug(label), label, glyph: plantGlyph(label), count, tint: null }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function plantingCounts(plantings: { typeId?: string; stage?: string; count?: number }[]): Map<string, number> {
  const rows = new Map<string, number>();
  const sums = new Map<string, number>();
  const counted = new Set<string>();
  for (const row of plantings) {
    if (row.stage && !IN_GROUND.has(row.stage.trim().toLowerCase())) continue;
    const id = row.typeId ?? "";
    if (!id) continue;
    rows.set(id, (rows.get(id) ?? 0) + 1);
    if ((row.count ?? 0) > 0) {
      counted.add(id);
      sums.set(id, (sums.get(id) ?? 0) + Math.round(row.count ?? 0));
    }
  }
  const out = new Map<string, number>();
  for (const [id, n] of rows) out.set(id, counted.has(id) ? sums.get(id) ?? 0 : n);
  return out;
}

function toRingPlan(plan: CarePlanRow, timeZone: string, activeIds: Set<string>): RingPlan {
  return {
    id: plan.id,
    kind: plan.kind,
    hour: plan.timed === false ? -1 : plan.hour,
    repeat: plan.repeat,
    interval: plan.repeat_interval,
    weekdays: plan.weekdays,
    until: plan.until_at ? new Date(plan.until_at) : null,
    start: planStart(plan, timeZone),
    timesPerPeriod: plan.times_per_period,
    petActive: !plan.pet_id || activeIds.has(plan.pet_id),
  };
}

function planStart(plan: CarePlanRow, timeZone: string): Date {
  const seed = plan.window_start || plan.created_at.slice(0, 10);
  const match = seed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return new Date(plan.created_at);
  const hour = plan.hour != null && plan.hour >= 0 ? plan.hour : 0;
  const minute = plan.minute ?? 0;
  return zonedTimeToUtc(Number(match[1]), Number(match[2]), Number(match[3]), hour, minute, timeZone);
}

function dayStart(now: Date, timeZone: string): Date {
  const parts = zonedParts(now, timeZone);
  return zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
}
