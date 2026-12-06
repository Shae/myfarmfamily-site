import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";

/** Garden calendar windows. Dates follow PlantCalendar and GardenDates. */

export type Frost = {
  zone: string;
  lastSpring: string;
  firstFall: string;
  source: string;
  frostFree: boolean;
  station: string;
  distanceKm: string;
  lookupAttempted: boolean;
};

export type Band = {
  kind: string;
  label: string;
  start: string;
  end: string;
};

export const SOURCE_LOOKUP = "lookup";
export const SOURCE_YOU = "you";

const EMPTY_FROST: Frost = {
  zone: "",
  lastSpring: "",
  firstFall: "",
  source: "",
  frostFree: false,
  station: "",
  distanceKm: "",
  lookupAttempted: false,
};

export function fieldValue(fields: unknown, id: string): unknown {
  const obj = asObject(fields);
  const raw = obj[id];
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "v" in raw) return (raw as { v: unknown }).v;
  return raw;
}

/**
 * LocationProfileFields.gardenObject. An array (including the live `[]` shape),
 * a JSON string that starts with `[`, or anything that is not an object is an
 * empty garden profile. Object JSON is parsed and `_keys` is dropped.
 */
export function gardenFields(profile: unknown): Record<string, unknown> {
  if (profile == null) return {};
  if (typeof profile === "string") {
    const textValue = profile.trim();
    if (!textValue || textValue.startsWith("[")) return {};
    try {
      const parsed: unknown = JSON.parse(textValue);
      if (typeof parsed === "string") return {};
      return gardenFields(parsed);
    } catch {
      return {};
    }
  }
  if (Array.isArray(profile) || typeof profile !== "object") return {};
  const copy = { ...(profile as Record<string, unknown>) };
  delete copy._keys;
  return copy;
}

export function parseFrost(profile: unknown): Frost {
  const fields = gardenFields(profile);
  return {
    zone: text(fieldValue(fields, "garden_usda_zone")),
    lastSpring: normalizeMd(text(fieldValue(fields, "garden_last_spring_frost"))),
    firstFall: normalizeMd(text(fieldValue(fields, "garden_first_fall_frost"))),
    source: text(fieldValue(fields, "garden_frost_source")).toLowerCase(),
    frostFree: truthy(fieldValue(fields, "garden_frost_free")),
    station: text(fieldValue(fields, "garden_frost_station")),
    distanceKm: text(fieldValue(fields, "garden_frost_distance_km")),
    lookupAttempted: truthy(fieldValue(fields, "garden_frost_lookup_attempted")),
  };
}

/** GardenFrost.fromLookup JSON from garden_frost_for_postal. */
export function frostFromLookup(json: unknown): Frost {
  const row = asObject(json);
  if (!truthy(row.found)) return { ...EMPTY_FROST };
  return {
    zone: text(row.usda_zone),
    lastSpring: normalizeMd(firstText(row, "last_spring_md", "last_spring_frost")),
    firstFall: normalizeMd(firstText(row, "first_fall_md", "first_fall_frost")),
    station: text(row.station_name),
    distanceKm: distanceText(row.station_distance_km),
    frostFree: truthy(row.frost_free),
    source: SOURCE_LOOKUP,
    lookupAttempted: false,
  };
}

/** GardenFrost.mergeLookup: source you keeps zone and dates. */
export function mergeLookup(current: Frost, looked: Frost): Frost {
  if (current.source === SOURCE_YOU) return { ...current };
  return { ...looked, source: SOURCE_LOOKUP };
}

/** GardenFrost.writeInto: writes lookup or typed frost onto a Place profile. */
export function writeFrost(profile: unknown, frost: Frost, at = Date.now()): Record<string, unknown> {
  const next = { ...asObject(profile) };
  putOrClear(next, "garden_usda_zone", frost.zone.trim(), at);
  putOrClear(next, "garden_last_spring_frost", normalizeMd(frost.lastSpring), at);
  putOrClear(next, "garden_first_fall_frost", normalizeMd(frost.firstFall), at);
  putOrClear(next, "garden_frost_source", frost.source.trim() || SOURCE_LOOKUP, at);
  putOrClear(next, "garden_frost_station", frost.station.trim(), at);
  putOrClear(next, "garden_frost_distance_km", frost.distanceKm.trim(), at);
  next.garden_frost_free = { v: frost.frostFree ? "true" : "false", t: at };
  if (frost.lookupAttempted) next.garden_frost_lookup_attempted = { v: "true", t: at };
  return next;
}

