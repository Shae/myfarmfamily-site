import { copyPt, distPt, type BedPt } from "./bed-pt";

/** Real-world scale from 2-point measures. Port of BedMeasure.java. */

export const KIND_EDGE = "edge";
export const KIND_POINTS = "points";
export const CLOSE_DEG = 20;
export const AXIS_DEG = 30;

export type BedMeasureRow = {
  kind: string;
  edgeIndex: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  realIn: number;
};

export type BedMeasureResult = {
  scaleX: number;
  scaleY: number;
  uniform: boolean;
  applied: boolean;
  agreePct: number;
  widthIn: number;
  heightIn: number;
};

export function emptyMeasureResult(): BedMeasureResult {
  return { scaleX: 1, scaleY: 1, uniform: true, applied: false, agreePct: 100, widthIn: 0, heightIn: 0 };
}

export function copyMeasure(m: BedMeasureRow): BedMeasureRow {
  return { ...m };
}

export function measureLength(m: BedMeasureRow): number {
  return Math.hypot(m.bx - m.ax, m.by - m.ay);
}

export function headingDeg(m: BedMeasureRow): number {
  return (Math.atan2(m.by - m.ay, m.bx - m.ax) * 180) / Math.PI;
}

export function fromEdge(edgeIndex: number, a: BedPt, b: BedPt, realIn: number): BedMeasureRow {
  return { kind: KIND_EDGE, edgeIndex, ax: a.x, ay: a.y, bx: b.x, by: b.y, realIn };
}

export function fromPoints(a: BedPt, b: BedPt, realIn: number): BedMeasureRow {
  return { kind: KIND_POINTS, edgeIndex: -1, ax: a.x, ay: a.y, bx: b.x, by: b.y, realIn };
}

export function asPoints(m: BedMeasureRow): BedMeasureRow {
  return { ...m, kind: KIND_POINTS };
}

export function axisDistX(heading: number): number {
  const a = Math.abs(heading) % 180;
  return Math.min(a, 180 - a);
}

export function axisDistY(heading: number): number {
  return Math.abs((Math.abs(heading) % 180) - 90);
}

export function fit(measures: BedMeasureRow[] | null | undefined): BedMeasureResult {
  const out = emptyMeasureResult();
  if (!measures?.length) return out;
  const ok = measures.filter((m) => m && m.realIn > 0 && Number.isFinite(m.realIn) && measureLength(m) >= 1e-6 && Number.isFinite(measureLength(m)));
  if (!ok.length) return out;
  let num = 0;
  let den = 0;
  let hasX = false;
  let hasY = false;
  for (const m of ok) {
    const len = measureLength(m);
    num += len * m.realIn;
    den += len * len;
    if (axisDistX(headingDeg(m)) <= AXIS_DEG) hasX = true;
    if (axisDistY(headingDeg(m)) <= AXIS_DEG) hasY = true;
  }
  if (den < 1e-12) return out;
  const k = num / den;
  const rmsIso = rmsUniform(ok, k);
  out.scaleX = k;
  out.scaleY = k;
  out.uniform = true;
  out.applied = true;
  out.agreePct = agreePct(ok, k, k);
  if (ok.length >= 2 && hasX && hasY) {
    const xy = fitXY(ok);
    if (xy) {
      const rmsXy = rmsXY(ok, xy[0], xy[1]);
      if (rmsXy + 1e-9 < rmsIso) {
        out.scaleX = xy[0];
        out.scaleY = xy[1];
        out.uniform = false;
        out.agreePct = agreePct(ok, xy[0], xy[1]);
      }
    }
  }
  return out;
}

export function scalePoints(points: BedPt[], sx: number, sy: number): void {
  if (!Number.isFinite(sx) || !Number.isFinite(sy) || sx <= 0 || sy <= 0) return;
  for (const p of points) {
    p.x *= sx;
    p.y *= sy;
  }
}

