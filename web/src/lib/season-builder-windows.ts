/** Windows for one plant and method over the garden calendar span. Pure. */

import {
  emptyFrost,
  forType,
  frostOnYear,
  frostUsable,
  hasSeedTiming,
  type Band,
  type Frost,
  type GardenArea,
} from "./garden-calendar";
import {
  addDays,
  dtmShiftDays,
  GROW_GREENHOUSE,
  GROW_INDOOR,
  hasField,
  intField,
  METHOD_BOUGHT,
  METHOD_DIRECT,
  METHOD_START_INDOORS,
  METHOD_TRANSPLANT,
  nz,
  parseIso,
  textField,
  wrapField,
  yearEnd,
  yearStart,
} from "./season-dates";
import {
  areaIsGarden,
  areaIsGreenhouse,
  areaIsGrowRoom,
  areaUsedForGrowing,
  BLOOM,
  frostBandsForSpan,
  GROWING,
  HARVEST,
  INDOOR,
  SOW,
  TRANSPLANT,
  type PlanBand,
} from "./season-plan";
import { clampDay, currentAndNext, lastYear, type CalendarSpan } from "./calendar-span";
import { methodsFor, normalizePlace, PLACE_GREENHOUSE, PLACE_GROW_ROOM, PLACE_OUTSIDE } from "./season-builder-place";

export const CERT_SHEET = "sheet";
export const CERT_GUIDE = "guide";
export const CERT_PACKET = "packet";
export const CERT_NONE = "none";

export const LADDER_READY = "ready";
export const LADDER_FETCH = "fetch";
export const LADDER_GUIDE = "guide";
export const LADDER_PACKET = "packet";
export const LADDER_DATE = "date";

export const GREENHOUSE_SEASON_STRETCH_WEEKS = 3;

export type WindowsSnapshot = {
  span: CalendarSpan;
  openYear: number;
  method: string;
  certainty: string;
  ladder: string;
  category: string;
  needsFrost: boolean;
  frostFree: boolean;
  growRoom: boolean;
  greenhouse: boolean;
  dimmed: boolean;
  dimReason: string;
  frost: PlanBand[];
  outdoor: PlanBand[];
  windows: Band[];
  plantOut: Band[];
  harvest: Band[];
  fields: unknown;
};

export type ChartBand = { kind: string; role: string; start: string; end: string };

export const ROLE_OUTDOOR = "outdoor";
export const ROLE_WINDOW = "window";
export const ROLE_MOVE_OUT = "move_out";
export const ROLE_HARVEST = "harvest";
export const ROLE_PLANT = "plant";
export const ROLE_DAYLIGHT = "daylight";

export type MethodCard = {
  method: string;
  dimmed: boolean;
  dimReason: string;
  best: boolean;
  windows: Band[];
};

export function spanFor(today?: string): CalendarSpan {
  return currentAndNext(today);
}

export function openYear(today?: string): number {
  const day = parseIso(today) || new Date().toISOString().slice(0, 10);
  const month = Number(day.slice(5, 7));
  const year = Number(day.slice(0, 4));
  return month === 12 ? year + 1 : year;
}

