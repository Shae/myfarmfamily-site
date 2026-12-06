import { fromWorld, insideRing, KIND_POLY, worldOutline, type BedShape } from "./bed-shape";
import { polyArea, spanX, spanY } from "./bed-shape-repair";
import { copyPt, type BedPt } from "./bed-pt";

export type HitBed = { id: string; shape: BedShape | null; selectable: boolean };

export type VertexHit = { bedId: string; index: number; x: number; y: number };
export type EdgeHit = { bedId: string; edgeIndex: number; x: number; y: number; t: number };

export function hitBed(beds: HitBed[] | null, x: number, y: number): string | null {
  if (!beds?.length) return null;
  let best: string | null = null;
  let bestArea = Infinity;
  for (const bed of beds) {
    if (!bed.shape || !bed.selectable) continue;
    const ring = worldOutline(bed.shape);
    if (ring.length < 3 || !insideRing(ring, x, y)) continue;
    const area = polyArea(ring);
    if (area < bestArea) {
      bestArea = area;
      best = bed.id;
    }
  }
  return best;
}

export function hitVertex(beds: HitBed[] | null, x: number, y: number, thresh: number): VertexHit | null {
  if (!beds || thresh <= 0) return null;
  let best: VertexHit | null = null;
  let bestD = thresh;
  for (const bed of beds) {
    if (!bed.shape || !bed.selectable) continue;
    const ring = worldOutline(bed.shape);
    ring.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= bestD) {
        bestD = d;
        best = { bedId: bed.id, index: i, x: p.x, y: p.y };
      }
    });
  }
  return best;
}

export function hitEdge(beds: HitBed[] | null, x: number, y: number, thresh: number): EdgeHit | null {
  if (!beds || thresh <= 0) return null;
  let best: EdgeHit | null = null;
  let bestD = thresh;
  for (const bed of beds) {
    if (!bed.shape || !bed.selectable) continue;
    const ring = worldOutline(bed.shape);
    const n = ring.length;
    for (let i = 0; i < n; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      const pr = project(x, y, a, b);
      if (pr[2] < 0 || pr[2] > 1) continue;
      const d = Math.hypot(pr[0] - x, pr[1] - y);
      if (d <= bestD) {
        bestD = d;
        best = { bedId: bed.id, edgeIndex: i, x: pr[0], y: pr[1], t: pr[2] };
      }
    }
  }
  return best;
}

export function addPoint(shape: BedShape | null, edgeIndex: number, worldX: number, worldY: number): BedShape | null {
  if (!shape || edgeIndex < 0) return null;
  const next = structuredClone(shape) as BedShape;
  next.points = shape.points.map((p) => copyPt(p));
  const ring = next.points;
  if (edgeIndex >= ring.length) return null;
  const local = fromWorld(next, worldX, worldY);
  ring.splice(edgeIndex + 1, 0, local);
  next.kind = KIND_POLY;
  return next;
}

export function deletePoint(shape: BedShape | null, index: number): BedShape | null {
  if (!shape || index < 0) return null;
  const next = structuredClone(shape) as BedShape;
  next.points = shape.points.map((p) => copyPt(p));
  if (next.points.length <= 3 || index >= next.points.length) return null;
  next.points.splice(index, 1);
  next.kind = KIND_POLY;
  return next;
}

export function movePoint(shape: BedShape | null, index: number, worldX: number, worldY: number): BedShape | null {
  if (!shape || index < 0 || index >= shape.points.length) return null;
  const next = structuredClone(shape) as BedShape;
  next.points = shape.points.map((p) => copyPt(p));
  const local = fromWorld(next, worldX, worldY);
  next.points[index] = local;
  next.kind = KIND_POLY;
  return next;
}

export function translateShape(shape: BedShape | null, dx: number, dy: number): BedShape | null {
  if (!shape) return null;
  const next = structuredClone(shape) as BedShape;
  next.points = shape.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  return next;
}

export function scaleAboutCenter(shape: BedShape | null, sx: number, sy: number): BedShape | null {
  if (!shape || sx <= 0 || sy <= 0 || !Number.isFinite(sx) || !Number.isFinite(sy)) return null;
  const next = structuredClone(shape) as BedShape;
  next.points = shape.points.map((p) => copyPt(p));
  let cx = 0;
  let cy = 0;
  for (const p of next.points) {
    cx += p.x;
    cy += p.y;
  }
  if (!next.points.length) return next;
  cx /= next.points.length;
  cy /= next.points.length;
  for (const p of next.points) {
    p.x = cx + (p.x - cx) * sx;
    p.y = cy + (p.y - cy) * sy;
  }
  next.w = Math.max(1, spanX(next.points));
  next.h = Math.max(1, spanY(next.points));
  return next;
}

function project(x: number, y: number, a: BedPt, b: BedPt): [number, number, number] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return [a.x, a.y, 0];
  const t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
  return [a.x + t * dx, a.y + t * dy, t];
}