export function remapAll(measures: BedMeasureRow[] | null | undefined, sx: number, sy: number): void {
  if (!measures) return;
  for (const m of measures) {
    m.ax *= sx;
    m.ay *= sy;
    m.bx *= sx;
    m.by *= sy;
  }
}

export function applyMeasures(points: BedPt[], m1: BedMeasureRow | null, m2: BedMeasureRow | null): BedMeasureResult {
  const out = emptyMeasureResult();
  if (!m1 || m1.realIn <= 0) return out;
  const len1 = measureLength(m1);
  if (len1 < 1e-6) return out;
  const k1 = m1.realIn / len1;
  if (!m2 || m2.realIn <= 0) {
    scaleUniform(points, k1);
    remap(m1, k1, 0, 0);
    out.scaleX = k1;
    out.scaleY = k1;
    out.uniform = true;
    out.applied = true;
    return out;
  }
  const len2 = measureLength(m2);
  if (len2 < 1e-6) {
    scaleUniform(points, k1);
    remap(m1, k1, 0, 0);
    out.scaleX = k1;
    out.scaleY = k1;
    out.uniform = true;
    out.applied = true;
    return out;
  }
  const k2 = m2.realIn / len2;
  const ux = (m1.bx - m1.ax) / len1;
  const uy = (m1.by - m1.ay) / len1;
  const vx = (m2.bx - m2.ax) / len2;
  const vy = (m2.by - m2.ay) / len2;
  const dot = Math.max(-1, Math.min(1, ux * vx + uy * vy));
  const ang = (Math.acos(Math.abs(dot)) * 180) / Math.PI;
  if (ang < CLOSE_DEG || Math.abs(ux * vy - uy * vx) < 1e-8) {
    const k = (k1 + k2) / 2;
    scaleUniform(points, k);
    remap(m1, k, 0, 0);
    remap(m2, k, 0, 0);
    out.scaleX = k;
    out.scaleY = k;
    out.uniform = true;
    out.applied = true;
    return out;
  }
  const det = ux * vy - uy * vx;
  let cx = 0;
  let cy = 0;
  if (!points.length) return out;
  for (const p of points) {
    cx += p.x;
    cy += p.y;
  }
  cx /= points.length;
  cy /= points.length;
  for (const p of points) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const a = (dx * vy - dy * vx) / det;
    const b = (ux * dy - uy * dx) / det;
    p.x = cx + a * k1 * ux + b * k2 * vx;
    p.y = cy + a * k1 * uy + b * k2 * vy;
  }
  remapAxes(m1, cx, cy, ux, uy, vx, vy, det, k1, k2);
  remapAxes(m2, cx, cy, ux, uy, vx, vy, det, k1, k2);
  out.scaleX = k1;
  out.scaleY = k2;
  out.uniform = false;
  out.applied = true;
  return out;
}

export function measuresToJson(list: BedMeasureRow[] | null | undefined): unknown[] {
  if (!list) return [];
  return list.filter(Boolean).map((m) => ({
    kind: KIND_POINTS,
    i: m.edgeIndex,
    ax: m.ax,
    ay: m.ay,
    bx: m.bx,
    by: m.by,
    real_in: m.realIn,
  }));
}

export function parseMeasures(raw: unknown): BedMeasureRow[] {
  if (!Array.isArray(raw)) return [];
  const out: BedMeasureRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const realIn = num(o.real_in);
    if (!(realIn > 0)) continue;
    out.push({
      kind: KIND_POINTS,
      edgeIndex: int(o.i, -1),
      ax: num(o.ax),
      ay: num(o.ay),
      bx: num(o.bx),
      by: num(o.by),
      realIn,
    });
  }
  return out;
}

