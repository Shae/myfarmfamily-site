import { getSupabase, readDb } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";
import { containsPt, parseBedShape, rectShape, shapeToJson, type BedShape } from "./bed-shape";
import {
  clipLabel,
  clipNote,
  dateOrEmpty,
  emptyPlacement,
  parsePlacement,
  STATUS_PLAN,
  uuidOrEmpty,
  type BedPlacement,
} from "./bed-placement";
import { clipLayoutName, clipLayoutNote, parseLayout, type BedLayoutRow } from "./bed-layouts";
import { applySelection, isMyFarm, parseKeysMine, pickStorageKey, ownerStorageKey } from "./key-session";
import { keyCanEdit } from "./bed-locks";
import { loadSessionUserId } from "./queries";

const PLACEMENT_COLUMNS =
  "id,user_id,area_id,season_year,plant_type_id,planting_id,status,x_in,y_in,group_id,group_row,group_col,group_rows,group_cols,group_origin_x_in,group_origin_y_in,group_angle_deg,group_sep_pct,spacing_in,label,note,planted_on,removed_on,created_at,updated_at,deleted_at,layout_id";

const LAYOUT_COLUMNS = "id,user_id,area_id,season_year,name,note,created_at,updated_at,deleted_at";

const INSERT_ONLY = new Set(["id", "user_id", "created_at"]);

export type BedPoint = { x: number; y: number };

export type BedOutline = {
  kind: "rect" | "poly";
  w: number;
  h: number;
  points: BedPoint[];
};

export type BedDot = {
  id: string;
  typeId: string;
  label: string;
  x: number;
  y: number;
  status: string;
};

export type BedLoad = {
  outline: BedOutline | null;
  shape: BedShape | null;
  placements: BedPlacement[];
  layouts: BedLayoutRow[];
  dots: BedDot[];
  canEdit: boolean;
  error: string;
};

export function parseBedOutline(raw: unknown): BedOutline | null {
  const shape = parseBedShape(raw);
  if (!shape) return null;
  return { kind: shape.kind === "poly" ? "poly" : "rect", w: shape.w, h: shape.h, points: shape.points };
}

export function rectOutline(widthIn: number, heightIn: number): BedOutline {
  const shape = rectShape(widthIn, heightIn);
  return { kind: "rect", w: shape.w, h: shape.h, points: shape.points };
}

export function outlineJson(outline: BedOutline): Record<string, unknown> {
  const shape = rectShape(outline.w, outline.h);
  shape.kind = outline.kind;
  shape.points = outline.points.map((p) => ({ x: p.x, y: p.y }));
  return shapeToJson(shape);
}

export function insideOutline(outline: BedOutline, x: number, y: number): boolean {
  return containsPt({ ...rectShape(outline.w, outline.h), kind: outline.kind, points: outline.points }, x, y);
}

export async function loadBedAccess(): Promise<boolean> {
  if (readPreview()) return true;
  const userId = await loadSessionUserId();
  if (!userId) return false;
  const { data } = await readDb().rpc("keys_mine");
  const mine = parseKeysMine(data);
  const last = typeof window !== "undefined" ? window.localStorage.getItem(pickStorageKey(userId)) ?? "" : "";
  const owner = typeof window !== "undefined" ? window.localStorage.getItem(ownerStorageKey(userId)) ?? "" : "";
  const picked = applySelection(mine, last, owner);
  const key = picked.contractId ? mine.keys.find((row) => row.contractId === picked.contractId) : mine.me;
  return keyCanEdit(key?.scopes ?? null, isMyFarm(key));
}

export async function loadBed(areaId: string, year: number, layoutId = ""): Promise<BedLoad> {
  const canEdit = await loadBedAccess();
  if (readPreview()) {
    const outline = rectOutline(96, 48);
    const placement = emptyPlacement();
    placement.id = "dot-1";
    placement.areaId = areaId;
    placement.seasonYear = year;
    placement.plantTypeId = "tomato";
    placement.label = "Tomato";
    placement.xIn = 24;
    placement.yIn = 16;
    placement.status = STATUS_PLAN;
    return {
      outline,
      shape: parseBedShape(outlineJson(outline)),
      placements: [placement],
      layouts: [],
      dots: [{ id: "dot-1", typeId: "tomato", label: "Tomato", x: 24, y: 16, status: "plan" }],
      canEdit: true,
      error: "",
    };
  }
  const db = getSupabase();
  const [shapeRow, placements, layouts] = await Promise.all([
    loadBedShape(areaId),
    db.from("bed_placements").select(PLACEMENT_COLUMNS).eq("area_id", areaId).eq("season_year", year).limit(800),
    db.from("bed_layouts").select(LAYOUT_COLUMNS).eq("area_id", areaId).eq("season_year", year).is("deleted_at", null).limit(100),
  ]);
  const rows = Array.isArray(placements.data) ? placements.data.flatMap((row) => {
    const parsed = parsePlacement(row as Record<string, unknown>);
    return parsed ? [parsed] : [];
  }) : [];
  const wanted = uuidOrEmpty(layoutId);
  const visible = rows.filter((row) => uuidOrEmpty(row.layoutId) === wanted);
  const shape = parseBedShape(shapeRow.shape);
  return {
    outline: shape ? { kind: shape.kind === "poly" ? "poly" : "rect", w: shape.w, h: shape.h, points: shape.points } : null,
    shape,
    placements: visible,
    layouts: Array.isArray(layouts.data) ? layouts.data.flatMap((row) => {
      const parsed = parseLayout(row as Record<string, unknown>);
      return parsed ? [parsed] : [];
    }) : [],
    dots: visible.filter((row) => !row.deletedAt).map((row) => ({
      id: row.id,
      typeId: row.plantTypeId,
      label: row.label,
      x: row.xIn,
      y: row.yIn,
      status: row.status,
    })),
    canEdit,
    error: shapeRow.error || placements.error?.message || layouts.error?.message || "",
  };
}

