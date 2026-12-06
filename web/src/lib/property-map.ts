import { getSupabase, readDb } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";
import { clamp01, parseMapRing, ringToJson, type MapPt } from "./property-geom";
import { loadBedAccess } from "./bed-designer";

export const MAP_COLUMNS =
  "id,location_id,user_id,image_path,image_width,image_height,source,attribution,scale_px_per_ft,scale_method,scale_points,created_at,updated_at,deleted_at,view_rotation_deg";

export const SHAPE_COLUMNS =
  "id,map_id,kind,area_id,name,type_id,points,points_raw,points_lnglat,sort,created_at,updated_at,deleted_at,color,label_dx,label_dy,geom_kind,geom_params,locked";

export type MapPoint = { x: number; y: number };

export type MapShape = {
  id: string;
  kind: "property" | "building" | "area";
  name: string;
  points: MapPoint[];
  pointsRaw: MapPt[];
  areaId: string;
  typeId: string;
  color: string;
  locked: boolean;
  labelDx: number;
  labelDy: number;
  geomKind: string;
  geomParams: unknown;
  sort: number;
};

export type PropertyMapRow = {
  id: string;
  locationId: string;
  userId: string;
  imagePath: string;
  imageUrl: string | null;
  width: number;
  height: number;
  source: string;
  attribution: string;
  scalePxPerFt: number | null;
  scaleMethod: string;
  scalePoints: unknown;
  viewRotationDeg: number;
  shapes: MapShape[];
  canEdit: boolean;
  error: string;
};

export type PropertyMap = PropertyMapRow;

export function parseMapPoints(raw: unknown): MapPoint[] {
  return parseMapRing(raw).map((p) => ({ x: p.x, y: p.y }));
}

export function shapeKind(value: string): MapShape["kind"] {
  return value === "building" || value === "area" ? value : "property";
}

export function propertyMapPath(userId: string, locationId: string): string {
  const user = userId.trim();
  const location = locationId.trim();
  if (!user || !location) return "";
  return `${user}/locations/${location}/property-map.jpg`;
}

export async function loadPropertyMap(locationId: string): Promise<PropertyMapRow> {
  const canEdit = await loadBedAccess();
  if (readPreview()) return previewMap(locationId, canEdit);
  const db = getSupabase();
  const map = await db.from("property_maps").select(MAP_COLUMNS).eq("location_id", locationId).is("deleted_at", null).maybeSingle();
  if (map.error) return emptyMap(locationId, map.error.message, canEdit);
  const row = map.data as Record<string, unknown> | null;
  if (!row?.id) return emptyMap(locationId, "", canEdit);
  const shapes = await db.from("property_shapes").select(SHAPE_COLUMNS).eq("map_id", String(row.id)).is("deleted_at", null).order("sort").limit(400);
  return {
    id: String(row.id),
    locationId,
    userId: text(row.user_id),
    imagePath: text(row.image_path),
    imageUrl: await readDb().petPhotoUrl(typeof row.image_path === "string" ? row.image_path : null),
    width: numberOf(row.image_width),
    height: numberOf(row.image_height),
    source: text(row.source) || "upload",
    attribution: text(row.attribution),
    scalePxPerFt: numOrNull(row.scale_px_per_ft),
    scaleMethod: text(row.scale_method),
    scalePoints: row.scale_points ?? null,
    viewRotationDeg: numberOf(row.view_rotation_deg),
    shapes: Array.isArray(shapes.data) ? shapes.data.flatMap(readShape) : [],
    canEdit,
    error: shapes.error?.message || "",
  };
}

export async function ensurePropertyMap(locationId: string): Promise<WriteResult & { id?: string }> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const existing = await getSupabase().from("property_maps").select("id").eq("location_id", locationId).is("deleted_at", null).maybeSingle();
  if (existing.data?.id) return { ok: true, id: String(existing.data.id) };
  const session = await getSupabase().auth.getSession();
  const userId = session.data.session?.user.id;
  if (!userId) return { ok: false, message: "Sign in again, then open the map." };
  const inserted = await getSupabase()
    .from("property_maps")
    .insert({ location_id: locationId, user_id: userId, image_path: "", source: "upload" })
    .select("id")
    .maybeSingle();
  if (inserted.error || !inserted.data?.id) return fail(inserted.error, "Couldn't open a map for that Place.");
  return { ok: true, id: String(inserted.data.id) };
}

