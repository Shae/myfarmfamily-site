/** SeasonPlan + CalendarGrouping. Pure: planting dates + type sheet + frost. */

import { frostOnYear, frostUsable, type Frost } from "./garden-calendar";
import {
  addDays,
  GROW_GREENHOUSE,
  GROW_HYDRO,
  GROW_INDOOR,
  harvestFromStart,
  hasField,
  intField,
  METHOD_BOUGHT,
  METHOD_EXISTING,
  METHOD_START_INDOORS,
  METHOD_TRANSPLANT,
  nz,
  parseIso,
  shortDate,
  STAGE_DONE,
  STAGE_FAILED,
  STAGE_PLANNED,
  STATUS_ACTIVE,
  STATUS_DONE,
  STATUS_FAILED,
  yearEnd,
  yearStart,
} from "./season-dates";

export const INDOOR = "indoor";
export const TRANSPLANT = "transplant";
export const SOW = "sow";
export const GROWING = "growing";
export const HARVEST = "harvest";
export const BLOOM = "bloom";
export const FROST_KIND = "frost";

export const FILTER_ALL = "";
export const FILTER_PLACE = "p:";
export const FILTER_AREA = "a:";

export const ORNAMENTAL_TEMPLATE = "plant_ornamental";

export type PlanBand = { kind: string; start: string; end: string };

export type PlanPlanting = {
  id: string;
  label: string;
  typeId: string;
  areaId: string;
  startedOn: string;
  method: string;
  harvestStart: string;
  harvestEnd: string;
  targetHarvestOn?: string;
  stage: string;
  status: string;
  seriesId: string;
  seriesIndex: number;
  archived: boolean;
  removed: boolean;
};

export type PlanType = {
  id: string;
  name: string;
  category: string;
  icon?: string;
  templateId?: string;
  varietySlug?: string;
  fields: unknown;
};

export type PlanArea = { id: string; name: string; locationId: string };
export type PlanPlace = { id: string; name: string };

export type PlanRow = {
  plantingId: string;
  label: string;
  areaId: string;
  locationId: string;
  groupKey: string;
  groupTitle: string;
  bands: PlanBand[];
  contentDescription: string;
};

export type PlanGroup = { key: string; title: string; rows: PlanRow[] };
export type PlanFilter = { id: string; label: string };

export type PlantingRow = {
  plantingId: string;
  bedName: string;
  variety: string;
  offsetWeeks: number;
  seriesId: string;
  seriesIndex: number;
  bands: PlanBand[];
  contentDescription: string;
  plantName: string;
};

export type PlantGroup = {
  plantTypeId: string;
  plantName: string;
  iconKey: string;
  plantings: PlantingRow[];
};

export function visible(row: PlanPlanting | null | undefined): boolean {
  if (!row || row.archived || row.removed) return false;
  const status = nz(row.status);
  if (status && status !== STATUS_ACTIVE && nz(row.stage).toLowerCase() !== STAGE_PLANNED.toLowerCase()) return false;
  const stage = nz(row.stage);
  return stage.toLowerCase() !== STAGE_DONE.toLowerCase()
    && stage.toLowerCase() !== STAGE_FAILED.toLowerCase()
    && status !== STATUS_DONE
    && status !== STATUS_FAILED;
}

export function frostBands(frost: Frost | null | undefined, year: number): PlanBand[] {
  const out: PlanBand[] = [];
  if (!frost || !frostUsable(frost)) return out;
  const spring = frostOnYear(frost.lastSpring, year);
  const fall = frostOnYear(frost.firstFall, year);
  const jan = yearStart(year);
  const dec = yearEnd(year);
  if (spring && spring >= jan) out.push(band(FROST_KIND, jan, spring));
  if (fall && fall <= dec) out.push(band(FROST_KIND, fall, dec));
  return out;
}

