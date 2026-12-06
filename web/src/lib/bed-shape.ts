import { copyPt, distPt, pt, type BedPt } from "./bed-pt";
import { fit, fromPoints, measuresToJson, parseMeasures, remapAll, scalePoints, type BedMeasureRow } from "./bed-measure";
import { wrapRot } from "./bed-rotate";

/** Garden bed mask in inches. Port of BedShape.java. */

export const BED_SHAPE_VERSION = 1;
export const MAX_POINTS = 200;
export const MAX_JSON_BYTES = 16 * 1024;
export const KIND_RECT = "rect";
export const KIND_POLY = "poly";
export const SCALE_TYPED = "typed";
export const SCALE_EDGE = "edge";
export const SCALE_PACED = "paced";
export const SCALE_MAP = "map";
export const SCALE_XY = "xy";
export const SCALE_NONE = "none";
export const ROLE_BED = "bed";
export const ROLE_FRAME = "frame";
export const MAP_SEED_SPAN = 96;
export const EDGE_BLOCK = "block";
export const EDGE_OVERHANG = "overhang";
export type PlantableKind = "unset" | "whole" | "split";

export type BedEdge = { i: number; j: number; a: BedPt; b: BedPt; lengthIn: number };

export type BedShape = {
  kind: string;
  w: number;
  h: number;
  points: BedPt[];
  rot: number;
  scale: string;
  role: string;
  edgeRule: string;
  factor: number;
  updatedAt: string;
  measures: BedMeasureRow[];
  locked: boolean;
  lockExplicit: boolean;
  plantable: PlantableKind;
  plantLocks: string[];
};

export function emptyShape(): BedShape {
  return {
    kind: KIND_RECT,
    w: 96,
    h: 48,
    points: [],
    rot: 0,
    scale: SCALE_TYPED,
    role: ROLE_BED,
    edgeRule: EDGE_BLOCK,
    factor: 1,
    updatedAt: "",
    measures: [],
    locked: false,
    lockExplicit: false,
    plantable: "unset",
    plantLocks: [],
  };
}

export function rectShape(widthIn: number, heightIn: number): BedShape {
  const out = emptyShape();
  out.kind = KIND_RECT;
  out.w = Math.max(1, widthIn);
  out.h = Math.max(1, heightIn);
  out.scale = SCALE_TYPED;
  fillRectPoints(out);
  return out;
}

export function polyShape(raw: BedPt[]): BedShape {
  const out = emptyShape();
  out.kind = KIND_POLY;
  out.scale = SCALE_NONE;
  out.factor = 1;
  out.points = raw.map(copyPt);
  normalizePoly(out);
  return out;
}

export function copyShape(shape: BedShape): BedShape {
  return {
    ...shape,
    points: shape.points.map(copyPt),
    measures: shape.measures.map((m) => ({ ...m })),
    plantLocks: [...shape.plantLocks],
  };
}

export function hasScale(shape: BedShape): boolean {
  return shape.scale !== SCALE_NONE;
}

export function isRect(shape: BedShape): boolean {
  return shape.kind === KIND_RECT;
}

export function outline(shape: BedShape): BedPt[] {
  if (isRect(shape) && shape.points.length < 3) fillRectPoints(shape);
  return shape.points;
}

export function boundsOf(shape: BedShape): { minX: number; minY: number; maxX: number; maxY: number } {
  const ring = shape.points;
  if (!ring.length) {
    return { minX: 0, minY: 0, maxX: shape.w, maxY: shape.h };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of ring) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
}

export function shapeWidth(shape: BedShape): number {
  const b = boundsOf(shape);
  return Math.max(1, b.maxX - b.minX);
}

export function shapeHeight(shape: BedShape): number {
  const b = boundsOf(shape);
  return Math.max(1, b.maxY - b.minY);
}

export function insideRing(ring: BedPt[], x: number, y: number): boolean {
  let odd = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const denom = b.y - a.y === 0 ? 1e-12 : b.y - a.y;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / denom + a.x) odd = !odd;
  }
  return odd;
}