export function emptyFrost(): Frost {
  return { ...EMPTY_FROST };
}

export function displayMd(md: string): string {
  const day = frostOnYear(md, 2000);
  if (!day) return "";
  const [, month, date] = day.split("-").map(Number);
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[month - 1] ?? ""} ${date}`.trim();
}

export function frostUsable(frost: Frost): boolean {
  if (!frost.lastSpring || !frost.firstFall) return false;
  return !frost.frostFree || frost.source === "you";
}

/** GardenFrost.present: a zone, a date, a frost-free flag, or a station. */
export function frostPresent(frost: Frost): boolean {
  return Boolean(frost.zone || frost.lastSpring || frost.firstFall || frost.frostFree || frost.station);
}

export function frostOnYear(md: string, year: number): string | null {
  const norm = normalizeMd(md);
  if (!norm) return null;
  const [month, day] = norm.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return iso(date);
}

/** Writes the frost the owner typed onto a Place, keeping the other profile fields. */
export function withFrost(profile: unknown, frost: { zone: string; lastSpring: string; firstFall: string }, at = Date.now()): Record<string, unknown> {
  const next = { ...asObject(profile) };
  put(next, "garden_usda_zone", frost.zone.trim(), at);
  put(next, "garden_last_spring_frost", normalizeMd(frost.lastSpring), at);
  put(next, "garden_first_fall_frost", normalizeMd(frost.firstFall), at);
  put(next, "garden_frost_source", "you", at);
  put(next, "garden_frost_free", "false", at);
  return next;
}

export function hasSeedTiming(fields: unknown): boolean {
  return hasField(fields, "weeks_indoor_before")
    || hasField(fields, "transplant_offset_weeks")
    || hasField(fields, "direct_sow_offset_weeks");
}

/** PlantCalendar.forType. Ornamental sheets add bloom, then seed windows. */
export function forType(fields: unknown, frost: Frost, year: number, ornamental = false): Band[] {
  if (ornamental) return ornamentalYear(fields, frost, year);
  return typeBands(fields, frost, year);
}

export function typeBands(fields: unknown, frost: Frost, year: number): Band[] {
  if (!frostUsable(frost)) return [];
  const last = frostOnYear(frost.lastSpring, year);
  const first = frostOnYear(frost.firstFall, year);
  if (!last || !first) return [];
  if (hasMonth(fields, "harvest_season_start_month") && !annual(fields)) {
    const season = seasonHarvest(fields, year);
    return season ? [season] : [];
  }
  const out: Band[] = [];
  const indoor = indoorBand(fields, last);
  const transplant = transplantBand(fields, last);
  const sow = sowBand(fields, last, first);
  const fall = fallBand(fields, first);
  for (const band of [indoor, transplant, sow, fall]) {
    if (!band) continue;
    out.push(band);
    const harvest = harvestBand(band, fields, first);
    if (harvest) out.push(harvest);
  }
  return out;
}

export function plantingSpan(input: {
  startedOn: string;
  method: string;
  harvestStart: string;
  harvestEnd: string;
  fields: unknown;
}): { start: string; end: string } | null {
  const storedStart = dateOnly(input.harvestStart);
  const storedEnd = dateOnly(input.harvestEnd);
  if (storedStart) return { start: storedStart, end: storedEnd || storedStart };
  const started = dateOnly(input.startedOn);
  if (!started) return null;
  const window = harvestWindow(started, input.method, input.fields);
  if (window) return window;
  return { start: started, end: started };
}

export function yearFraction(day: string, year: number): number {
  const start = Date.parse(`${year}-01-01T00:00:00Z`);
  const end = Date.parse(`${year + 1}-01-01T00:00:00Z`);
  const at = Date.parse(`${dateOnly(day) || `${year}-01-01`}T00:00:00Z`);
  return Math.min(1, Math.max(0, (at - start) / (end - start)));
}

export function bandLabel(kind: string): string {
  if (kind === "start_indoors") return "Start indoors";
  if (kind === "transplant") return "Transplant";
  if (kind === "direct_sow" || kind === "fall_sow") return "Sow";
  if (kind === "bloom") return "Blooms";
  return "Harvest";
}

function ornamentalYear(fields: unknown, frost: Frost, year: number): Band[] {
  const out: Band[] = [];
  const bloom = bloomFromSheet(fields, year);
  if (bloom) out.push(bloom);
  if (!hasSeedTiming(fields)) return out;
  if (!frostUsable(frost)) return out;
  const last = frostOnYear(frost.lastSpring, year);
  const first = frostOnYear(frost.firstFall, year);
  if (!last || !first) return out;
  for (const item of [indoorBand(fields, last), transplantBand(fields, last), sowBand(fields, last, first)]) {
    if (item) out.push(item);
  }
  return out;
}

function bloomFromSheet(fields: unknown, year: number): Band | null {
  if (!hasMonth(fields, "bloom_start_month")) return null;
  const startMonth = intField(fields, "bloom_start_month");
  let endMonth = hasField(fields, "bloom_end_month") ? intField(fields, "bloom_end_month") : startMonth;
  if (startMonth < 1 || startMonth > 12) return null;
  if (endMonth < 1 || endMonth > 12) endMonth = startMonth;
  const start = iso(new Date(Date.UTC(year, startMonth - 1, 1)));
  const endYear = endMonth >= startMonth ? year : year + 1;
  const end = addDays(iso(new Date(Date.UTC(endYear, endMonth, 1))), -1);
  return band("bloom", start, end);
}

function indoorBand(fields: unknown, lastSpring: string): Band | null {
  if (!hasField(fields, "weeks_indoor_before")) return null;
  const center = addDays(lastSpring, -intField(fields, "weeks_indoor_before") * 7);
  return band("start_indoors", addDays(center, -7), addDays(center, 7));
}

function transplantBand(fields: unknown, lastSpring: string): Band | null {
  if (!hasField(fields, "transplant_offset_weeks")) return null;
  const start = addDays(lastSpring, intField(fields, "transplant_offset_weeks") * 7);
  return band("transplant", start, addDays(start, 14));
}

function sowBand(fields: unknown, lastSpring: string, firstFall: string): Band | null {
  if (!hasField(fields, "direct_sow_offset_weeks")) return null;
  const start = addDays(lastSpring, intField(fields, "direct_sow_offset_weeks") * 7);
  let end = addDays(start, 14);
  if (hasField(fields, "days_to_maturity_max") || hasField(fields, "days_to_maturity_min")) {
    let dtm = intField(fields, "days_to_maturity_max");
    if (dtm <= 0) dtm = intField(fields, "days_to_maturity_min");
    const harvest = Math.max(0, intField(fields, "harvest_period_days"));
    end = addDays(firstFall, -(dtm + harvest));
  }
  if (end < start) end = addDays(start, 14);
  return band("direct_sow", start, end);
}

function fallBand(fields: unknown, firstFall: string): Band | null {
  if (!boolField(fields, "fall_crop_allowed") || !hasField(fields, "weeks_before_first_frost")) return null;
  const start = addDays(firstFall, -intField(fields, "weeks_before_first_frost") * 7);
  return band("fall_sow", start, addDays(start, 14));
}

function seasonHarvest(fields: unknown, year: number): Band | null {
  const startMonth = intField(fields, "harvest_season_start_month");
  if (startMonth < 1 || startMonth > 12) return null;
  let endMonth = hasField(fields, "harvest_season_end_month") ? intField(fields, "harvest_season_end_month") : startMonth;
  if (endMonth < 1 || endMonth > 12) endMonth = startMonth;
  const start = iso(new Date(Date.UTC(year, startMonth - 1, 1)));
  const endYear = endMonth >= startMonth ? year : year + 1;
  const end = addDays(iso(new Date(Date.UTC(endYear, endMonth, 1))), -1);
  return band("harvest", start, end);
}

function harvestBand(window: Band, fields: unknown, firstFall: string): Band | null {
  const method = window.kind === "start_indoors" ? "start_indoors" : window.kind === "transplant" ? "transplant" : "direct_sow";
  const from = harvestWindow(window.start, method, fields);
  const to = harvestWindow(window.end, method, fields);
  let start = from?.start ?? null;
  let end = to?.end ?? to?.start ?? from?.end ?? null;
  if (!start && !end) return null;
  if (!start) start = end;
  if (!end || !start) return null;
  if (tender(fields) && end > firstFall) end = firstFall;
  if (tender(fields) && start > firstFall) return null;
  if (end < start) return null;
  return band("harvest", start, end);
}

function harvestWindow(startedOn: string, method: string, fields: unknown): { start: string; end: string } | null {
  let min = intField(fields, "days_to_maturity_min");
  let max = intField(fields, "days_to_maturity_max");
  if (min <= 0 && max <= 0) return null;
  if (max <= 0) max = min;
  if (min <= 0) min = max;
  const shift = dtmShift(method, fields);
  return { start: addDays(startedOn, min + shift), end: addDays(startedOn, max + shift) };
}

function dtmShift(method: string, fields: unknown): number {
  const from = text(fieldValue(fields, "dtm_from")).toLowerCase();
  const indoor = intField(fields, "weeks_indoor_before");
  if (from === "transplant" && method === "start_indoors" && indoor !== 0) return indoor * 7;
  if (from === "seed" && (method === "transplant" || method === "bought_start") && indoor !== 0) return -(indoor * 7);
  return 0;
}

function annual(fields: unknown): boolean {
  const life = text(fieldValue(fields, "life_cycle")).toLowerCase();
  return life === "annual" || life === "biennial";
}

function tender(fields: unknown): boolean {
  return text(fieldValue(fields, "frost_tolerance")).toLowerCase() === "tender";
}

function hasMonth(fields: unknown, id: string): boolean {
  if (!hasField(fields, id)) return false;
  const month = intField(fields, id);
  return month >= 1 && month <= 12;
}

function hasField(fields: unknown, id: string): boolean {
  const raw = fieldValue(fields, id);
  return raw != null && String(raw).trim() !== "" && String(raw) !== "null";
}

function boolField(fields: unknown, id: string): boolean {
  if (!hasField(fields, id)) return false;
  const raw = fieldValue(fields, id);
  if (raw === true) return true;
  const textValue = String(raw).trim().toLowerCase();
  return textValue === "true" || textValue === "yes" || textValue === "1";
}

function intField(fields: unknown, id: string): number {
  const raw = fieldValue(fields, id);
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.round(raw);
  const textValue = text(raw);
  if (!textValue) return 0;
  const number = Number(textValue);
  return Number.isFinite(number) ? Math.round(number) : 0;
}

function band(kind: string, start: string, end: string): Band {
  const finish = end < start ? start : end;
  return { kind, label: bandLabel(kind), start, end: finish };
}

function put(target: Record<string, unknown>, id: string, value: string, at: number): void {
  if (!value) return;
  target[id] = { v: value, t: at };
}

function putOrClear(target: Record<string, unknown>, id: string, value: string, at: number): void {
  if (!value) {
    target[id] = { v: null, t: at };
    return;
  }
  target[id] = { v: value, t: at };
}

function firstText(row: Record<string, unknown>, a: string, b: string): string {
  const left = text(row[a]);
  if (left && left.toLowerCase() !== "null") return left;
  return text(row[b]);
}

function distanceText(raw: unknown): string {
  if (raw == null) return "";
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw === Math.trunc(raw) ? String(Math.trunc(raw)) : raw.toFixed(1);
  }
  const value = text(raw);
  return value.toLowerCase() === "null" ? "" : value;
}

function normalizeMd(raw: string): string {
  const textValue = raw.trim().replace(/\//g, "-");
  const piece = textValue.length >= 10 && textValue[4] === "-" ? textValue.slice(5, 10) : textValue;
  const parts = piece.split("-");
  if (parts.length !== 2) return "";
  const month = Number(parts[0]);
  const day = Number(parts[1]);
  if (!Number.isInteger(month) || !Number.isInteger(day)) return "";
  const date = new Date(Date.UTC(2000, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addDays(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return iso(new Date(Date.UTC(year, month - 1, date + days)));
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateOnly(value: string): string {
  const textValue = value.trim();
  return /^\d{4}-\d{2}-\d{2}/.test(textValue) ? textValue.slice(0, 10) : "";
}

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};
}

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

export type GardenPlace = {
  id: string;
  name: string;
  kind: string;
  postal: string;
  frost: Frost;
  profile: unknown;
};

export type GardenArea = {
  id: string;
  name: string;
  locationId: string;
  typeId: string;
  profile: unknown;
  bedShape: string;
};

export type GardenType = {
  id: string;
  name: string;
  category: string;
  icon: string;
  varietySlug: string;
  cardName: string;
  createdAt: string;
  templateId: string;
  fields: unknown;
  archived: boolean;
  removed: boolean;
};

export type GardenPlanting = {
  id: string;
  label: string;
  typeId: string;
  areaId: string;
  startedOn: string;
  method: string;
  harvestStart: string;
  harvestEnd: string;
  stage: string;
  status: string;
  growingMethod: string;
  seriesId: string;
  seriesIndex: number;
  targetHarvestOn: string;
  seedLotId: string;
  countStart: number;
  unit: string;
  notes: string;
  endedOn: string;
  archived: boolean;
  removed: boolean;
};

export type GardenSource = {
  places: GardenPlace[];
  areas: GardenArea[];
  types: GardenType[];
  plantings: GardenPlanting[];
  error: string;
};

export async function loadGardenSource(): Promise<GardenSource> {
  if (readPreview()) return previewGarden();
  const db = getSupabase();
  const [places, areas, types, plantings] = await Promise.all([
    db.from("locations").select("id,name,kind,postal,profile_fields,archived_at").is("archived_at", null).order("name").limit(200),
    db.from("areas").select("id,name,location_id,type_id,profile_fields,bed_shape,archived_at").is("archived_at", null).limit(500),
    db.from("plant_types").select("id,name,category,icon,variety_slug,card_name,created_at,profile_template_id,profile_fields,archived_at,removed_at").is("archived_at", null).is("removed_at", null).order("name").limit(500),
    db.from("plantings").select("id,label,plant_type_id,area_id,started_on,method,expected_harvest_start,expected_harvest_end,stage,status,growing_method,series_id,series_index,target_harvest_on,seed_lot_id,count_start,unit,notes,ended_on,archived_at,removed_at").is("archived_at", null).is("removed_at", null).limit(500),
  ]);
  const error = places.error?.message || areas.error?.message || types.error?.message || plantings.error?.message || "";
  return {
    places: rows(places.data).map(mapPlace),
    areas: rows(areas.data).map(mapArea),
    types: rows(types.data).map(mapType),
    plantings: rows(plantings.data).map(mapPlanting),
    error,
  };
}

export async function savePlaceFrost(
  place: { id: string; profile: unknown },
  frost: { zone: string; lastSpring: string; firstFall: string },
): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!normalizeMd(frost.lastSpring) || !normalizeMd(frost.firstFall)) {
    return { ok: false, message: "Frost dates use a month and day, like 04-15." };
  }
  const { error } = await getSupabase().from("locations").update({ profile_fields: withFrost(place.profile, frost) }).eq("id", place.id);
  if (error) return { ok: false, message: "Couldn't save those frost dates." };
  return { ok: true };
}

/** GardenCalendarFragment.bindArea lists an Area only when a planting uses it. */
export function calendarAreas<T extends { id: string; locationId: string }>(
  areas: T[],
  plantings: { areaId: string }[],
  locationId: string,
): T[] {
  const used = new Set(plantings.map((row) => row.areaId).filter(Boolean));
  return areas.filter((area) => area.locationId === locationId && used.has(area.id));
}

function previewGarden(): GardenSource {
  const profile = withFrost({}, { zone: "6b", lastSpring: "04-15", firstFall: "10-15" }, 1);
  return {
    places: [{ id: "home", name: "Home", kind: "home", postal: "12534", frost: parseFrost(profile), profile }],
    areas: [{ id: "bed", name: "Kitchen bed", locationId: "home", typeId: "area_garden_bed", profile: {}, bedShape: "" }],
    types: [{
      id: "tomato",
      name: "Tomato",
      category: "vegetable",
      icon: "tomato",
      varietySlug: "",
      cardName: "",
      createdAt: "",
      templateId: "",
      fields: { weeks_indoor_before: { v: 6 }, life_cycle: { v: "annual" }, days_to_maturity_min: { v: 60 } },
      archived: false,
      removed: false,
    }],
    plantings: [{
      id: "p1",
      label: "Window tomatoes",
      typeId: "tomato",
      areaId: "bed",
      startedOn: "2026-03-01",
      method: "start_indoors",
      harvestStart: "2026-07-01",
      harvestEnd: "2026-08-15",
      stage: "Planned",
      status: "active",
      growingMethod: "",
      seriesId: "",
      seriesIndex: 0,
      targetHarvestOn: "2026-07-01",
      seedLotId: "",
      countStart: 4,
      unit: "plants",
      notes: "",
      endedOn: "",
      archived: false,
      removed: false,
    }],
    error: "",
  };
}

function mapPlace(row: Record<string, unknown>): GardenPlace {
  return {
    id: text(row.id),
    name: text(row.name) || "Place",
    kind: text(row.kind),
    postal: text(row.postal),
    frost: parseFrost(row.profile_fields),
    profile: row.profile_fields,
  };
}

function mapArea(row: Record<string, unknown>): GardenArea {
  return {
    id: text(row.id),
    name: text(row.name),
    locationId: text(row.location_id),
    typeId: text(row.type_id),
    profile: row.profile_fields,
    bedShape: typeof row.bed_shape === "string" ? row.bed_shape : row.bed_shape ? JSON.stringify(row.bed_shape) : "",
  };
}

function mapType(row: Record<string, unknown>): GardenType {
  return {
    id: text(row.id),
    name: text(row.name) || "Plant",
    category: text(row.category),
    icon: text(row.icon),
    varietySlug: text(row.variety_slug),
    cardName: text(row.card_name),
    createdAt: text(row.created_at),
    templateId: text(row.profile_template_id),
    fields: row.profile_fields,
    archived: Boolean(row.archived_at),
    removed: Boolean(row.removed_at),
  };
}

function mapPlanting(row: Record<string, unknown>): GardenPlanting {
  return {
    id: text(row.id),
    label: text(row.label),
    typeId: text(row.plant_type_id),
    areaId: text(row.area_id),
    startedOn: text(row.started_on),
    method: text(row.method),
    harvestStart: text(row.expected_harvest_start),
    harvestEnd: text(row.expected_harvest_end),
    stage: text(row.stage),
    status: text(row.status),
    growingMethod: text(row.growing_method),
    seriesId: text(row.series_id),
    seriesIndex: Number(row.series_index) || 0,
    targetHarvestOn: text(row.target_harvest_on),
    seedLotId: text(row.seed_lot_id),
    countStart: Number(row.count_start) || 0,
    unit: text(row.unit) || "plants",
    notes: text(row.notes),
    endedOn: text(row.ended_on),
    archived: Boolean(row.archived_at),
    removed: Boolean(row.removed_at),
  };
}

/** GardenPlaces.garden without GPS: first Place with usable or present frost, else home, else first. */
export function gardenPlace<T extends { id: string; kind?: string; frost: Frost }>(places: T[]): T | undefined {
  const withFrost = places.find((place) => frostUsable(place.frost) || frostPresent(place.frost));
  if (withFrost) return withFrost;
  const home = places.find((place) => (place.kind ?? "").toLowerCase() === "home");
  return home ?? places[0];
}

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function truthy(value: unknown): boolean {
  if (value === true) return true;
  const textValue = text(value).toLowerCase();
  return textValue === "true" || textValue === "1" || textValue === "yes";
}
