import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";

/** Bed outline and plant dots. The outline matches BedShape v1. */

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

export function parseBedOutline(raw: unknown): BedOutline | null {
  const obj = asObject(raw);
  if (!obj) return null;
  const kind = obj.kind === "poly" ? "poly" : "rect";
  const w = numberOf(obj.w, kind === "rect" ? 96 : 0);
  const h = numberOf(obj.h, kind === "rect" ? 48 : 0);
  const points = pointsOf(obj.points);
  if (kind === "rect") {
    if (w <= 0 || h <= 0) return null;
    return { kind, w, h, points: rectPoints(w, h) };
  }
  if (points.length < 3) return null;
  return { kind, w: Math.max(1, w), h: Math.max(1, h), points };
}

export function rectOutline(widthIn: number, heightIn: number): BedOutline {
  const w = Math.max(1, widthIn);
  const h = Math.max(1, heightIn);
  return { kind: "rect", w, h, points: rectPoints(w, h) };
}

export function outlineJson(outline: BedOutline): Record<string, unknown> {
  return {
    v: 1,
    kind: outline.kind,
    w: outline.w,
    h: outline.h,
    rot: 0,
    scale: "typed",
    edge_rule: "block",
    factor: 1,
    points: outline.points.map((point) => [round4(point.x), round4(point.y)]),
  };
}

export function insideOutline(outline: BedOutline, x: number, y: number): boolean {
  const ring = outline.points;
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const denom = b.y - a.y === 0 ? 1e-12 : b.y - a.y;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / denom + a.x) odd = !odd;
  }
  return odd;
}

export async function loadBed(areaId: string, year: number): Promise<{ outline: BedOutline | null; dots: BedDot[]; error: string }> {
  if (readPreview()) {
    return {
      outline: rectOutline(96, 48),
      dots: [{ id: "dot-1", typeId: "tomato", label: "Tomato", x: 24, y: 16, status: "plan" }],
      error: "",
    };
  }
  const db = getSupabase();
  const [shape, dots] = await Promise.all([
    db.from("areas").select("bed_shape").eq("id", areaId).maybeSingle(),
    db.from("bed_placements").select("id,plant_type_id,label,x_in,y_in,status,deleted_at").eq("area_id", areaId).eq("season_year", year).is("deleted_at", null).limit(400),
  ]);
  const error = shape.error?.message || dots.error?.message || "";
  return {
    outline: parseBedOutline(shape.data?.bed_shape),
    dots: Array.isArray(dots.data)
      ? dots.data.flatMap((row) => {
          const item = row as Record<string, unknown>;
          const id = text(item.id);
          if (!id) return [];
          return [{ id, typeId: text(item.plant_type_id), label: text(item.label), x: numberOf(item.x_in, 0), y: numberOf(item.y_in, 0), status: text(item.status) || "plan" }];
        })
      : [],
    error,
  };
}

export async function saveBedOutline(areaId: string, outline: BedOutline): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const { error } = await getSupabase().from("areas").update({ bed_shape: outlineJson(outline) }).eq("id", areaId);
  if (error) return { ok: false, message: "Couldn't save that bed." };
  return { ok: true };
}

export async function placeOnBed(input: { areaId: string; year: number; typeId: string; label: string; x: number; y: number }): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const session = await getSupabase().auth.getSession();
  const userId = session.data.session?.user.id;
  if (!userId) return { ok: false, message: "Sign in again, then place the plant." };
  if (!input.typeId) return { ok: false, message: "Choose a plant type." };
  const { error } = await getSupabase().from("bed_placements").insert({
    user_id: userId,
    area_id: input.areaId,
    season_year: input.year,
    plant_type_id: input.typeId,
    status: "plan",
    x_in: input.x,
    y_in: input.y,
    label: input.label.trim() || null,
  });
  if (error) return { ok: false, message: "Couldn't place that plant." };
  return { ok: true };
}

export async function removeBedDot(id: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const { error } = await getSupabase().from("bed_placements").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, message: "Couldn't remove that plant." };
  return { ok: true };
}

function rectPoints(w: number, h: number): BedPoint[] {
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
}

function pointsOf(raw: unknown): BedPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!Array.isArray(item) || item.length < 2) return [];
    return [{ x: numberOf(item[0], 0), y: numberOf(item[1], 0) }];
  });
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function numberOf(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}