export function frostBandsSpan(frost: Frost | null | undefined, startYear: number, years = 2): PlanBand[] {
  const out: PlanBand[] = [];
  const n = Math.max(1, years);
  for (let i = 0; i < n; i++) out.push(...frostBands(frost, startYear + i));
  return out;
}

export function frostBandsForSpan(frost: Frost | null | undefined, span: { startYear: number; yearCount: number }): PlanBand[] {
  return frostBandsSpan(frost, span.startYear, span.yearCount);
}

export function ornamental(type: PlanType | null | undefined): boolean {
  if (!type) return false;
  const pin = nz(type.templateId);
  if (pin === ORNAMENTAL_TEMPLATE) return true;
  if (pin === "plant_v1" || pin === "plant") return false;
  const cat = nz(type.category).toLowerCase();
  return cat === "houseplant" || cat === "ornamental_flower" || cat === "shrub_vine" || cat === "succulent_cactus";
}

export function bloomBand(fields: unknown, year: number): PlanBand | null {
  if (!hasField(fields, "bloom_start_month")) return null;
  const startMonth = intField(fields, "bloom_start_month");
  let endMonth = hasField(fields, "bloom_end_month") ? intField(fields, "bloom_end_month") : startMonth;
  if (startMonth < 1 || startMonth > 12) return null;
  if (endMonth < 1 || endMonth > 12) endMonth = startMonth;
  const start = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const endYear = endMonth >= startMonth ? year : year + 1;
  const end = lastOfMonth(endYear, endMonth);
  return band(BLOOM, start, end);
}

export function plantingBands(planting: PlanPlanting, type: PlanType | null, fields: unknown): PlanBand[] {
  const out: PlanBand[] = [];
  const started = parseIso(planting.startedOn);
  if (!started) return out;
  const sheet = fields ?? type?.fields ?? {};
  const method = nz(planting.method);
  const indoorDays = Math.max(0, intField(sheet, "weeks_indoor_before") * 7);
  let outdoorStart = started;
  let outdoorEnd = addDays(started, 13);
  let outdoorKind = SOW;
  if (method === METHOD_START_INDOORS) {
    const days = indoorDays > 0 ? indoorDays : 14;
    const indoorEnd = addDays(started, days - 1);
    out.push(band(INDOOR, started, indoorEnd));
    outdoorStart = addDays(indoorEnd, 1);
    outdoorEnd = addDays(outdoorStart, 13);
    outdoorKind = TRANSPLANT;
  } else if (method === METHOD_TRANSPLANT || method === METHOD_BOUGHT) {
    outdoorKind = TRANSPLANT;
  }
  if (method !== METHOD_EXISTING) out.push(band(outdoorKind, outdoorStart, outdoorEnd));
  const isOrnamental = ornamental(type);
  let harvestStart = isOrnamental ? "" : parseIso(planting.harvestStart);
  let harvestEnd = isOrnamental ? "" : parseIso(planting.harvestEnd);
  if (!isOrnamental && !harvestStart && !harvestEnd) {
    const window = harvestFromStart(started, method, sheet);
    harvestStart = window?.start ?? "";
    harvestEnd = window?.end ?? "";
  }
  let bloomStart = "";
  let bloomEnd = "";
  if (isOrnamental) {
    const bloom = bloomBand(sheet, Number(started.slice(0, 4)));
    if (bloom) {
      bloomStart = bloom.start;
      bloomEnd = bloom.end;
    }
  }
  const growStart = method === METHOD_EXISTING ? started : addDays(outdoorEnd, 1);
  let growEnd = "";
  if (bloomStart) growEnd = addDays(bloomStart, -1);
  else if (harvestStart) growEnd = addDays(harvestStart, -1);
  else growEnd = addDays(growStart, 89);
  if (growEnd >= growStart) out.push(band(GROWING, growStart, growEnd));
  if (bloomStart && bloomEnd) out.push(band(BLOOM, bloomStart, bloomEnd));
  if (harvestStart || harvestEnd) {
    const hs = harvestStart || harvestEnd;
    const he = harvestEnd || harvestStart;
    if (hs && he) out.push(band(HARVEST, hs, he));
  }
  return out;
}

