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
};

export type Band = {
  kind: string;
  label: string;
  start: string;
  end: string;
};

const EMPTY_FROST: Frost = { zone: "", lastSpring: "", firstFall: "", source: "", frostFree: false };

export function fieldValue(fields: unknown, id: string): unknown {
  const obj = asObject(fields);
  const raw = obj[id];
  if (raw && typeof raw === "object" && !Array.isArray(raw) && "v" in raw) return (raw as { v: unknown }).v;
  return raw;
}

export function parseFrost(profile: unknown): Frost {
  const fields = asObject(profile);
  return {
    zone: text(fieldValue(fields, "garden_usda_zone")),
    lastSpring: normalizeMd(text(fieldValue(fields, "garden_last_spring_frost"))),
    firstFall: normalizeMd(text(fieldValue(fields, "garden_first_fall_frost"))),
    source: text(fieldValue(fields, "garden_frost_source")).toLowerCase(),
    frostFree: truthy(fieldValue(fields, "garden_frost_free")),
  };
}

export function frostUsable(frost: Frost): boolean {
  if (!frost.lastSpring || !frost.firstFall) return false;
  return !frost.frostFree || frost.source === "you";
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

export type GardenSource = {
  places: { id: string; name: string; frost: Frost; profile: unknown }[];
  areas: { id: string; name: string; locationId: string }[];
  types: { id: string; name: string; fields: unknown }[];
  plantings: { id: string; label: string; typeId: string; areaId: string; startedOn: string; method: string; harvestStart: string; harvestEnd: string }[];
  error: string;
};

export async function loadGardenSource(): Promise<GardenSource> {
  if (readPreview()) return previewGarden();
  const db = getSupabase();
  const [places, areas, types, plantings] = await Promise.all([
    db.from("locations").select("id,name,profile_fields,archived_at").is("archived_at", null).order("name").limit(200),
    db.from("areas").select("id,name,location_id").limit(500),
    db.from("plant_types").select("id,name,profile_fields,archived_at").is("archived_at", null).order("name").limit(500),
    db.from("plantings").select("id,label,plant_type_id,area_id,started_on,method,expected_harvest_start,expected_harvest_end,archived_at,removed_at").is("archived_at", null).is("removed_at", null).limit(500),
  ]);
  const error = places.error?.message || areas.error?.message || types.error?.message || plantings.error?.message || "";
  return {
    places: rows(places.data).map((row) => ({
      id: text(row.id),
      name: text(row.name) || "Place",
      frost: parseFrost(row.profile_fields),
      profile: row.profile_fields,
    })),
    areas: rows(areas.data).map((row) => ({ id: text(row.id), name: text(row.name), locationId: text(row.location_id) })),
    types: rows(types.data).map((row) => ({ id: text(row.id), name: text(row.name) || "Plant", fields: row.profile_fields })),
    plantings: rows(plantings.data).map((row) => ({
      id: text(row.id),
      label: text(row.label),
      typeId: text(row.plant_type_id),
      areaId: text(row.area_id),
      startedOn: text(row.started_on),
      method: text(row.method),
      harvestStart: text(row.expected_harvest_start),
      harvestEnd: text(row.expected_harvest_end),
    })),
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
    places: [{ id: "home", name: "Home", frost: parseFrost(profile), profile }],
    areas: [{ id: "bed", name: "Kitchen bed", locationId: "home" }],
    types: [{ id: "tomato", name: "Tomato", fields: { weeks_indoor_before: { v: 6 }, life_cycle: { v: "annual" }, days_to_maturity_min: { v: 60 } } }],
    plantings: [{ id: "p1", label: "Window tomatoes", typeId: "tomato", areaId: "bed", startedOn: "2026-03-01", method: "start_indoors", harvestStart: "2026-07-01", harvestEnd: "2026-08-15" }],
    error: "",
  };
}

function rows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function truthy(value: unknown): boolean {
  if (value === true) return true;
  const textValue = text(value).toLowerCase();
  return textValue === "true" || textValue === "1" || textValue === "yes";
}
