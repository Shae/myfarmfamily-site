export const MAP_MAX_POINTS = 200;

export type MapPt = { x: number; y: number; bulge?: number; fillet?: number };

export function mapPt(x: number, y: number, bulge = 0, fillet = 0): MapPt {
  return { x, y, bulge, fillet };
}

export function copyMapPt(p: MapPt): MapPt {
  return { x: p.x, y: p.y, bulge: p.bulge ?? 0, fillet: p.fillet ?? 0 };
}

export function copyRing(inPts: MapPt[] | null | undefined): MapPt[] {
  return (inPts ?? []).filter(Boolean).map(copyMapPt);
}

export function distMap(a: MapPt, b: MapPt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clamp01(v: number): number {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

export function closedRing(raw: MapPt[] | null | undefined): MapPt[] {
  const pts = copyRing(raw);
  if (pts.length >= 2 && distMap(pts[0], pts[pts.length - 1]) < 1e-6) pts.pop();
  return pts;
}

export function parseMapRing(raw: unknown): MapPt[] {
  const arr = asArray(raw);
  if (!arr) return [];
  const out: MapPt[] = [];
  for (const item of arr) {
    if (out.length >= MAP_MAX_POINTS + 4) break;
    if (!Array.isArray(item) || item.length < 2) continue;
    const x = Number(item[0]);
    const y = Number(item[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const bulge = item.length >= 3 ? num(item[2]) : 0;
    const fillet = item.length >= 4 ? num(item[3]) : 0;
    out.push(mapPt(clamp01(x), clamp01(y), bulge, fillet));
  }
  return closedRing(out);
}

export function ringToJson(ring: MapPt[]): number[][] {
  return closedRing(ring).map((p) => {
    const x = round6(p.x);
    const y = round6(p.y);
    const bulge = p.bulge ?? 0;
    const fillet = p.fillet ?? 0;
    if (Math.abs(fillet) > 1e-9) return [x, y, round6(bulge), round6(fillet)];
    if (Math.abs(bulge) > 1e-9) return [x, y, round6(bulge)];
    return [x, y];
  });
}

export function containsRing(raw: MapPt[] | null | undefined, x: number, y: number): boolean {
  const ring = closedRing(raw);
  const n = ring.length;
  if (n < 3) return false;
  let odd = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const denom = b.y - a.y === 0 ? 1e-12 : b.y - a.y;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / denom + a.x) odd = !odd;
  }
  return odd;
}

export function shoelace(raw: MapPt[] | null | undefined): number {
  const ring = closedRing(raw);
  const n = ring.length;
  if (n < 3) return 0;
  let a = 0;
  for (let i = 0; i < n; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) * 0.5;
}

export function centroid(raw: MapPt[] | null | undefined): MapPt {
  const ring = closedRing(raw);
  if (!ring.length) return mapPt(0.5, 0.5);
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p.x;
    y += p.y;
  }
  return mapPt(x / ring.length, y / ring.length);
}

export function closestOnSeg(p: MapPt, a: MapPt, b: MapPt): MapPt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-18) return copyMapPt(a);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return mapPt(a.x + t * dx, a.y + t * dy);
}

export function distToRing(raw: MapPt[] | null | undefined, x: number, y: number, close: boolean): number {
  const ring = close ? closedRing(raw) : copyRing(raw);
  if (ring.length < 2) return Infinity;
  const tap = mapPt(x, y);
  const n = ring.length;
  const segs = close ? n : n - 1;
  let best = Infinity;
  for (let i = 0; i < segs; i += 1) {
    const on = closestOnSeg(tap, ring[i], ring[(i + 1) % n]);
    best = Math.min(best, distMap(tap, on));
  }
  return best;
}

function asArray(raw: unknown): unknown[] | null {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
