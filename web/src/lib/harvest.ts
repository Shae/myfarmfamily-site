import { isMyFarm, type KeyOption } from "./key-session";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";

export type HarvestPeriod = "today" | "week" | "7" | "30" | "month" | "year";

export const HARVEST_PERIODS: { value: HarvestPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export const HARVEST_UNITS = ["count", "dozen", "lb", "oz", "kg", "g", "gallon", "quart", "liter", "bunch"] as const;

export const HARVEST_SOURCES = [
  { value: "pet", label: "Animal" },
  { value: "area", label: "Area" },
  { value: "location", label: "Place" },
  { value: "planting", label: "Planting" },
];

export const HARVEST_STARTERS = [
  { name: "Eggs", unit: "count", icon: "eggs_three", category: "animal", productType: "eggs" },
  { name: "Milk", unit: "lb", icon: "milk_bottle", category: "animal", productType: "milk" },
  { name: "Honey", unit: "lb", icon: "honey_jar", category: "animal", productType: "honey" },
  { name: "Wool/Fiber", unit: "lb", icon: "wool_ball", category: "animal", productType: "fiber" },
  { name: "Meat", unit: "lb", icon: "meat_steak", category: "animal", productType: "meat" },
  { name: "Manure/Compost", unit: "lb", icon: "compost_pile_steam", category: "other", productType: "manure" },
  { name: "Produce", unit: "lb", icon: "harvest_basket", category: "garden", productType: "produce" },
] as const;

export function harvestUnlocked(input: { productIds: string[]; unlockAll: boolean }): boolean {
  if (input.unlockAll) return true;
  return input.productIds.includes("feature_harvest") || input.productIds.includes("harvest");
}

export function harvestWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  return input.key.kind.trim().toLowerCase() === "family";
}

/** HarvestTime.periodStart, Sunday week like harvest-list. */
export function harvestPeriodStart(now: Date, period: HarvestPeriod, timeZone: string): Date {
  const parts = zonedParts(now, timeZone);
  const today = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  if (period === "today") return today;
  if (period === "week") return addCalendarDays(today, -parts.weekday, timeZone);
  if (period === "7") return new Date(now.getTime() - 7 * 86_400_000);
  if (period === "30") return new Date(now.getTime() - 30 * 86_400_000);
  if (period === "month") return zonedTimeToUtc(parts.year, parts.month, 1, 0, 0, timeZone);
  return zonedTimeToUtc(parts.year, 1, 1, 0, 0, timeZone);
}

export function withDescendants(areas: { id: string; parent_id: string | null }[], root: string): string[] {
  if (!root) return [];
  const ids = new Set([root]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const area of areas) {
      if (area.parent_id && ids.has(area.parent_id) && !ids.has(area.id)) {
        ids.add(area.id);
        grew = true;
      }
    }
  }
  return [...ids];
}

export function harvestPeriodTotal(
  entries: { itemId: string; quantity: number | null; at: string; areaId: string }[],
  itemId: string,
  start: Date,
  areaIds: string[] | null,
): number {
  let sum = 0;
  for (const row of entries) {
    if (row.itemId !== itemId) continue;
    if (areaIds && !areaIds.includes(row.areaId)) continue;
    const at = new Date(row.at);
    if (Number.isNaN(at.getTime()) || at < start) continue;
    if (row.quantity != null && Number.isFinite(row.quantity)) sum += row.quantity;
  }
  return sum;
}

export function formatHarvestQty(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}