export function planGroups(
  plantings: PlanPlanting[] | null,
  types: PlanType[] | null,
  areas: PlanArea[] | null,
  locations: PlanPlace[] | null,
  filterId: string | null,
): PlanGroup[] {
  const filter = filterId ?? FILTER_ALL;
  const typeMap = indexBy(types, (row) => row.id);
  const areaMap = indexBy(areas, (row) => row.id);
  const locMap = indexBy(locations, (row) => row.id);
  const buckets = new Map<string, PlanRow[]>();
  const titles = new Map<string, string>();
  if (!plantings) return [];
  for (const planting of plantings) {
    if (!visible(planting)) continue;
    const area = areaMap.get(nz(planting.areaId));
    const locationId = area ? nz(area.locationId) : "";
    if (!matches(filter, planting, locationId)) continue;
    const loc = locMap.get(locationId);
    const placeName = loc ? nz(loc.name) : "";
    const areaName = area ? nz(area.name) : "";
    const title = groupTitle(placeName, areaName);
    const groupKey = nz(planting.areaId) ? `${FILTER_AREA}${planting.areaId}` : `${FILTER_PLACE}${locationId}`;
    const type = typeMap.get(nz(planting.typeId));
    const bandList = plantingBands(planting, type ?? null, type?.fields);
    let label = nz(planting.label);
    if (!label && type) label = nz(type.name);
    const row: PlanRow = {
      plantingId: nz(planting.id),
      label,
      areaId: nz(planting.areaId),
      locationId,
      groupKey,
      groupTitle: title,
      bands: bandList,
      contentDescription: describe(label, bandList),
    };
    const bucket = buckets.get(groupKey) ?? [];
    if (!buckets.has(groupKey)) {
      buckets.set(groupKey, bucket);
      titles.set(groupKey, title);
    }
    bucket.push(row);
  }
  return [...buckets.entries()].map(([key, rows]) => ({ key, title: titles.get(key) ?? "", rows }));
}

export function planFilters(
  plantings: PlanPlanting[] | null,
  areas: PlanArea[] | null,
  locations: PlanPlace[] | null,
  allLabel: string,
): PlanFilter[] {
  const out: PlanFilter[] = [{ id: FILTER_ALL, label: allLabel }];
  const areaMap = indexBy(areas, (row) => row.id);
  const locMap = indexBy(locations, (row) => row.id);
  const places = new Map<string, string>();
  const beds = new Map<string, string>();
  if (plantings) {
    for (const planting of plantings) {
      if (!visible(planting)) continue;
      const area = areaMap.get(nz(planting.areaId));
      const locationId = area ? nz(area.locationId) : "";
      const loc = locMap.get(locationId);
      if (loc && locationId) {
        const name = nz(loc.name);
        if (name) places.set(locationId, name);
      }
      if (area && nz(planting.areaId)) {
        beds.set(planting.areaId, groupTitle(loc ? nz(loc.name) : "", nz(area.name)));
      }
    }
  }
  for (const [id, label] of places) out.push({ id: FILTER_PLACE + id, label });
  for (const [id, label] of beds) out.push({ id: FILTER_AREA + id, label });
  return out;
}

export function shiftIso(iso: string | null | undefined, days: number): string {
  const day = parseIso(iso);
  if (!day) return iso == null ? "" : iso;
  return addDays(day, days);
}

export function shiftByDays<T extends { startedOn: string; harvestStart: string; harvestEnd: string; targetHarvestOn?: string }>(planting: T | null, days: number): T | null {
  if (!planting || days === 0) return planting;
  planting.startedOn = shiftIso(planting.startedOn, days);
  planting.harvestStart = shiftIso(planting.harvestStart, days);
  planting.harvestEnd = shiftIso(planting.harvestEnd, days);
  planting.targetHarvestOn = shiftIso(planting.targetHarvestOn ?? "", days);
  return planting;
}