export async function saveBedOutline(areaId: string, outline: BedOutline): Promise<WriteResult> {
  const shape = parseBedShape(outlineJson(outline));
  if (!shape) return { ok: false, message: "That bed outline is empty." };
  return saveBedShape(areaId, shape);
}

export async function saveBedShape(areaId: string, shape: BedShape | null): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!areaId) return { ok: false, message: "Choose an Area first." };
  const body = shape ? shapeToJson(shape) : null;
  const { data, error } = await getSupabase().from("areas").update({ bed_shape: body }).eq("id", areaId).select("id");
  if (error) return fail(error, "Couldn't save that bed.");
  if (!Array.isArray(data) || data.length === 0) return { ok: false, message: "Your account can't change that." };
  return { ok: true };
}

export async function placeOnBed(input: { areaId: string; year: number; typeId: string; label: string; x: number; y: number; layoutId?: string; plantingId?: string }): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const session = await getSupabase().auth.getSession();
  const userId = session.data.session?.user.id;
  if (!userId) return { ok: false, message: "Sign in again, then place the plant." };
  if (!input.typeId) return { ok: false, message: "Choose a plant type." };
  const row = emptyPlacement();
  row.id = crypto.randomUUID();
  row.userId = userId;
  row.areaId = input.areaId;
  row.seasonYear = input.year;
  row.layoutId = uuidOrEmpty(input.layoutId);
  row.plantTypeId = input.typeId;
  row.plantingId = uuidOrEmpty(input.plantingId);
  row.status = STATUS_PLAN;
  row.xIn = input.x;
  row.yIn = input.y;
  row.label = clipLabel(input.label);
  row.createdAt = new Date().toISOString();
  row.updatedAt = row.createdAt;
  return upsertPlacement(row);
}

export async function upsertPlacement(row: BedPlacement): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const id = row.id.trim();
  const userId = row.userId.trim();
  const typeId = row.plantTypeId.trim();
  const areaId = row.areaId.trim();
  if (!id || !userId || !typeId || !areaId) return { ok: false, message: "That plant is missing a type or Area." };
  const full = placementBody(row, true);
  const changes = placementBody(row, false);
  const db = getSupabase();
  const updated = await db.from("bed_placements").update(changes).eq("id", id).select("id");
  if (updated.error) return fail(updated.error, "Couldn't save that plant.");
  if (Array.isArray(updated.data) && updated.data.length > 0) return { ok: true };
  const inserted = await db.from("bed_placements").insert(full).select("id");
  if (inserted.error) return fail(inserted.error, "Couldn't place that plant.");
  return { ok: true };
}

export async function removeBedDot(id: string): Promise<WriteResult> {
  return removePlacement(id);
}

export async function removePlacement(id: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const { error } = await getSupabase().from("bed_placements").update({ deleted_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return fail(error, "Couldn't remove that plant.");
  return { ok: true };
}

export async function upsertLayout(row: BedLayoutRow): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const id = row.id.trim();
  const userId = row.userId.trim();
  const areaId = row.areaId.trim();
  const name = clipLayoutName(row.name);
  if (!id || !userId || !areaId || !name) return { ok: false, message: "A layout needs a name." };
  const full = {
    id,
    user_id: userId,
    area_id: areaId,
    season_year: row.seasonYear,
    name,
    note: emptyToNull(clipLayoutNote(row.note)),
    created_at: emptyToNull(row.createdAt),
    updated_at: emptyToNull(row.updatedAt) ?? new Date().toISOString(),
    deleted_at: emptyToNull(row.deletedAt),
  };
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(full)) {
    if (!INSERT_ONLY.has(key)) changes[key] = value;
  }
  const db = getSupabase();
  const updated = await db.from("bed_layouts").update(changes).eq("id", id).select("id");
  if (updated.error) return fail(updated.error, "Couldn't save that layout.");
  if (Array.isArray(updated.data) && updated.data.length > 0) return { ok: true };
  const inserted = await db.from("bed_layouts").insert(full).select("id");
  if (inserted.error) return fail(inserted.error, "Couldn't save that layout.");
  return { ok: true };
}

