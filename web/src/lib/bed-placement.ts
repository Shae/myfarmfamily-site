/** One planned or planted sticker. Matches public.bed_placements. */

export const STATUS_PLAN = "plan";
export const STATUS_PLANTED = "planted";
export const STATUS_REMOVED = "removed";
export const LABEL_MAX = 160;
export const NOTE_MAX = 2000;

export type BedPlacement = {
  id: string;
  userId: string;
  areaId: string;
  seasonYear: number;
  layoutId: string;
  plantTypeId: string;
  plantingId: string;
  status: string;
  xIn: number;
  yIn: number;
  groupId: string;
  groupRow: number | null;
  groupCol: number | null;
  groupRows: number | null;
  groupCols: number | null;
  groupOriginXIn: number | null;
  groupOriginYIn: number | null;
  groupAngleDeg: number | null;
  groupSepPct: number | null;
  spacingIn: number | null;
  label: string;
  note: string;
  plantedOn: string;
  removedOn: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string;
};

export function emptyPlacement(): BedPlacement {
  return {
    id: "",
    userId: "",
    areaId: "",
    seasonYear: 0,
    layoutId: "",
    plantTypeId: "",
    plantingId: "",
    status: STATUS_PLAN,
    xIn: 0,
    yIn: 0,
    groupId: "",
    groupRow: null,
    groupCol: null,
    groupRows: null,
    groupCols: null,
    groupOriginXIn: null,
    groupOriginYIn: null,
    groupAngleDeg: null,
    groupSepPct: null,
    spacingIn: null,
    label: "",
    note: "",
    plantedOn: "",
    removedOn: "",
    createdAt: "",
    updatedAt: "",
    deletedAt: "",
  };
}

export function nz(value: string | null | undefined): string {
  return value ?? "";
}

export function copyPlacement(row: BedPlacement): BedPlacement {
  return { ...row };
}

export function placementLive(row: BedPlacement): boolean {
  return !row.deletedAt && row.status !== STATUS_REMOVED;
}

export function placementPlanted(row: BedPlacement): boolean {
  return row.status === STATUS_PLANTED;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuidOrEmpty(raw: string | null | undefined): string {
  const text = (raw ?? "").trim();
  return UUID_RE.test(text) ? text.toLowerCase() : "";
}

export function dateOrEmpty(raw: string | null | undefined): string {
  const text = (raw ?? "").trim();
  if (text.length < 10) return "";
  const day = text.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
}

export function clipLabel(raw: string | null | undefined): string {
  return nz(raw).trim().slice(0, LABEL_MAX);
}

export function clipNote(raw: string | null | undefined): string {
  return nz(raw).trim().slice(0, NOTE_MAX);
}

export function parsePlacement(row: Record<string, unknown>): BedPlacement | null {
  const id = typeof row.id === "string" ? row.id : "";
  if (!id) return null;
  const out = emptyPlacement();
  out.id = id;
  out.userId = text(row.user_id);
  out.areaId = text(row.area_id);
  out.seasonYear = int(row.season_year);
  out.layoutId = uuidOrEmpty(text(row.layout_id));
  out.plantTypeId = text(row.plant_type_id);
  out.plantingId = text(row.planting_id);
  out.status = text(row.status) || STATUS_PLAN;
  out.xIn = num(row.x_in);
  out.yIn = num(row.y_in);
  out.groupId = text(row.group_id);
  out.groupRow = intOrNull(row.group_row);
  out.groupCol = intOrNull(row.group_col);
  out.groupRows = intOrNull(row.group_rows);
  out.groupCols = intOrNull(row.group_cols);
  out.groupOriginXIn = numOrNull(row.group_origin_x_in);
  out.groupOriginYIn = numOrNull(row.group_origin_y_in);
  out.groupAngleDeg = numOrNull(row.group_angle_deg);
  out.groupSepPct = intOrNull(row.group_sep_pct);
  out.spacingIn = numOrNull(row.spacing_in);
  out.label = text(row.label);
  out.note = text(row.note);
  out.plantedOn = dateOrEmpty(text(row.planted_on));
  out.removedOn = dateOrEmpty(text(row.removed_on));
  out.createdAt = text(row.created_at);
  out.updatedAt = text(row.updated_at);
  out.deletedAt = text(row.deleted_at);
  return out;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value);
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function int(value: unknown): number {
  const n = num(value);
  return Math.trunc(n);
}

function intOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function numOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
