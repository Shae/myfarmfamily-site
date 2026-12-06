/** Actions a bulk log may use. Harvest and weights stay out. BulkLogKinds. */

export const FEED = "feed";
export const WATER = "water";
export const CLEAN = "clean";
export const CHECK = "check";
export const MED = "med";
export const NOTE = "note";

export const BASICS = ["walk", FEED, WATER] as const;

export const SUGGESTIONS = [
  "Brush",
  "Clean cage",
  "Change water",
  "Collect eggs",
  "Muck stall",
  "Give treat",
  "Exercise",
  "Train",
  "Weigh",
  "Check hooves",
  "Trim nails",
  "Clean tank",
  "Refill hay",
  "Turn out",
  "Bring in",
] as const;

export type BulkChoice = { kind: string; label: string };

export function excluded(kind: string | null | undefined): boolean {
  const name = (kind ?? "").trim().toLowerCase();
  if (!name) return true;
  return name === "harvest" || name.includes("weight");
}

export function core(kind: string | null | undefined): boolean {
  const name = (kind ?? "").trim().toLowerCase();
  return name === FEED || name === WATER || name === CLEAN || name === CHECK || name === MED;
}

export function custom(kind: string | null | undefined, row: { starter: boolean } | null | undefined): boolean {
  if (core(kind) || (kind ?? "").trim().toLowerCase() === MED) {
    return false;
  }
  return Boolean(row && !row.starter);
}

export function composeNames(
  existing: Iterable<string> | null | undefined,
  presets: Iterable<string> | null | undefined,
  extras: Iterable<string> | null | undefined,
): string[] {
  const have = new Set<string>();
  if (existing) {
    for (const name of existing) {
      const key = name.trim().toLowerCase();
      if (key && !excluded(key)) have.add(key);
    }
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const basic of BASICS) {
    if (have.has(basic) && seen.add(basic)) out.push(basic);
  }
  if (presets) {
    for (const name of presets) {
      const key = name.trim().toLowerCase();
      if (!key || excluded(key) || seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
  }
  if (extras) {
    for (const name of extras) {
      const key = name.trim().toLowerCase();
      if (!key || excluded(key) || !have.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

export function suggestions(existing: Iterable<string> | null | undefined): string[] {
  const have = new Set<string>();
  if (existing) {
    for (const name of existing) {
      const key = name.trim().toLowerCase();
      if (key) have.add(key);
    }
  }
  return SUGGESTIONS.filter((idea) => !have.has(idea.toLowerCase()));
}

export function body(label: string, note: string | null | undefined): string {
  const extra = (note ?? "").trim();
  return extra ? `${label} — ${extra}` : label;
}