async function loadBedShape(areaId: string): Promise<{ shape: unknown; error: string }> {
  const direct = await getSupabase().from("areas").select("id,bed_shape").eq("id", areaId).maybeSingle();
  if (!direct.error && direct.data && "bed_shape" in direct.data) {
    return { shape: (direct.data as { bed_shape: unknown }).bed_shape, error: "" };
  }
  const rpc = await getSupabase().rpc("garden_bed_shape", { p_area_id: areaId });
  if (rpc.error) return { shape: null, error: direct.error?.message || rpc.error.message || "" };
  return { shape: parseRpcShape(rpc.data), error: "" };
}

function parseRpcShape(raw: unknown): unknown {
  if (raw == null) return null;
  if (typeof raw === "object") return raw;
  if (typeof raw === "string") {
    const text = raw.trim();
    if (!text || text === "null") return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
  return null;
}

function placementBody(row: BedPlacement, includeInsertOnly: boolean): Record<string, unknown> {
  const full: Record<string, unknown> = {
    id: row.id,
    user_id: row.userId,
    area_id: row.areaId,
    season_year: row.seasonYear,
    layout_id: emptyToNull(uuidOrEmpty(row.layoutId)),
    plant_type_id: row.plantTypeId,
    planting_id: emptyToNull(uuidOrEmpty(row.plantingId)),
    status: row.status || STATUS_PLAN,
    x_in: row.xIn,
    y_in: row.yIn,
    group_id: emptyToNull(uuidOrEmpty(row.groupId)),
    group_row: row.groupRow,
    group_col: row.groupCol,
    group_rows: row.groupRows,
    group_cols: row.groupCols,
    group_origin_x_in: row.groupOriginXIn,
    group_origin_y_in: row.groupOriginYIn,
    group_angle_deg: row.groupAngleDeg,
    group_sep_pct: row.groupSepPct,
    spacing_in: row.spacingIn,
    label: emptyToNull(clipLabel(row.label)),
    note: emptyToNull(clipNote(row.note)),
    planted_on: emptyToNull(dateOrEmpty(row.plantedOn)),
    removed_on: emptyToNull(dateOrEmpty(row.removedOn)),
    created_at: emptyToNull(row.createdAt),
    updated_at: emptyToNull(row.updatedAt) ?? new Date().toISOString(),
    deleted_at: emptyToNull(row.deletedAt),
  };
  if (includeInsertOnly) return full;
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(full)) {
    if (!INSERT_ONLY.has(key)) changes[key] = value;
  }
  return changes;
}

function emptyToNull(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text ? text : null;
}

function fail(error: { message?: string } | null, fallback: string): WriteResult {
  const text = error?.message ?? "";
  if (/42501|permission|policy/i.test(text)) return { ok: false, message: "Your account can't change that." };
  return { ok: false, message: text || fallback };
}

/** GardenAreas.java: beds, planters, rows, greenhouses, gardens, orchards. */
export const GARDEN_AREA_TYPES = [
  "area_garden_bed",
  "area_planter",
  "area_row",
  "area_greenhouse",
  "area_garden",
  "area_orchard",
] as const;

export function areaHasBedShape(row: Record<string, unknown> | null | undefined): boolean {
  return Boolean(row && parseBedShape(row.bed_shape));
}

export function isGardenBedArea(row: Record<string, unknown> | null | undefined): boolean {
  if (!row) return false;
  const typeId = typeof row.type_id === "string" ? row.type_id : "";
  if ((GARDEN_AREA_TYPES as readonly string[]).includes(typeId)) return true;
  return areaHasBedShape(row);
}

function areaSort(a: Record<string, unknown>, b: Record<string, unknown>): number {
  const sortA = Number(a.sort ?? 0);
  const sortB = Number(b.sort ?? 0);
  if (sortA !== sortB) return sortA - sortB;
  return String(a.name ?? "").localeCompare(String(b.name ?? ""), undefined, { sensitivity: "base" });
}

export function gardenBedRows(rows: Record<string, unknown>[] | null | undefined): Record<string, unknown>[] {
  return (rows ?? []).filter(isGardenBedArea).sort(areaSort);
}

/** First garden area that already has a saved outline, else the first garden area. */
export function pickDefaultBedArea(rows: Record<string, unknown>[] | null | undefined): string {
  const beds = gardenBedRows(rows);
  const pool = beds.length ? beds : [...(rows ?? [])].sort(areaSort);
  const shaped = pool.find(areaHasBedShape);
  const pick = shaped ?? pool[0];
  return pick && pick.id != null ? String(pick.id) : "";
}