export function daysBetweenPx(dx: number, dayPx: number): number {
  if (dayPx <= 0) return 0;
  return Math.round(dx / dayPx);
}

export function groupTitle(placeName: string, areaName: string): string {
  if (placeName && areaName) return `${placeName} · ${areaName}`;
  return areaName || placeName || "";
}

export function matches(filter: string, planting: PlanPlanting, locationId: string): boolean {
  if (!filter) return true;
  if (filter.startsWith(FILTER_PLACE)) return locationId === filter.slice(FILTER_PLACE.length);
  if (filter.startsWith(FILTER_AREA)) return nz(planting.areaId) === filter.slice(FILTER_AREA.length);
  return true;
}

export function describe(label: string, bands: PlanBand[]): string {
  let text = label;
  for (const item of bands) {
    if (text) text += ". ";
    text += `${item.kind} ${shortDate(item.start)} to ${shortDate(item.end)}`;
  }
  return text;
}

export function calendarGroups(
  plantings: PlanPlanting[] | null,
  types: PlanType[] | null,
  areas: PlanArea[] | null,
  locations: PlanPlace[] | null,
  filterId: string | null,
): PlantGroup[] {
  const filter = filterId ?? FILTER_ALL;
  const typeMap = indexBy(types, (row) => row.id);
  const areaMap = indexBy(areas, (row) => row.id);
  const locMap = indexBy(locations, (row) => row.id);
  const buckets = new Map<string, PlanPlanting[]>();
  if (!plantings) return [];
  for (const planting of plantings) {
    if (!visible(planting)) continue;
    const area = areaMap.get(nz(planting.areaId));
    const locationId = area ? nz(area.locationId) : "";
    if (!matches(filter, planting, locationId)) continue;
    const typeId = nz(planting.typeId);
    const bucket = buckets.get(typeId) ?? [];
    if (!buckets.has(typeId)) buckets.set(typeId, bucket);
    bucket.push(planting);
  }
  const out: PlantGroup[] = [];
  for (const [typeId, rows] of buckets) {
    rows.sort(orderPlantings);
    const type = typeMap.get(typeId);
    let plantName = type ? nz(type.name) : "";
    if (!plantName && rows[0]) plantName = nz(rows[0].label);
    if (!plantName) plantName = typeId || "Plant";
    const icon = type ? nz(type.icon) : "";
    const seriesFirst = new Map<string, PlanPlanting>();
    for (const row of rows) {
      const sid = nz(row.seriesId);
      if (sid && !seriesFirst.has(sid)) seriesFirst.set(sid, row);
    }
    const byPlanting = new Map<string, PlanPlanting[]>();
    for (const row of rows) {
      const key = plantingKey(row);
      const group = byPlanting.get(key) ?? [];
      if (!byPlanting.has(key)) byPlanting.set(key, group);
      group.push(row);
    }
    const items: PlantingRow[] = [];
    for (const group of byPlanting.values()) {
      const row = group[0];
      const bedNames: string[] = [];
      for (const item of group) {
        const area = areaMap.get(nz(item.areaId));
        const bed = area ? nz(area.name) : "";
        if (bed && !bedNames.includes(bed)) bedNames.push(bed);
      }
      const first = seriesFirst.get(nz(row.seriesId));
      const weeks = offsetWeeks(first ?? null, row);
      const bandList = plantingBands(row, type ?? null, type?.fields);
      items.push({
        plantingId: nz(row.id),
        bedName: bedNames.join(" · "),
        variety: varietyOf(plantName, row),
        offsetWeeks: weeks,
        seriesId: nz(row.seriesId),
        seriesIndex: row.seriesIndex,
        bands: bandList,
        contentDescription: describe(plantName, bandList),
        plantName,
      });
    }
    out.push({ plantTypeId: typeId, plantName, iconKey: icon, plantings: items });
  }
  return out;
}

