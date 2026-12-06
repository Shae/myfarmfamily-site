/** Whether a planting start sits in the windows the season-builder chart shows. Warning only. Pure. */

import type { Band } from "./garden-calendar";
import { addDays, harvestFromStart, METHOD_BOUGHT, METHOD_START_INDOORS, METHOD_TRANSPLANT, parseIso } from "./season-dates";
import type { PlanBand } from "./season-plan";
import { normalizePlace, PLACE_GREENHOUSE, PLACE_GROW_ROOM } from "./season-builder-place";
import { indoorLeadDays, normalizeMethod, type WindowsSnapshot } from "./season-builder-windows";
import type { SeasonBuilderDraft } from "./season-builder-draft";

export const VIABLE = "viable";
export const OUTSIDE_WINDOW = "outside_window";
export const NOT_POSSIBLE = "not_possible";

export const WINDOW_INDOOR = "indoor";
export const WINDOW_OUTDOOR = "outdoor";
export const WINDOW_GREENHOUSE = "greenhouse";
export const WINDOW_MOVE_OUT = "move_out";
export const WINDOW_FROST = "frost";

export const REASON_FROST_START = "frost_start";
export const REASON_FROST_HARVEST = "frost_harvest";

export type ViableSpan = { start: string; end: string };

export type ViabilityResult = { status: string; window: string; reason: string };

export function spanContains(span: ViableSpan, day: string | null | undefined): boolean {
  const d = parseIso(day);
  return Boolean(d && d >= span.start && d <= span.end);
}

export function resultOk(): ViabilityResult {
  return { status: VIABLE, window: "", reason: "" };
}

export function resultOutside(window: string, reason: string): ViabilityResult {
  return { status: OUTSIDE_WINDOW, window, reason };
}

export function resultBlocked(reason: string): ViabilityResult {
  return { status: NOT_POSSIBLE, window: WINDOW_FROST, reason };
}

export function isViable(row: ViabilityResult): boolean {
  return row.status === VIABLE;
}

export function isProblem(row: ViabilityResult): boolean {
  return row.status === NOT_POSSIBLE;
}

export function viableRanges(method: string | null | undefined, place: string | null | undefined, windows: WindowsSnapshot | null | undefined): ViableSpan[] {
  if (!windows) return [];
  const p = normalizePlace(place);
  if (windows.growRoom || p === PLACE_GROW_ROOM) return [];
  const m = !method ? windows.method : normalizeMethod(method);
  if (m === METHOD_START_INDOORS) {
    if (windows.windows.length === 0) return [];
    const lead = indoorLeadDays(windows.fields, false, m);
    let move = outdoorAsCal(windows.outdoor);
    if (move.length === 0) move = windows.plantOut;
    if (move.length === 0) return copyCal(windows.windows);
    return intersectShifted(windows.windows, lead, move);
  }
  if (windows.windows.length === 0) return [];
  return copyCal(windows.windows);
}

export function viability(
  plantStartDate: string | null | undefined,
  method: string | null | undefined,
  place: string | null | undefined,
  windows: WindowsSnapshot | null | undefined,
  moveOutOn?: string | null,
  harvestStart?: string | null,
  harvestEnd?: string | null,
): ViabilityResult {
  if (!windows || !parseIso(plantStartDate)) return resultOk();
  let move = moveOutOn ?? null;
  let hs = harvestStart ?? null;
  let he = harvestEnd ?? null;
  if (move == null && harvestStart == null && harvestEnd == null && plantStartDate) {
    const m = !method ? windows.method : normalizeMethod(method);
    const lead = indoorLeadDays(windows.fields, windows.growRoom, m);
    if (lead > 0) move = addDays(plantStartDate, lead);
    else if (m === METHOD_BOUGHT || m === METHOD_TRANSPLANT) move = plantStartDate;
    const harvest = harvestFromStart(plantStartDate, m, windows.fields);
    hs = harvest?.start ?? "";
    he = harvest?.end ?? "";
  }
  return viabilityFull(plantStartDate, move, hs, he, method, place, windows);
}

export function viabilityFull(
  plantStartDate: string | null | undefined,
  moveOutOn: string | null | undefined,
  harvestStart: string | null | undefined,
  harvestEnd: string | null | undefined,
  method: string | null | undefined,
  place: string | null | undefined,
  windows: WindowsSnapshot | null | undefined,
): ViabilityResult {
  if (!windows || !parseIso(plantStartDate)) return resultOk();
  const p = normalizePlace(place);
  if (windows.growRoom || p === PLACE_GROW_ROOM) return resultOk();
  const m = !method ? windows.method : normalizeMethod(method);
  const frost = frostConflict(plantStartDate, moveOutOn, harvestStart, harvestEnd, m, windows);
  if (frost) return frost;
  const ranges = viableRanges(method, place, windows);
  if (ranges.length === 0) return resultOk();
  if (inSpans(ranges, plantStartDate)) return resultOk();
  const house = windows.greenhouse || p === PLACE_GREENHOUSE;
  if (m === METHOD_START_INDOORS) {
    if (inAny(windows.windows, plantStartDate)) {
      return resultOutside(WINDOW_MOVE_OUT, "Move-out date is outside the usual outdoor planting window.");
    }
    return resultOutside(WINDOW_INDOOR, "Start date is outside the usual indoor start window.");
  }
  if (house) return resultOutside(WINDOW_GREENHOUSE, "Start date is outside the usual greenhouse planting window.");
  return resultOutside(WINDOW_OUTDOOR, "Start date is outside the usual planting window for your area.");
}