export async function savePropertyMapMeta(input: {
  id: string;
  locationId: string;
  userId: string;
  imagePath: string;
  width: number;
  height: number;
  source?: string;
  attribution?: string;
  scalePxPerFt?: number | null;
  scaleMethod?: string;
  scalePoints?: unknown;
  viewRotationDeg?: number;
}): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const session = await getSupabase().auth.getUser();
  const userId = input.userId.trim() || session.data.user?.id || "";
  if (!userId) return { ok: false, message: "Sign in again, then save the map." };
  const { error } = await getSupabase()
    .from("property_maps")
    .upsert({
      id: input.id,
      location_id: input.locationId,
      user_id: userId,
      image_path: input.imagePath,
      image_width: input.width,
      image_height: input.height,
      source: input.source || "upload",
      attribution: input.attribution ?? "",
      scale_px_per_ft: input.scalePxPerFt ?? null,
      scale_method: input.scaleMethod ?? "",
      scale_points: input.scalePoints ?? null,
      view_rotation_deg: input.viewRotationDeg ?? 0,
      updated_at: new Date().toISOString(),
    })
    .select("id");
  if (error) return fail(error, "Couldn't save that map.");
  return { ok: true };
}

/** Skip the property_shapes write when a click did not move the shape or change its props. */
export function mapShapeUnchanged(
  before: { kind: string; name: string; color: string; locked: boolean; areaId: string; points: { x: number; y: number }[] },
  after: { kind: string; name: string; color: string; locked: boolean; areaId: string; points: { x: number; y: number }[] },
): boolean {
  if (before.kind !== after.kind || before.name !== after.name || before.color !== after.color) return false;
  if (before.locked !== after.locked || before.areaId !== after.areaId) return false;
  if (before.points.length !== after.points.length) return false;
  return before.points.every((point, index) => point.x === after.points[index]?.x && point.y === after.points[index]?.y);
}

export async function saveMapShape(input: {
  mapId: string;
  id?: string;
  kind: string;
  name: string;
  points: MapPoint[] | MapPt[];
  pointsRaw?: MapPt[];
  areaId?: string;
  typeId?: string;
  color?: string;
  locked?: boolean;
  labelDx?: number;
  labelDy?: number;
  geomKind?: string;
  geomParams?: unknown;
  sort?: number;
}): Promise<WriteResult & { id?: string }> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const ring = toRing(input.points);
  if (ring.length < 3) return { ok: false, message: "A shape needs at least three points." };
  const id = input.id || crypto.randomUUID();
  const { error } = await getSupabase()
    .from("property_shapes")
    .upsert({
      id,
      map_id: input.mapId,
      kind: shapeKind(input.kind),
      area_id: emptyToNull(input.areaId),
      name: (input.name || "Shape").trim() || "Shape",
      type_id: input.typeId ?? "",
      points: ringToJson(ring),
      points_raw: input.pointsRaw?.length ? ringToJson(input.pointsRaw) : null,
      points_lnglat: null,
      sort: input.sort ?? 0,
      locked: Boolean(input.locked),
      color: input.color ?? "",
      label_dx: input.labelDx ?? 0,
      label_dy: input.labelDy ?? 0,
      geom_kind: input.geomKind ?? "",
      geom_params: input.geomParams ?? {},
      updated_at: new Date().toISOString(),
    })
    .select("id");
  if (error) return fail(error, "Couldn't save that shape.");
  return { ok: true, id };
}