export function computeWindows(
  sheet: unknown,
  frost: Frost | null | undefined,
  method: string | null | undefined,
  category: string | null | undefined,
  packetDays: number,
  canFetch: boolean,
  growRoom: boolean,
  greenhouse: boolean,
  ornamental: boolean,
  today?: string,
): WindowsSnapshot {
  const day = parseIso(today) || new Date().toISOString().slice(0, 10);
  const span = spanFor(day);
  const room = growRoom && !greenhouse;
  const house = greenhouse && !room;
  const m = normalizeMethod(method);
  const cat = nz(category).toLowerCase();
  const resolved = resolve(sheet, cat, packetDays, canFetch);
  const fields = resolved.fields;
  const frostFree = Boolean(frost?.frostFree);
  const usable = Boolean(frost && frostUsable(frost));
  const needsFrost = !room && !frostFree && !usable;
  let frostBands = room || frostFree ? [] : frostBandsForSpan(frost ?? null, span);
  let outdoor = outdoorBars(frost ?? null, span, room, frostFree);
  if (house) outdoor = stretchPlan(outdoor, span);
  let all: Band[] = [];
  if (room) {
    all = [];
  } else if (frostFree) {
    for (let y = span.startYear; y <= lastYear(span); y++) all.push(...frostFreeYear(fields, y, ornamental));
  } else if (usable && frost) {
    for (let y = span.startYear; y <= lastYear(span); y++) all.push(...forType(fields, frost, y, ornamental));
  }
  if (house) all = stretchCal(all, span);
  const matching = matchingWindows(m, all);
  const plantOut: Band[] = [];
  if (m === METHOD_START_INDOORS) addKind(plantOut, all, "transplant");
  const harvest = harvestOf(all);
  let dimmed = !room && matching.length === 0 && resolved.certainty !== CERT_NONE;
  let dimReason = dimmed ? dimReasonOf(m, fields) : "";
  if (room) {
    dimmed = false;
    dimReason = "";
  }
  return {
    span,
    openYear: openYear(day),
    method: m,
    certainty: resolved.certainty,
    ladder: resolved.ladder,
    category: cat,
    needsFrost,
    frostFree,
    growRoom: room,
    greenhouse: house,
    dimmed,
    dimReason,
    frost: frostBands,
    outdoor,
    windows: matching,
    plantOut,
    harvest,
    fields,
  };
}

export function methodCards(
  sheet: unknown,
  frost: Frost | null | undefined,
  category: string | null | undefined,
  packetDays: number,
  canFetch: boolean,
  growRoom: boolean,
  greenhouse: boolean,
  ornamental: boolean,
  today?: string,
): MethodCard[] {
  const room = growRoom && !greenhouse;
  const house = greenhouse && !room;
  let indoorOffered = true;
  if (house) {
    const indoor = computeWindows(sheet, frost, METHOD_START_INDOORS, category, packetDays, canFetch, false, true, ornamental, today);
    indoorOffered = !indoor.dimmed && indoor.windows.length > 0;
  }
  const codes = methodsFor(room ? PLACE_GROW_ROOM : house ? PLACE_GREENHOUSE : PLACE_OUTSIDE, indoorOffered);
  const out: MethodCard[] = [];
  let best = -1;
  let bestScore = -1;
  for (let i = 0; i < codes.length; i++) {
    const snap = computeWindows(sheet, frost, codes[i], category, packetDays, canFetch, room, house, ornamental, today);
    const score = methodScore(codes[i], snap, sheet, category, room);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
    out.push({ method: codes[i], dimmed: snap.dimmed, dimReason: snap.dimReason, best: false, windows: snap.windows });
  }
  if (best >= 0 && bestScore > 0) out[best] = { ...out[best], best: true };
  return out;
}

export function methodScore(method: string, snap: WindowsSnapshot, sheet: unknown, category: string | null | undefined, growRoom: boolean): number {
  if (growRoom) return snap.dimmed ? 0 : 1;
  if (snap.dimmed || snap.windows.length === 0) return 0;
  const indoorWeeks = indoorWeeksSet(sheet);
  const hasDirect = hasField(sheet, "direct_sow_offset_weeks");
  const directBest = preferDirectSow(sheet, category);
  if (method === METHOD_START_INDOORS && indoorWeeks) return directBest ? 2 : 4;
  if (method === METHOD_DIRECT && hasDirect) return directBest ? 4 : 2;
  return 1;
}

export function indoorWeeksSet(sheet: unknown): boolean {
  return hasField(sheet, "weeks_indoor_before") && intField(sheet, "weeks_indoor_before") > 0;
}

export function preferDirectSow(sheet: unknown, category: string | null | undefined): boolean {
  if (indoorCrop(sheet, category)) return false;
  if (directCrop(sheet, category)) return true;
  const indoorWeeks = indoorWeeksSet(sheet);
  const hasDirect = hasField(sheet, "direct_sow_offset_weeks");
  if (hasDirect && !indoorWeeks) return true;
  if (indoorWeeks && !hasDirect) return false;
  return hasDirect || !indoorWeeks;
}

