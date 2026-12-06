/** GardenDates + shared field helpers. Dates are ISO YYYY-MM-DD in UTC. */

import { fieldValue } from "./garden-calendar";

export const LABEL_MAX = 160;

export const METHOD_DIRECT = "direct_sow";
export const METHOD_TRANSPLANT = "transplant";
export const METHOD_START_INDOORS = "start_indoors";
export const METHOD_BOUGHT = "bought_start";
export const METHOD_EXISTING = "existing";

export const STAGE_PLANNED = "Planned";
export const STAGE_DONE = "Done";
export const STAGE_FAILED = "Failed";

export const STATUS_ACTIVE = "active";
export const STATUS_DONE = "done";
export const STATUS_FAILED = "failed";

export const UNIT_PLANTS = "plants";

export const GROW_SOIL = "soil";
export const GROW_CONTAINER = "container";
export const GROW_RAISED = "raised_bed";
export const GROW_GREENHOUSE = "greenhouse";
export const GROW_INDOOR = "indoor";
export const GROW_HYDRO = "hydroponic";

const GROW_CODES = [GROW_SOIL, GROW_CONTAINER, GROW_RAISED, GROW_GREENHOUSE, GROW_INDOOR, GROW_HYDRO];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function nz(value: string | null | undefined): string {
  return value == null ? "" : String(value).trim();
}

export function parseIso(iso: string | null | undefined): string {
  const text = nz(iso);
  if (!text || text.toLowerCase() === "null") return "";
  const day = text.length > 10 ? text.slice(0, 10) : text;
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && validDay(day) ? day : "";
}

export function addDays(day: string, days: number): string {
  const parsed = parseIso(day);
  if (!parsed) return "";
  const [year, month, date] = parsed.split("-").map(Number);
  return iso(new Date(Date.UTC(year, month - 1, date + days)));
}

export function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function todayIso(now = new Date()): string {
  return iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

export function yearOf(day: string): number {
  return Number(parseIso(day).slice(0, 4)) || 0;
}

export function monthOf(day: string): number {
  return Number(parseIso(day).slice(5, 7)) || 0;
}

export function compareIso(a: string, b: string): number {
  return parseIso(a).localeCompare(parseIso(b));
}

export function daysBetween(a: string, b: string): number {
  const start = Date.parse(`${parseIso(a)}T00:00:00Z`);
  const end = Date.parse(`${parseIso(b)}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.round((end - start) / 86400000);
}

export function shortDate(day: string): string {
  const parsed = parseIso(day);
  if (!parsed) return "";
  const month = monthOf(parsed);
  const date = Number(parsed.slice(8, 10));
  return `${MONTHS[month - 1] ?? ""} ${date}`.trim();
}

export function displayDate(day: string, today: string): string {
  const md = shortDate(day);
  if (!md) return "";
  const year = yearOf(day);
  if (year && year === yearOf(today)) return md;
  return year ? `${md}, ${year}` : md;
}

export function hasField(fields: unknown, id: string): boolean {
  const raw = fieldValue(fields, id);
  return raw != null && String(raw).trim() !== "" && String(raw) !== "null";
}

export function intField(fields: unknown, id: string): number {
  const raw = fieldValue(fields, id);
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.round(raw);
  const text = nz(String(raw ?? ""));
  if (!text) return 0;
  const number = Number(text);
  return Number.isFinite(number) ? Math.round(number) : 0;
}

export function textField(fields: unknown, id: string): string {
  return nz(String(fieldValue(fields, id) ?? ""));
}

export function boolField(fields: unknown, id: string): boolean {
  if (!hasField(fields, id)) return false;
  const raw = fieldValue(fields, id);
  if (raw === true) return true;
  const text = String(raw).trim().toLowerCase();
  return text === "true" || text === "yes" || text === "1" || text === "t";
}

export function wrapField(value: unknown, at = 1): { v: unknown; t: number } {
  return { v: value, t: at };
}

export function harvestFromStart(startedOn: string, method: string, fields: unknown): { start: string; end: string } | null {
  const started = parseIso(startedOn);
  if (!started) return null;
  let min = intField(fields, "days_to_maturity_min");
  let max = intField(fields, "days_to_maturity_max");
  if (min <= 0 && max <= 0) return null;
  if (max <= 0) max = min;
  if (min <= 0) min = max;
  const shift = dtmShiftDays(method, fields);
  return { start: addDays(started, min + shift), end: addDays(started, max + shift) };
}

export function dtmShiftDays(method: string, fields: unknown): number {
  const from = textField(fields, "dtm_from").toLowerCase();
  const indoor = intField(fields, "weeks_indoor_before");
  const m = method.trim().toLowerCase();
  if (from === "transplant" && m === METHOD_START_INDOORS && indoor !== 0) return indoor * 7;
  if (from === "seed" && (m === METHOD_TRANSPLANT || m === METHOD_BOUGHT) && indoor !== 0) return -(indoor * 7);
  return 0;
}

export function growingNormalize(code: string | null | undefined): string {
  const c = nz(code).toLowerCase();
  return GROW_CODES.includes(c) ? c : "";
}

export function growRoomCode(code: string | null | undefined): boolean {
  const m = growingNormalize(code);
  return m === GROW_INDOOR || m === GROW_HYDRO;
}

export function greenhouseCode(code: string | null | undefined): boolean {
  return growingNormalize(code) === GROW_GREENHOUSE;
}

export function autoLabel(typeOrVariety: string, areaName: string, startedOn: string): string {
  const parts = [nz(typeOrVariety), nz(areaName), shortDate(startedOn)].filter(Boolean);
  const out = parts.join(" · ");
  return out.length > LABEL_MAX ? out.slice(0, LABEL_MAX) : out;
}

export function statusForStage(stage: string): string {
  const s = stage.trim();
  if (s.toLowerCase() === STAGE_DONE.toLowerCase()) return STATUS_DONE;
  if (s.toLowerCase() === STAGE_FAILED.toLowerCase()) return STATUS_FAILED;
  return STATUS_ACTIVE;
}

export function yearStart(year: number): string {
  return `${year}-01-01`;
}

export function yearEnd(year: number): string {
  return `${year}-12-31`;
}

export function ofYearMonthDay(year: number, month: number, day: number): string {
  return iso(new Date(Date.UTC(year, month - 1, day)));
}

export function lastDayOfMonth(year: number, month: number): string {
  return iso(new Date(Date.UTC(year, month, 0)));
}

function validDay(day: string): boolean {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date));
  return next.getUTCFullYear() === year && next.getUTCMonth() === month - 1 && next.getUTCDate() === date;
}
