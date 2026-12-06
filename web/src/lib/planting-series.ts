/** Succession sowing: generate, select this-and-later, shift dates. Pure. */

import { shiftByDays } from "./season-plan";
import { addDays, daysBetween, nz, parseIso } from "./season-dates";

export const WEEKS_MIN = 1;
export const WEEKS_MAX = 8;
export const TIMES_MIN = 2;
export const TIMES_MAX = 12;
export const DEFAULT_WEEKS = 2;
export const DEFAULT_TIMES = 4;

export type SeriesPlanting = {
  id: string;
  typeId: string;
  startedOn: string;
  harvestStart: string;
  harvestEnd: string;
  targetHarvestOn?: string;
  seriesId: string;
  seriesIndex: number;
  seedLotId?: string;
  archived?: boolean;
  removed?: boolean;
};

export function clampWeeks(weeks: number): number {
  return Math.max(WEEKS_MIN, Math.min(WEEKS_MAX, weeks));
}

export function clampTimes(times: number): number {
  return Math.max(TIMES_MIN, Math.min(TIMES_MAX, times));
}

export function seriesDates(first: string | null, everyWeeks: number, times: number): string[] {
  const start = parseIso(first);
  if (!start) return [];
  const weeks = clampWeeks(everyWeeks);
  const n = clampTimes(times);
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(addDays(start, i * weeks * 7));
  return out;
}

export function expandSeries<T extends SeriesPlanting>(first: T, everyWeeks: number, times: number, newId: () => string): T[] {
  const started = parseIso(first.startedOn) || new Date().toISOString().slice(0, 10);
  const starts = seriesDates(started, everyWeeks, times);
  let seriesId = nz(first.id);
  if (!seriesId) {
    seriesId = newId();
    first.id = seriesId;
  }
  const out: T[] = [];
  for (let i = 0; i < starts.length; i++) {
    const row = i === 0 ? first : { ...first };
    if (i > 0) row.id = newId();
    const days = daysBetween(started, starts[i]);
    if (i > 0) shiftByDays(row, days);
    row.seriesId = seriesId;
    row.seriesIndex = i;
    out.push(row);
  }
  first.seriesId = seriesId;
  first.seriesIndex = 0;
  return out;
}

export function samePlanting<T extends SeriesPlanting>(plantings: T[] | null, row: T | null): T[] {
  if (!row) return [];
  const sid = nz(row.seriesId);
  if (!sid) return [row];
  if (!plantings) return [row];
  const out = plantings.filter((item) => !item.archived && !item.removed && nz(item.seriesId) === sid && item.seriesIndex === row.seriesIndex);
  return out.length ? out : [row];
}

export function thisAndLater<T extends SeriesPlanting>(plantings: T[] | null, seriesId: string | null, fromIndex: number): T[] {
  const id = nz(seriesId);
  if (!id || !plantings) return [];
  return plantings.filter((row) => !row.archived && !row.removed && nz(row.seriesId) === id && row.seriesIndex >= fromIndex);
}

export function shiftAll<T extends { startedOn: string; harvestStart: string; harvestEnd: string; targetHarvestOn?: string }>(plantings: T[] | null, days: number): void {
  if (!plantings || days === 0) return;
  for (const row of plantings) shiftByDays(row, days);
}

export function typeSlotCount(plantings: SeriesPlanting[] | null): number {
  const types = new Set<string>();
  if (!plantings) return 0;
  for (const row of plantings) {
    if (row.archived || row.removed) continue;
    const typeId = nz(row.typeId);
    if (typeId) types.add(typeId);
  }
  return types.size;
}