function indoorCrop(sheet: unknown, category: string | null | undefined): boolean {
  return containsAny(sheetBlob(sheet, category), "tomato", "pepper", "eggplant", "aubergine", "chilli", "chili", "solanaceae", "capsicum", "solanum lycopersicum", "solanum melongena");
}

function directCrop(sheet: unknown, category: string | null | undefined): boolean {
  const blob = sheetBlob(sheet, category);
  if (containsAny(blob, "carrot", "radish", "beet", "beetroot", "parsnip", "turnip", "bean", "pea", "corn", "maize", "squash", "zucchini", "courgette", "pumpkin", "cucumber", "melon", "gourd", "apiaceae", "fabaceae", "poaceae", "cucurbit", "root vegetable", "root crop", "transplants poorly", "poor transplant", "do not transplant", "direct sow")) {
    return true;
  }
  const edible = textField(sheet, "edible_parts").toLowerCase();
  return edible.includes("root") && !indoorCrop(sheet, category);
}

function sheetBlob(sheet: unknown, category: string | null | undefined): string {
  const parts = ["common_name", "scientific_name", "family", "rotation_group", "edible_parts", "description", "notes", "sow_timing_text"].map((id) => textField(sheet, id));
  if (category) parts.push(category);
  return parts.join(" ").toLowerCase();
}

function containsAny(blob: string, ...needles: string[]): boolean {
  return needles.some((n) => n && blob.includes(n));
}

export function greenhouseStretchNote(): string {
  const w = GREENHOUSE_SEASON_STRETCH_WEEKS;
  return `Greenhouse: about ${w} weeks earlier in spring and about ${w} weeks later in fall than outside`;
}

export function defaultStart(snap: WindowsSnapshot, today?: string): string {
  const day = parseIso(today) || new Date().toISOString().slice(0, 10);
  let start = day;
  if (snap.growRoom) {
    start = clampDay(snap.span, day);
  } else if (snap.windows.length === 0) {
    let open = `${snap.openYear}-01-01`;
    if (snap.openYear === Number(day.slice(0, 4))) open = day;
    start = clampDay(snap.span, open);
  } else {
    const first = snap.windows[0];
    start = first.start;
    for (const band of snap.windows) {
      if (day >= band.start && day <= band.end) {
        start = day;
        break;
      }
    }
    if (start === first.start) {
      for (const band of snap.windows) {
        if (Number(band.start.slice(0, 4)) === snap.openYear) {
          start = band.start;
          break;
        }
      }
    }
  }
  if (start < day) start = clampDay(snap.span, day);
  return start;
}

export function indoorLeadDays(fields: unknown, growRoom: boolean, method: string | null | undefined): number {
  if (growRoom || normalizeMethod(method) !== METHOD_START_INDOORS) return 0;
  const days = Math.max(0, intField(fields, "weeks_indoor_before") * 7);
  return days <= 0 ? 14 : days;
}

export function windowSentenceKind(method: string): string {
  const m = normalizeMethod(method);
  if (m === METHOD_START_INDOORS) return "start_indoors";
  if (m === METHOD_BOUGHT || m === METHOD_TRANSPLANT) return "transplant";
  return "direct_sow";
}

export function primaryWindow(snap: WindowsSnapshot): Band | null {
  if (snap.windows.length === 0) return null;
  return snap.windows.find((band) => Number(band.start.slice(0, 4)) === snap.openYear) ?? snap.windows[0];
}

export function primaryHarvest(snap: WindowsSnapshot): Band | null {
  if (snap.harvest.length === 0) return null;
  return snap.harvest.find((band) => Number(band.start.slice(0, 4)) === snap.openYear) ?? snap.harvest[0];
}

export function sheetHasTiming(fields: unknown): boolean {
  return hasSeedTiming(fields) || hasField(fields, "days_to_maturity_min") || hasField(fields, "days_to_maturity_max");
}