export function foldAreaMeasures(areaMeasures: BedMeasureRow[] | null | undefined, bedMeasures: BedMeasureRow[][]): BedMeasureRow[] {
  const out: BedMeasureRow[] = [];
  for (const m of areaMeasures ?? []) if (m) out.push(asPoints(m));
  for (const list of bedMeasures) {
    for (const m of list) if (m && m.realIn > 0) out.push(asPoints(m));
  }
  return out;
}

export function lengthOf(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function fitXY(ok: BedMeasureRow[]): [number, number] | null {
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  let sxL = 0;
  let syL = 0;
  for (const m of ok) {
    const dx = m.bx - m.ax;
    const dy = m.by - m.ay;
    const dx2 = dx * dx;
    const dy2 = dy * dy;
    const l2 = m.realIn * m.realIn;
    sxx += dx2 * dx2;
    sxy += dx2 * dy2;
    syy += dy2 * dy2;
    sxL += dx2 * l2;
    syL += dy2 * l2;
  }
  const det = sxx * syy - sxy * sxy;
  if (Math.abs(det) < 1e-12) return null;
  const a = (syy * sxL - sxy * syL) / det;
  const b = (sxx * syL - sxy * sxL) / det;
  if (!(a > 0) || !(b > 0) || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  return [Math.sqrt(a), Math.sqrt(b)];
}

function rmsUniform(ok: BedMeasureRow[], k: number): number {
  let s = 0;
  let n = 0;
  for (const m of ok) {
    const pred = k * measureLength(m);
    const e = (pred - m.realIn) / m.realIn;
    s += e * e;
    n += 1;
  }
  return n === 0 ? 0 : Math.sqrt(s / n);
}

function rmsXY(ok: BedMeasureRow[], sx: number, sy: number): number {
  let s = 0;
  let n = 0;
  for (const m of ok) {
    const pred = Math.hypot(sx * (m.bx - m.ax), sy * (m.by - m.ay));
    const e = (pred - m.realIn) / m.realIn;
    s += e * e;
    n += 1;
  }
  return n === 0 ? 0 : Math.sqrt(s / n);
}

function agreePct(ok: BedMeasureRow[], sx: number, sy: number): number {
  let max = 0;
  for (const m of ok) {
    const pred = Math.hypot(sx * (m.bx - m.ax), sy * (m.by - m.ay));
    max = Math.max(max, Math.abs(pred - m.realIn) / m.realIn);
  }
  return Math.max(0, 100 * (1 - max));
}

function scaleUniform(points: BedPt[], k: number): void {
  for (const p of points) {
    p.x *= k;
    p.y *= k;
  }
}

function remap(m: BedMeasureRow, k: number, cx: number, cy: number): void {
  m.ax = (m.ax - cx) * k + cx;
  m.ay = (m.ay - cy) * k + cy;
  m.bx = (m.bx - cx) * k + cx;
  m.by = (m.by - cy) * k + cy;
}

function remapAxes(
  m: BedMeasureRow,
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  det: number,
  k1: number,
  k2: number,
): void {
  const a = mapOne(m.ax, m.ay, cx, cy, ux, uy, vx, vy, det, k1, k2);
  const b = mapOne(m.bx, m.by, cx, cy, ux, uy, vx, vy, det, k1, k2);
  m.ax = a[0];
  m.ay = a[1];
  m.bx = b[0];
  m.by = b[1];
}

function mapOne(
  x: number,
  y: number,
  cx: number,
  cy: number,
  ux: number,
  uy: number,
  vx: number,
  vy: number,
  det: number,
  k1: number,
  k2: number,
): [number, number] {
  const dx = x - cx;
  const dy = y - cy;
  const a = (dx * vy - dy * vx) / det;
  const b = (ux * dy - uy * dx) / det;
  return [cx + a * k1 * ux + b * k2 * vx, cy + a * k1 * uy + b * k2 * vy];
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function int(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function unusedDist(a: BedPt, b: BedPt): number {
  return distPt(a, b);
}

export function unusedCopy(p: BedPt): BedPt {
  return copyPt(p);
}
