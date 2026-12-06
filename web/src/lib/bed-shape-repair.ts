import { copyPt, distPt, pt, type BedPt } from "./bed-pt";
import { copyShape, KIND_POLY, KIND_RECT, type BedShape } from "./bed-shape";

export const ABSURD_SIZE = 10;

export type RepairResult = { shape: BedShape | null; changed: boolean; dropped: boolean; log: string };

export function polyArea(ring: BedPt[] | null | undefined): number {
  if (!ring || ring.length < 3) return 0;
  let a = 0;
  const n = ring.length;
  for (let i = 0; i < n; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) * 0.5;
}

export function spanX(pts: BedPt[]): number {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    min = Math.min(min, p.x);
    max = Math.max(max, p.x);
  }
  return max - min;
}

export function spanY(pts: BedPt[]): number {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    min = Math.min(min, p.y);
    max = Math.max(max, p.y);
  }
  return max - min;
}

export function repairShape(raw: BedShape | null, areaMeasuredIn: number | null): RepairResult {
  const out: RepairResult = { shape: null, changed: false, dropped: false, log: "" };
  if (!raw) return out;
  const shape = copyShape(raw);
  const notes: string[] = [];
  if (!Number.isFinite(shape.rot)) {
    shape.rot = 0;
    notes.push("rot");
  }
  if (!Number.isFinite(shape.w) || shape.w < 0) {
    shape.w = 0;
    notes.push("w");
  }
  if (!Number.isFinite(shape.h) || shape.h < 0) {
    shape.h = 0;
    notes.push("h");
  }
  if (!Number.isFinite(shape.factor) || shape.factor <= 0) {
    shape.factor = 1;
    notes.push("factor");
  }
  const cleaned: BedPt[] = [];
  let prev: BedPt | null = null;
  let droppedPts = 0;
  let dupes = 0;
  for (const p of shape.points) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      droppedPts += 1;
      continue;
    }
    if (prev && distPt(prev, p) < 1e-6) {
      dupes += 1;
      continue;
    }
    cleaned.push(copyPt(p));
    prev = p;
  }
  if (droppedPts) notes.push(`bad-pts:${droppedPts}`);
  if (dupes) notes.push(`dupes:${dupes}`);
  if (cleaned.length >= 2 && distPt(cleaned[0], cleaned[cleaned.length - 1]) < 1e-4) cleaned.pop();
  shape.points = cleaned;
  if (shape.kind === KIND_RECT && shape.points.length < 3) {
    if (shape.w >= 1 && shape.h >= 1 && Number.isFinite(shape.w) && Number.isFinite(shape.h)) {
      shape.points = [pt(0, 0), pt(shape.w, 0), pt(shape.w, shape.h), pt(0, shape.h)];
      notes.push("rect-pts");
    }
  }
  if (shape.points.length < 3 || polyArea(shape.points) < 1e-4) {
    return { shape: null, changed: true, dropped: true, log: "drop empty/degenerate bed" };
  }
  const span = Math.max(spanX(shape.points), spanY(shape.points));
  if (areaMeasuredIn != null && areaMeasuredIn > 1 && Number.isFinite(areaMeasuredIn) && span > areaMeasuredIn * ABSURD_SIZE) {
    return { shape: null, changed: true, dropped: true, log: `drop absurd size ${span.toFixed(1)} > 10x ${areaMeasuredIn.toFixed(1)}` };
  }
  shape.kind = shape.kind === KIND_RECT && shape.points.length === 4 ? KIND_RECT : KIND_POLY;
  const w = spanX(shape.points);
  const h = spanY(shape.points);
  if (Math.abs(shape.w - w) > 1e-3 || Math.abs(shape.h - h) > 1e-3) {
    shape.w = Math.max(1, w);
    shape.h = Math.max(1, h);
    notes.push("bounds");
  }
  const same = !notes.length && samePoints(raw.points, shape.points) && raw.rot === shape.rot;
  if (same) {
    out.shape = raw;
    return out;
  }
  out.shape = shape;
  out.changed = true;
  out.log = `repair ${notes.join(",")}`;
  return out;
}

function samePoints(a: BedPt[], b: BedPt[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p, i) => Math.abs(p.x - b[i].x) <= 1e-9 && Math.abs(p.y - b[i].y) <= 1e-9);
}