export async function removeMapShape(id: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const { error } = await getSupabase().from("property_shapes").update({ deleted_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return fail(error, "Couldn't remove that shape.");
  return { ok: true };
}

export async function ensureMapArea(input: {
  locationId: string;
  areaId?: string;
  name: string;
  typeId: string;
  icon: string;
  parentId?: string;
}): Promise<WriteResult & { id?: string }> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const { data, error } = await getSupabase().rpc("property_map_ensure_area", {
    p_location_id: input.locationId,
    p_area_id: emptyToNull(input.areaId),
    p_name: input.name,
    p_type_id: input.typeId,
    p_icon: input.icon,
    p_parent_id: emptyToNull(input.parentId),
  });
  if (error) return fail(error, "Couldn't link that Area.");
  const id = uuidFromRpc(data);
  if (!id) return { ok: false, message: "Couldn't link that Area." };
  return { ok: true, id };
}

export async function uploadPropertyMapImage(locationId: string, jpeg: Blob): Promise<WriteResult & { path?: string; width?: number; height?: number }> {
  if (readPreview()) return { ok: false, message: "This preview does not save a photo." };
  const db = getSupabase();
  const session = await db.auth.getUser();
  const me = session.data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to add a photo." };
  const path = propertyMapPath(me, locationId);
  if (!path) return { ok: false, message: "That photo couldn't be named." };
  const uploaded = await db.storage.from("pet-photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (uploaded.error) return fail(uploaded.error, "Couldn't save that photo.");
  return { ok: true, path };
}

function readShape(row: unknown): MapShape[] {
  const item = row as Record<string, unknown>;
  const id = typeof item.id === "string" ? item.id : "";
  const points = parseMapRing(item.points);
  if (!id || points.length < 3) return [];
  return [
    {
      id,
      kind: shapeKind(typeof item.kind === "string" ? item.kind : ""),
      name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : "Shape",
      points: points.map((p) => ({ x: p.x, y: p.y })),
      pointsRaw: parseMapRing(item.points_raw),
      areaId: text(item.area_id),
      typeId: text(item.type_id),
      color: text(item.color),
      locked: item.locked === true,
      labelDx: numberOf(item.label_dx),
      labelDy: numberOf(item.label_dy),
      geomKind: text(item.geom_kind),
      geomParams: item.geom_params ?? {},
      sort: numberOf(item.sort),
    },
  ];
}

function previewMap(locationId: string, canEdit: boolean): PropertyMapRow {
  return {
    id: "map-1",
    locationId,
    userId: "",
    imagePath: "",
    imageUrl: null,
    width: 0,
    height: 0,
    source: "upload",
    attribution: "",
    scalePxPerFt: null,
    scaleMethod: "",
    scalePoints: null,
    viewRotationDeg: 0,
    shapes: [
      {
        id: "shape-1",
        kind: "property",
        name: "Property line",
        points: [
          { x: 0.1, y: 0.1 },
          { x: 0.9, y: 0.15 },
          { x: 0.8, y: 0.85 },
          { x: 0.2, y: 0.8 },
        ],
        pointsRaw: [],
        areaId: "",
        typeId: "",
        color: "",
        locked: false,
        labelDx: 0,
        labelDy: 0,
        geomKind: "",
        geomParams: {},
        sort: 0,
      },
    ],
    canEdit,
    error: "",
  };
}

function emptyMap(locationId: string, error: string, canEdit: boolean): PropertyMapRow {
  return {
    id: "",
    locationId,
    userId: "",
    imagePath: "",
    imageUrl: null,
    width: 0,
    height: 0,
    source: "upload",
    attribution: "",
    scalePxPerFt: null,
    scaleMethod: "",
    scalePoints: null,
    viewRotationDeg: 0,
    shapes: [],
    canEdit,
    error,
  };
}

function toRing(points: Array<{ x: number; y: number }>): MapPt[] {
  return points.map((p) => ({ x: clamp01(p.x), y: clamp01(p.y) }));
}

function uuidFromRpc(raw: unknown): string {
  if (typeof raw === "string" && raw) return raw;
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const key of ["id", "area_id", "p_area_id"]) {
      if (typeof obj[key] === "string" && obj[key]) return obj[key] as string;
    }
  }
  return "";
}

function emptyToNull(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text ? text : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOf(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function numOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function fail(error: { message?: string } | null | undefined, fallback: string): WriteResult {
  const text = error?.message ?? "";
  if (/42501|permission|policy/i.test(text)) return { ok: false, message: "Your account can't change that." };
  return { ok: false, message: fallback };
}