export function guideFields(category: string | null | undefined): Record<string, unknown> {
  const cat = nz(category).toLowerCase();
  const out: Record<string, unknown> = {};
  const put = (id: string, value: unknown) => {
    out[id] = wrapField(value, 1);
  };
  if (cat === "microgreens") {
    put("direct_sow_offset_weeks", 0);
    put("days_to_maturity_min", 10);
    put("days_to_maturity_max", 14);
    put("harvest_period_days", 7);
    put("frost_tolerance", "tender");
    return out;
  }
  if (cat === "herb") {
    put("weeks_indoor_before", 4);
    put("transplant_offset_weeks", 1);
    put("direct_sow_offset_weeks", 0);
    put("days_to_maturity_min", 50);
    put("days_to_maturity_max", 70);
    put("harvest_period_days", 21);
    return out;
  }
  if (cat === "fruit") {
    put("weeks_indoor_before", 8);
    put("transplant_offset_weeks", 2);
    put("direct_sow_offset_weeks", 2);
    put("days_to_maturity_min", 90);
    put("days_to_maturity_max", 120);
    put("harvest_period_days", 45);
    put("frost_tolerance", "tender");
    return out;
  }
  if (cat === "berry" || cat === "tree") {
    put("harvest_season_start_month", 6);
    put("harvest_season_end_month", 9);
    put("transplant_offset_weeks", 2);
    return out;
  }
  if (cat === "flower") {
    put("weeks_indoor_before", 6);
    put("transplant_offset_weeks", 2);
    put("direct_sow_offset_weeks", 2);
    put("days_to_maturity_min", 70);
    put("days_to_maturity_max", 90);
    return out;
  }
  if (cat === "vegetable" || !cat || cat === "other") {
    put("weeks_indoor_before", 6);
    put("transplant_offset_weeks", 2);
    put("direct_sow_offset_weeks", 2);
    put("days_to_maturity_min", 70);
    put("days_to_maturity_max", 90);
    put("harvest_period_days", 30);
    put("frost_tolerance", "tender");
    return out;
  }
  return out;
}

export function chartBands(_snap?: WindowsSnapshot | null): ChartBand[] {
  return [];
}

export function plantingBarsWithoutWindowHarvest(planting: PlanBand[] | null | undefined, windows: ChartBand[] | null | undefined): PlanBand[] {
  const src = planting ?? [];
  if (!hasHarvestRole(windows)) return [...src];
  return src.filter((band) => band.kind !== HARVEST);
}

export function harvestDuplicated(windows: ChartBand[] | null | undefined, plantings: PlanBand[][] | null | undefined): boolean {
  if (!hasHarvestRole(windows) || !plantings) return false;
  return plantings.some((row) => row?.some((band) => band.kind === HARVEST));
}

export function plantingRowCount(previews: unknown[] | null | undefined): number {
  return previews ? previews.length : 0;
}

function hasHarvestRole(windows: ChartBand[] | null | undefined): boolean {
  return Boolean(windows?.some((band) => band.role === ROLE_HARVEST));
}

export function toPlanBands(bands: Band[] | null | undefined): PlanBand[] {
  if (!bands) return [];
  return bands.map((band) => ({ kind: planKind(band.kind), start: band.start, end: band.end }));
}

export function planKind(calendarKind: string | null | undefined): string {
  const k = calendarKind ?? "";
  if (k === "start_indoors") return INDOOR;
  if (k === "transplant") return TRANSPLANT;
  if (k === "direct_sow" || k === "fall_sow") return SOW;
  if (k === "harvest") return HARVEST;
  if (k === "bloom") return BLOOM;
  return GROWING;
}

export function normalizeMethod(method: string | null | undefined): string {
  const m = nz(method).toLowerCase();
  if (m === METHOD_START_INDOORS || m === METHOD_BOUGHT || m === METHOD_TRANSPLANT || m === METHOD_DIRECT) return m;
  return METHOD_DIRECT;
}