export function forDraft(draft: SeasonBuilderDraft | null | undefined, windows: WindowsSnapshot | null | undefined): ViabilityResult[] {
  if (!draft) return [];
  const place = draft.place();
  const method = draft.method;
  const rows = draft.rows();
  if (rows.length === 0) return [viability(draft.startedOn, method, place, windows)];
  return rows.map((row) => viabilityFull(row.startedOn, row.moveOutOn, row.harvestStart, row.harvestEnd, method, place, windows));
}

export function inAny(bands: Band[] | null | undefined, day: string | null | undefined): boolean {
  const d = parseIso(day);
  if (!bands || !d) return false;
  return bands.some((band) => d >= band.start && d <= band.end);
}

export function inSpans(spans: ViableSpan[] | null | undefined, day: string | null | undefined): boolean {
  const d = parseIso(day);
  if (!spans || !d) return false;
  return spans.some((span) => spanContains(span, d));
}

export function preferViable(
  day: string | null | undefined,
  method: string | null | undefined,
  place: string | null | undefined,
  windows: WindowsSnapshot | null | undefined,
  today?: string | null,
): string | null {
  const ranges = viableRanges(method, place, windows);
  if (ranges.length === 0) return day ?? null;
  const now = parseIso(today) || new Date().toISOString().slice(0, 10);
  if (day && inSpans(ranges, day) && day >= now && !isProblem(viability(day, method, place, windows))) return day;
  for (const span of ranges) {
    if (span.end < now) continue;
    let start = span.start < now ? now : span.start;
    while (start <= span.end) {
      if (!isProblem(viability(start, method, place, windows))) return start;
      start = addDays(start, 1);
    }
  }
  for (const span of ranges) {
    if (span.end < now) continue;
    const start = span.start < now ? now : span.start;
    if (start <= span.end) return start;
  }
  const fallback = ranges[0].start;
  return fallback < now ? now : fallback;
}

export function firstOutsideIndex(rows: ViabilityResult[] | null | undefined): number {
  if (!rows) return -1;
  return rows.findIndex((row) => row && !isViable(row));
}

export function firstProblemIndex(rows: ViabilityResult[] | null | undefined): number {
  if (!rows) return -1;
  return rows.findIndex((row) => row && isProblem(row));
}

export function outsideCount(rows: ViabilityResult[] | null | undefined): number {
  if (!rows) return 0;
  return rows.filter((row) => row && !isViable(row)).length;
}

export function problemCount(rows: ViabilityResult[] | null | undefined): number {
  if (!rows) return 0;
  return rows.filter((row) => row && isProblem(row)).length;
}

export function flags(rows: ViabilityResult[] | null | undefined): boolean[] {
  if (!rows || rows.length === 0) return [];
  return rows.map((row) => Boolean(row && isProblem(row)));
}

function copyCal(bands: Band[]): ViableSpan[] {
  return merge(bands.map((band) => ({ start: band.start, end: band.end < band.start ? band.start : band.end })));
}

function outdoorAsCal(outdoor: PlanBand[] | null | undefined): Band[] {
  if (!outdoor) return [];
  return outdoor.map((band) => ({ kind: "transplant", label: "Transplant", start: band.start, end: band.end }));
}

function intersectShifted(indoor: Band[], leadDays: number, move: Band[]): ViableSpan[] {
  const lead = Math.max(0, leadDays);
  const out: ViableSpan[] = [];
  for (const start of indoor) {
    for (const dest of move) {
      const a = maxDay(start.start, addDays(dest.start, -lead));
      const b = minDay(start.end, addDays(dest.end, -lead));
      if (b >= a) out.push({ start: a, end: b });
    }
  }
  return merge(out);
}

export function mergeSpans(spans: ViableSpan[]): ViableSpan[] {
  return merge(spans);
}

function merge(spans: ViableSpan[]): ViableSpan[] {
  if (spans.length <= 1) return [...spans];
  const sorted = [...spans].sort((a, b) => a.start.localeCompare(b.start));
  const out: ViableSpan[] = [];
  let cur = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i];
    if (next.start <= addDays(cur.end, 1)) {
      cur = { start: cur.start, end: next.end > cur.end ? next.end : cur.end };
    } else {
      out.push(cur);
      cur = next;
    }
  }
  out.push(cur);
  return out;
}

function frostConflict(
  start: string,
  moveOutOn: string | null | undefined,
  harvestStart: string | null | undefined,
  harvestEnd: string | null | undefined,
  method: string,
  windows: WindowsSnapshot,
): ViabilityResult | null {
  if (windows.frost.length === 0) return null;
  if (method === METHOD_START_INDOORS) {
    if (moveOutOn && inPlan(windows.frost, moveOutOn)) return resultBlocked(REASON_FROST_START);
  } else if (inPlan(windows.frost, start)) {
    return resultBlocked(REASON_FROST_START);
  }
  if (inPlan(windows.frost, harvestStart) || inPlan(windows.frost, harvestEnd)) return resultBlocked(REASON_FROST_HARVEST);
  return null;
}

export function inPlan(bands: PlanBand[] | null | undefined, day: string | null | undefined): boolean {
  const d = parseIso(day);
  if (!bands || !d) return false;
  return bands.some((band) => d >= band.start && d <= band.end);
}

function maxDay(a: string, b: string): string {
  return a > b ? a : b;
}

function minDay(a: string, b: string): string {
  return a < b ? a : b;
}
