/** View helpers for garden calendar, season planner, and builder. */

import type { GardenArea, GardenPlanting, GardenPlace, GardenType } from "./garden-calendar";
import type { PlanArea, PlanPlace, PlanPlanting, PlanType } from "./season-plan";
import { gardenAccess } from "./dashboard-today";

export function asPlanPlanting(row: GardenPlanting): PlanPlanting {
  return {
    id: row.id,
    label: row.label,
    typeId: row.typeId,
    areaId: row.areaId,
    startedOn: row.startedOn,
    method: row.method,
    harvestStart: row.harvestStart,
    harvestEnd: row.harvestEnd,
    targetHarvestOn: row.targetHarvestOn,
    stage: row.stage,
    status: row.status,
    seriesId: row.seriesId,
    seriesIndex: row.seriesIndex,
    archived: row.archived,
    removed: row.removed,
  };
}

export function asPlanType(row: GardenType): PlanType {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    icon: row.icon,
    templateId: row.templateId,
    varietySlug: row.varietySlug,
    fields: row.fields,
  };
}

export function asPlanArea(row: GardenArea): PlanArea {
  return { id: row.id, name: row.name, locationId: row.locationId };
}

export function asPlanPlace(row: GardenPlace): PlanPlace {
  return { id: row.id, name: row.name };
}

export function gardenUnlocked(plan: string | null | undefined, productIds: readonly string[], unlockAll = false): boolean {
  return unlockAll || gardenAccess(plan, productIds);
}

export function bandClass(kind: string): string {
  if (kind === "frost") return "mff-band-frost";
  if (kind === "indoor" || kind === "start_indoors") return "mff-band-indoor";
  if (kind === "transplant") return "mff-band-transplant";
  if (kind === "sow" || kind === "direct_sow" || kind === "fall_sow") return "mff-band-sow";
  if (kind === "growing") return "mff-band-growing";
  if (kind === "harvest") return "mff-band-harvest";
  if (kind === "bloom") return "mff-band-bloom";
  return "mff-band-growing";
}

export function plantingHref(id: string): string {
  return `/app/section/plants/?planting=${encodeURIComponent(id)}`;
}

export function builderHref(query: Record<string, string> = {}): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) next.set(key, value);
  const suffix = next.toString();
  return suffix ? `/app/section/season-builder/?${suffix}` : "/app/section/season-builder/";
}

const SNACK_KEY = "mff-season-snack";

export type PendingSeasonSnack = {
  text: string;
  undoIds?: string[];
  placeInBeds?: boolean;
};

export function writePendingSnack(snack: PendingSeasonSnack): void {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(SNACK_KEY, JSON.stringify(snack));
}

export function takePendingSnack(): PendingSeasonSnack | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(SNACK_KEY);
  sessionStorage.removeItem(SNACK_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingSeasonSnack;
    if (!parsed || typeof parsed.text !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function addedSnackText(count: number): string {
  return count === 1 ? "Added 1 planting" : `Added ${count} plantings`;
}

export const METHOD_LABELS: Record<string, string> = {
  direct_sow: "Seed in the ground",
  start_indoors: "Start inside, move out later",
  bought_start: "Plant a bought start",
  transplant: "Plant a bought start",
};

export const METHOD_NOTES: Record<string, string> = {
  direct_sow: "Sow the seed straight into the bed.",
  start_indoors: "Seed in a pot indoors, then plant out.",
  bought_start: "Buy a young plant from a store.",
};

export const ROOM_METHOD_LABELS: Record<string, string> = {
  direct_sow: "Seed it there",
  bought_start: "Plant a start",
};

export const ROOM_METHOD_NOTES: Record<string, string> = {
  direct_sow: "Sow in the grow room. Stays there until harvest.",
  bought_start: "Put a young plant in the grow room. Stays there until harvest.",
};
