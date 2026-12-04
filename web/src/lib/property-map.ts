import { getSupabase, readDb } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";

/** Property map shapes are normalized 0–1 image points. */

export type MapPoint = { x: number; y: number };

export type MapShape = {
  id: string;
  kind: "property" | "building" | "area";
  name: string;
  points: MapPoint[];
};

export type PropertyMap = {
  id: string;
  locationId: string;
  imageUrl: string | null;
  width: number;
  height: number;
  shapes: MapShape[];
  error: string;
};

export function parseMapPoints(raw: unknown): MapPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    const x = Number(item[0]);
    const y = Number(item[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
    return [{ x: clamp01(x), y: clamp01(y) }];
  });
}

export function shapeKind(value: string): MapShape["kind"] {
  return value === "building" || value === "area" ? value : "property";
}

export async function loadPropertyMap(locationId: string): Promise<PropertyMap> {
  if (readPreview()) return previewMap(locationId);
  const db = getSupabase();
  const map = await db.from("property_maps").select("id,location_id,image_path,image_width,image_height,deleted_at").eq("location_id", locationId).is("deleted_at", null).maybeSingle();
  if (map.error) return emptyMap(locationId, map.error.message);
  const row = map.data;
  if (!row?.id) return emptyMap(locationId, "");
  const shapes = await db.from("property_shapes").select("id,kind,name,points,deleted_at,sort").eq("map_id", row.id).is("deleted_at", null).order("sort").limit(200);
  return {
    id: String(row.id),
    locationId,
    imageUrl: await readDb().petPhotoUrl(typeof row.image_path === "string" ? row.image_path : null),
    width: numberOf(row.image_width),
    height: numberOf(row.image_height),
    shapes: Array.isArray(shapes.data) ? shapes.data.flatMap(readShape) : [],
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
  const inserted = await getSupabase().from("property_maps").insert({ location_id: locationId, user_id: userId, image_path: "" }).select("id").maybeSingle();
  if (inserted.error || !inserted.data?.id) return { ok: false, message: "Couldn't open a map for that Place." };
  return { ok: true, id: String(inserted.data.id) };
}

export async function saveMapShape(input: { mapId: string; kind: string; name: string; points: MapPoint[] }): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const points = input.points.map((point) => [clamp01(point.x), clamp01(point.y)]);
  if (points.length < 3) return { ok: false, message: "A shape needs at least three points." };
  const { error } = await getSupabase().from("property_shapes").insert({
    map_id: input.mapId,
    kind: shapeKind(input.kind),
    name: input.name.trim() || "Shape",
    points,
  });
  if (error) return { ok: false, message: "Couldn't save that shape." };
  return { ok: true };
}

export async function removeMapShape(id: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const { error } = await getSupabase().from("property_shapes").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't remove that shape." };
  return { ok: true };
}

function readShape(row: unknown): MapShape[] {
  const item = row as Record<string, unknown>;
  const id = typeof item.id === "string" ? item.id : "";
  const points = parseMapPoints(item.points);
  if (!id || points.length < 3) return [];
  return [{ id, kind: shapeKind(typeof item.kind === "string" ? item.kind : ""), name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : "Shape", points }];
}

function previewMap(locationId: string): PropertyMap {
  return {
    id: "map-1",
    locationId,
    imageUrl: null,
    width: 0,
    height: 0,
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
      },
    ],
    error: "",
  };
}

function emptyMap(locationId: string, error: string): PropertyMap {
  return { id: "", locationId, imageUrl: null, width: 0, height: 0, shapes: [], error };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function numberOf(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}