export function normalizeGrowRoomMethod(method: string | null | undefined): string {
  const m = normalizeMethod(method);
  if (m === METHOD_START_INDOORS) return METHOD_DIRECT;
  if (m === METHOD_TRANSPLANT) return METHOD_BOUGHT;
  return m;
}

export function areasForPath(areas: GardenArea[] | null | undefined, growRoom: boolean): GardenArea[] {
  return areasForPlace(areas, growRoom ? PLACE_GROW_ROOM : PLACE_OUTSIDE);
}

export function areasForPlace(areas: GardenArea[] | null | undefined, place: string | null | undefined): GardenArea[] {
  const p = normalizePlace(place);
  const out: GardenArea[] = [];
  if (!areas) return out;
  for (const area of areas) {
    const room = areaIsGrowRoom(area.profile, area.typeId);
    const house = areaIsGreenhouse(area.profile, area.typeId);
    if (p === PLACE_GROW_ROOM) {
      if (room) out.push(area);
    } else if (p === PLACE_GREENHOUSE) {
      if (house) out.push(area);
    } else if (!room && !house && (areaIsGarden(area.typeId, area.bedShape) || areaUsedForGrowing(area.profile))) {
      out.push(area);
    }
  }
  return out;
}

export type Spots = { open: number; total: number };

export function spots(width: number, height: number, placed: number, spacingIn?: number | null): Spots | null {
  if (!(width > 0) || !(height > 0)) return null;
  const pitch = spacingIn && spacingIn > 0 ? spacingIn : 12;
  const cols = Math.floor(width / pitch);
  const rows = Math.floor(height / pitch);
  const total = Math.max(0, cols * rows);
  if (total <= 0) return null;
  return { open: Math.max(0, total - Math.max(0, placed)), total };
}

export function daysToHarvest(method: string | null | undefined, fields: unknown): number {
  const min = intField(fields, "days_to_maturity_min");
  const max = intField(fields, "days_to_maturity_max");
  const dtm = Math.max(min, max);
  if (dtm <= 0) return 0;
  return Math.max(1, dtm + dtmShiftDays(method ?? METHOD_DIRECT, fields));
}

function matchingWindows(method: string, all: Band[]): Band[] {
  const out: Band[] = [];
  if (method === METHOD_START_INDOORS) {
    addKind(out, all, "start_indoors");
    return out;
  }
  if (method === METHOD_TRANSPLANT || method === METHOD_BOUGHT) {
    addKind(out, all, "transplant");
    if (out.length === 0) addKind(out, all, "direct_sow");
    return out;
  }
  addKind(out, all, "direct_sow");
  addKind(out, all, "fall_sow");
  return out;
}

function harvestOf(all: Band[]): Band[] {
  const out: Band[] = [];
  addKind(out, all, "harvest");
  return out;
}

function addKind(out: Band[], all: Band[], kind: string): void {
  for (const band of all) if (band.kind === kind) out.push(band);
}

function stretchPlan(bands: PlanBand[], span: CalendarSpan): PlanBand[] {
  const weeks = GREENHOUSE_SEASON_STRETCH_WEEKS;
  const out: PlanBand[] = [];
  for (const band of bands) {
    const start = clampDay(span, addDays(band.start, -weeks * 7));
    const end = clampDay(span, addDays(band.end, weeks * 7));
    if (end < start) continue;
    out.push({ kind: band.kind, start, end });
  }
  return out;
}

function stretchCal(bands: Band[], span: CalendarSpan): Band[] {
  const weeks = GREENHOUSE_SEASON_STRETCH_WEEKS;
  const out: Band[] = [];
  for (const band of bands) {
    const start = clampDay(span, addDays(band.start, -weeks * 7));
    const end = clampDay(span, addDays(band.end, weeks * 7));
    if (end < start) continue;
    out.push({ ...band, start, end: end < start ? start : end });
  }
  return out;
}