export function containsPt(shape: BedShape, x: number, y: number): boolean {
  const ring = outline(shape);
  if (ring.length < 3) return false;
  return insideRing(ring, x, y);
}

export function ringCrossesEdge(shape: BedShape, x: number, y: number, r: number): boolean {
  if (r <= 0) return !containsPt(shape, x, y);
  if (!containsPt(shape, x, y)) return true;
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * 2 * i) / 12;
    if (!containsPt(shape, x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
  }
  return false;
}

export function edgesOf(ring: BedPt[]): BedEdge[] {
  const out: BedEdge[] = [];
  const n = ring.length;
  if (n < 2) return out;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const a = ring[i];
    const b = ring[j];
    out.push({ i, j, a, b, lengthIn: distPt(a, b) });
  }
  return out;
}

export function shapeEdges(shape: BedShape): BedEdge[] {
  return edgesOf(outline(shape));
}

export function worldOutline(shape: BedShape): BedPt[] {
  const ring = outline(shape);
  if (Math.abs(shape.rot) < 1e-6) return ring;
  const b = boundsOf(shape);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const rad = (shape.rot * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return ring.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    return pt(cx + dx * c - dy * s, cy + dx * s + dy * c);
  });
}

export function toWorld(shape: BedShape, x: number, y: number): BedPt {
  if (Math.abs(shape.rot) < 1e-6) return pt(x, y);
  const b = boundsOf(shape);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const rad = (shape.rot * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = x - cx;
  const dy = y - cy;
  return pt(cx + dx * c - dy * s, cy + dx * s + dy * c);
}

export function fromWorld(shape: BedShape, x: number, y: number): BedPt {
  if (Math.abs(shape.rot) < 1e-6) return pt(x, y);
  const b = boundsOf(shape);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const rad = (-shape.rot * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = x - cx;
  const dy = y - cy;
  return pt(cx + dx * c - dy * s, cy + dx * s + dy * c);
}

export function scaleBy(shape: BedShape, k: number): void {
  if (k <= 0 || !Number.isFinite(k)) return;
  shape.w *= k;
  shape.h *= k;
  for (const p of shape.points) {
    p.x *= k;
    p.y *= k;
  }
  shape.factor = 1;
}

export function setMeasuredEdge(shape: BedShape, edgeIndex: number, realIn: number, how: string): boolean {
  const es = shapeEdges(shape);
  if (edgeIndex < 0 || edgeIndex >= es.length || realIn <= 0) return false;
  const current = es[edgeIndex].lengthIn;
  if (current < 1e-6) return false;
  scaleBy(shape, realIn / current);
  shape.scale = how === SCALE_PACED ? SCALE_PACED : SCALE_EDGE;
  const now = shapeEdges(shape)[edgeIndex];
  shape.measures = [fromPoints(now.a, now.b, realIn)];
  return true;
}

export function addMeasure(shape: BedShape, a: BedPt, b: BedPt, realIn: number): boolean {
  const current = distPt(a, b);
  if (current < 1e-6 || realIn <= 0) return false;
  shape.measures.push(fromPoints(a, b, realIn));
  const r = fit(shape.measures);
  if (!r.applied) {
    shape.measures.pop();
    return false;
  }
  scalePoints(shape.points, r.scaleX, r.scaleY);
  remapAll(shape.measures, r.scaleX, r.scaleY);
  shape.scale = r.uniform ? SCALE_EDGE : SCALE_XY;
  if (shape.measures.length >= 2 && !r.uniform) shape.scale = SCALE_XY;
  if (isRect(shape) && !r.uniform) shape.kind = KIND_POLY;
  normalizePoly(shape);
  return true;
}

export function setRotation(shape: BedShape, deg: number): void {
  shape.rot = wrapRot(deg);
}

export function simplify(raw: BedPt[]): BedPt[] {
  const smooth = smoothPts(raw);
  if (smooth.length <= MAX_POINTS) return closeIfNeeded(smooth);
  let eps = 0.25;
  let out = douglasPeucker(smooth, eps);
  let guard = 0;
  while (out.length > MAX_POINTS && guard < 24) {
    eps *= 1.6;
    out = douglasPeucker(smooth, eps);
    guard += 1;
  }
  if (out.length > MAX_POINTS) out = thin(out, MAX_POINTS);
  return closeIfNeeded(out);
}

export function shapeToJson(shape: BedShape): Record<string, unknown> {
  const o: Record<string, unknown> = {
    v: BED_SHAPE_VERSION,
    kind: shape.kind,
    w: shape.w,
    h: shape.h,
    rot: shape.rot,
    scale: shape.scale,
    edge_rule: shape.edgeRule,
    factor: shape.factor,
    points: outline(shape).map((p) => [round4(p.x), round4(p.y)]),
  };
  if (shape.role === ROLE_FRAME) o.role = ROLE_FRAME;
  if (shape.measures.length) o.measures = measuresToJson(shape.measures);
  if (shape.lockExplicit || shape.locked) o.locked = shape.locked;
  if (shape.plantable !== "unset") o.plantable = shape.plantable;
  if (shape.plantLocks.length) o.plant_locks = [...shape.plantLocks];
  if (shape.updatedAt) o.updated_at = shape.updatedAt;
  let text = JSON.stringify(o);
  if (text.length > MAX_JSON_BYTES) {
    const fewer = thin(shape.points.map(copyPt), Math.max(8, Math.floor(shape.points.length / 2)));
    shape.points = fewer;
    shape.kind = KIND_POLY;
    return shapeToJson(shape);
  }
  return o;
}

export function parseBedShape(raw: unknown): BedShape | null {
  const obj = asObject(raw);
  if (!obj) return null;
  const out = emptyShape();
  out.kind = obj.kind === KIND_POLY ? KIND_POLY : KIND_RECT;
  out.w = Math.max(0, num(obj.w, 96));
  out.h = Math.max(0, num(obj.h, 48));
  out.rot = num(obj.rot, 0);
  out.scale = isScale(String(obj.scale ?? SCALE_TYPED)) ? String(obj.scale) : SCALE_TYPED;
  out.role = obj.role === ROLE_FRAME ? ROLE_FRAME : ROLE_BED;
  out.edgeRule = obj.edge_rule === EDGE_OVERHANG ? EDGE_OVERHANG : EDGE_BLOCK;
  out.factor = num(obj.factor, 1);
  if (out.factor <= 0) out.factor = 1;
  out.updatedAt = typeof obj.updated_at === "string" ? obj.updated_at : "";
  if (Array.isArray(obj.points)) {
    for (const item of obj.points) {
      if (out.points.length >= MAX_POINTS) break;
      if (!Array.isArray(item) || item.length < 2) continue;
      out.points.push(pt(num(item[0], 0), num(item[1], 0)));
    }
  }
  out.measures = parseMeasures(obj.measures);
  if (Object.prototype.hasOwnProperty.call(obj, "locked")) {
    out.lockExplicit = true;
    out.locked = Boolean(obj.locked);
  }
  if (obj.plantable === "whole") out.plantable = "whole";
  else if (obj.plantable === "split") out.plantable = "split";
  if (Array.isArray(obj.plant_locks)) {
    for (const id of obj.plant_locks) {
      if (typeof id === "string" && id) out.plantLocks.push(id);
    }
  }
  if (out.kind === KIND_RECT) {
    if (out.w <= 0 || out.h <= 0) return null;
    fillRectPoints(out);
  } else {
    normalizePoly(out);
    if (out.points.length < 3) return null;
  }
  migrateMeasures(out);
  return out;
}

export function defaultLocked(area: BedShape | null, doneTapped: boolean, outlinePts: BedPt[] | null): boolean {
  if (area?.lockExplicit) return area.locked;
  return setupComplete(area, doneTapped, outlinePts);
}

export function setupComplete(area: BedShape | null, doneTapped: boolean, outlinePts: BedPt[] | null): boolean {
  if (doneTapped) return true;
  if (area && hasScale(area) && outline(area).length >= 3) return true;
  return Boolean(outlinePts && outlinePts.length >= 3);
}

function fillRectPoints(shape: BedShape): void {
  shape.points = [pt(0, 0), pt(shape.w, 0), pt(shape.w, shape.h), pt(0, shape.h)];
}

function normalizePoly(shape: BedShape): void {
  if (shape.points.length >= 2) {
    const a = shape.points[0];
    const z = shape.points[shape.points.length - 1];
    if (distPt(a, z) < 1e-4) shape.points.pop();
  }
  if (shape.points.length > MAX_POINTS) shape.points = thin(shape.points, MAX_POINTS);
  const b = boundsOf(shape);
  shape.w = Math.max(1, b.maxX - b.minX);
  shape.h = Math.max(1, b.maxY - b.minY);
}

function migrateMeasures(shape: BedShape): void {
  if (shape.measures.length) return;
  if (!hasScale(shape)) return;
  if (shape.scale === SCALE_TYPED || shape.scale === SCALE_NONE) return;
  const es = shapeEdges(shape);
  if (!es.length) return;
  const e = es[0];
  shape.measures.push(fromPoints(e.a, e.b, e.lengthIn));
}

function smoothPts(raw: BedPt[]): BedPt[] {
  if (raw.length < 3) return raw.map(copyPt);
  const out: BedPt[] = [copyPt(raw[0])];
  for (let i = 1; i < raw.length - 1; i += 1) {
    const a = raw[i - 1];
    const b = raw[i];
    const c = raw[i + 1];
    out.push(pt((a.x + 2 * b.x + c.x) / 4, (a.y + 2 * b.y + c.y) / 4));
  }
  out.push(copyPt(raw[raw.length - 1]));
  return out;
}

function douglasPeucker(pts: BedPt[], eps: number): BedPt[] {
  if (pts.length <= 2) return pts.map(copyPt);
  const keep = new Array(pts.length).fill(false);
  keep[0] = true;
  keep[pts.length - 1] = true;
  dp(pts, 0, pts.length - 1, eps, keep);
  return pts.filter((_, i) => keep[i]).map(copyPt);
}

function dp(pts: BedPt[], start: number, end: number, eps: number, keep: boolean[]): void {
  if (end <= start + 1) return;
  const a = pts[start];
  const b = pts[end];
  let best = -1;
  let idx = -1;
  for (let i = start + 1; i < end; i += 1) {
    const d = perpDist(pts[i], a, b);
    if (d > best) {
      best = d;
      idx = i;
    }
  }
  if (idx >= 0 && best > eps) {
    keep[idx] = true;
    dp(pts, start, idx, eps, keep);
    dp(pts, idx, end, eps, keep);
  }
}

function perpDist(p: BedPt, a: BedPt, b: BedPt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return distPt(p, a);
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function thin(pts: BedPt[], max: number): BedPt[] {
  if (pts.length <= max) return pts;
  const out: BedPt[] = [copyPt(pts[0])];
  const last = pts.length - 1;
  for (let i = 1; i < max - 1; i += 1) {
    const idx = Math.round(i * (last / (max - 1)));
    out.push(copyPt(pts[idx]));
  }
  out.push(copyPt(pts[last]));
  return out;
}

function closeIfNeeded(pts: BedPt[]): BedPt[] {
  if (pts.length >= 2 && distPt(pts[0], pts[pts.length - 1]) < 1e-4) pts.pop();
  return pts;
}

function isScale(s: string): boolean {
  return [SCALE_TYPED, SCALE_EDGE, SCALE_PACED, SCALE_MAP, SCALE_XY, SCALE_NONE].includes(s);
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    const text = value.trim();
    if (!text || text === "{}" || text.toLowerCase() === "null") return null;
    try {
      return asObject(JSON.parse(text));
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function num(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}