export function visibleRows(group: PlantGroup | null, collapsed: Set<string> | null): PlantingRow[] {
  if (!group) return [];
  if (collapsed && collapsed.has(group.plantTypeId)) return [];
  return group.plantings;
}

export function plantingCount(groups: PlantGroup[] | null): number {
  if (!groups) return 0;
  return groups.reduce((sum, group) => sum + group.plantings.length, 0);
}

export function countLabel(count: number): string {
  return count === 1 ? "1 planting" : `${count} plantings`;
}

export function plantingKey(row: PlanPlanting): string {
  const sid = nz(row.seriesId);
  if (!sid) return `id:${nz(row.id)}`;
  return `${sid}#${row.seriesIndex}`;
}

function varietyOf(plantName: string, row: PlanPlanting): string {
  const label = nz(row.label);
  if (!label || label === plantName) return "";
  return label;
}

function offsetWeeks(first: PlanPlanting | null, row: PlanPlanting): number {
  if (!first || first === row) return 0;
  const a = parseIso(first.startedOn);
  const b = parseIso(row.startedOn);
  if (!a || !b) return Math.max(0, row.seriesIndex * 2);
  const days = Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
  if (days <= 0) return 0;
  return Math.round(days / 7);
}

function orderPlantings(a: PlanPlanting, b: PlanPlanting): number {
  if (nz(a.seriesId) && nz(a.seriesId) === nz(b.seriesId)) {
    const s = a.seriesIndex - b.seriesIndex;
    if (s !== 0) return s;
  }
  const c = nz(a.startedOn).localeCompare(nz(b.startedOn));
  if (c !== 0) return c;
  return nz(a.id).localeCompare(nz(b.id));
}

function band(kind: string, start: string, end: string): PlanBand {
  return { kind, start, end: end < start ? start : end };
}

function lastOfMonth(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function indexBy<T>(rows: T[] | null | undefined, keyOf: (row: T) => string): Map<string, T> {
  const out = new Map<string, T>();
  if (!rows) return out;
  for (const row of rows) {
    const key = keyOf(row);
    if (key) out.set(key, row);
  }
  return out;
}

export function growingFromArea(profile: unknown, typeId: string): string {
  const raw = profile && typeof profile === "object" && !Array.isArray(profile)
    ? (profile as Record<string, unknown>).growing_method
    : null;
  const value = raw && typeof raw === "object" && raw !== null && "v" in raw
    ? String((raw as { v: unknown }).v ?? "")
    : String(raw ?? "");
  const code = value.trim().toLowerCase();
  if (code === GROW_INDOOR || code === GROW_HYDRO || code === GROW_GREENHOUSE) return code;
  if (typeId === "area_greenhouse") return GROW_GREENHOUSE;
  return code;
}

export function areaIsGrowRoom(profile: unknown, typeId: string): boolean {
  const code = growingFromArea(profile, typeId);
  return code === GROW_INDOOR || code === GROW_HYDRO;
}

export function areaIsGreenhouse(profile: unknown, typeId: string): boolean {
  if (areaIsGrowRoom(profile, typeId)) return false;
  if (growingFromArea(profile, typeId) === GROW_GREENHOUSE) return true;
  return typeId === "area_greenhouse";
}

export function areaIsGarden(typeId: string, bedShape: string): boolean {
  return ["area_garden_bed", "area_planter", "area_row", "area_greenhouse", "area_garden", "area_orchard"].includes(typeId)
    || Boolean(bedShape.trim());
}

export function areaUsedForGrowing(profile: unknown): boolean {
  const raw = profile && typeof profile === "object" && !Array.isArray(profile)
    ? (profile as Record<string, unknown>).growing
    : null;
  const value = raw && typeof raw === "object" && raw !== null && "v" in raw
    ? (raw as { v: unknown }).v
    : raw;
  if (value === true) return true;
  if (typeof value === "number") return value !== 0;
  const text = String(value ?? "").trim().toLowerCase();
  return text === "true" || text === "1" || text === "t";
}