function outdoorBars(frost: Frost | null, span: CalendarSpan, growRoom: boolean, frostFree: boolean): PlanBand[] {
  const out: PlanBand[] = [];
  if (growRoom) return out;
  for (let y = span.startYear; y <= lastYear(span); y++) {
    let start = "";
    let end = "";
    if (frostFree) {
      start = yearStart(y);
      end = yearEnd(y);
    } else if (frost && frostUsable(frost)) {
      start = frostOnYear(frost.lastSpring, y) ?? "";
      end = frostOnYear(frost.firstFall, y) ?? "";
      if (!start || !end || end < start) continue;
    } else {
      continue;
    }
    out.push({ kind: GROWING, start, end });
  }
  return out;
}

function frostFreeYear(sheet: unknown, year: number, ornamental: boolean): Band[] {
  if (ornamental) {
    const standin = emptyFrost();
    standin.lastSpring = "01-01";
    standin.firstFall = "12-31";
    standin.frostFree = false;
    standin.source = "you";
    return forType(sheet, standin, year, true);
  }
  const jan = yearStart(year);
  const dec = yearEnd(year);
  const min = intField(sheet, "days_to_maturity_min");
  const max = intField(sheet, "days_to_maturity_max");
  const dtm = Math.max(min, max);
  const out: Band[] = [];
  let plantEnd = dtm > 0 ? addDays(dec, -dtm) : dec;
  if (plantEnd < jan) plantEnd = addDays(jan, 14);
  if (hasField(sheet, "weeks_indoor_before")) out.push({ kind: "start_indoors", label: "Start indoors", start: jan, end: plantEnd });
  if (hasField(sheet, "transplant_offset_weeks")) out.push({ kind: "transplant", label: "Transplant", start: jan, end: plantEnd });
  if (hasField(sheet, "direct_sow_offset_weeks")) out.push({ kind: "direct_sow", label: "Sow", start: jan, end: plantEnd });
  if (dtm > 0) out.push({ kind: "harvest", label: "Harvest", start: addDays(jan, dtm), end: dec });
  return out;
}

function dimReasonOf(method: string, fields: unknown): string {
  if (method === METHOD_START_INDOORS && !hasField(fields, "weeks_indoor_before")) return "no_indoor";
  if (method === METHOD_DIRECT && !hasField(fields, "direct_sow_offset_weeks")) return "no_sow";
  return "short";
}

/** SeasonBuilderFragment.dimNote. Unknown keys stay blank so the screen never shows a raw key. */
export function dimNote(reason: string | null | undefined): string {
  if (reason === "short") return "Not great here: too short a season.";
  if (reason === "no_indoor") return "No indoor-start window on this plant.";
  if (reason === "no_sow") return "No outdoor sow window in your area.";
  return "";
}

function resolve(sheet: unknown, category: string, packetDays: number, canFetch: boolean): { fields: unknown; certainty: string; ladder: string } {
  const base = sheet && typeof sheet === "object" ? sheet : {};
  if (sheetHasTiming(base)) return { fields: base, certainty: CERT_SHEET, ladder: LADDER_READY };
  const guide = guideFields(category);
  if (packetDays > 0) {
    const src = sheetHasTiming(guide) ? guide : base;
    return { fields: withPacket(src, packetDays), certainty: CERT_PACKET, ladder: LADDER_READY };
  }
  if (canFetch) {
    if (sheetHasTiming(guide)) return { fields: guide, certainty: CERT_GUIDE, ladder: LADDER_FETCH };
    return { fields: base, certainty: CERT_NONE, ladder: LADDER_FETCH };
  }
  if (sheetHasTiming(guide)) return { fields: guide, certainty: CERT_GUIDE, ladder: LADDER_PACKET };
  return { fields: base, certainty: CERT_NONE, ladder: LADDER_DATE };
}

function withPacket(base: unknown, days: number): Record<string, unknown> {
  const out = { ...(typeof base === "object" && base && !Array.isArray(base) ? base as Record<string, unknown> : {}) };
  const n = Math.max(1, days);
  out.days_to_maturity_min = wrapField(n, 1);
  out.days_to_maturity_max = wrapField(n, 1);
  return out;
}
