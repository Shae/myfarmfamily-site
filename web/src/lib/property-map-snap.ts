import { closestOnSeg, copyMapPt, distMap, type MapPt } from "./property-geom";

export const SNAP_DP = 14;

export function snapThresholdNorm(dp: number, density: number, camScale: number, imageW: number): number {
  const px = dp * Math.max(0.5, density);
  const img = Math.max(1, camScale * Math.max(1, imageW));
  return Math.max(1e-6, px / img);
}

export function snapPoint(p: MapPt, rings: MapPt[][] | null | undefined, threshold: number, skipRing = -1, skipVertex = -1): MapPt {
  if (!(threshold > 0) || !rings?.length) return copyMapPt(p);
  let bestV: MapPt | null = null;
  let bestVd = threshold;
  let bestE: MapPt | null = null;
  let bestEd = threshold;
  rings.forEach((ring, r) => {
    if (!ring?.length) return;
    const n = ring.length;
    for (let i = 0; i < n; i += 1) {
      const v = ring[i];
      if (!v) continue;
      if (r === skipRing && i === skipVertex) continue;
      const d = distMap(p, v);
      if (d <= bestVd) {
        bestVd = d;
        bestV = v;
      }
    }
    if (n < 2) return;
    const closed = n >= 3;
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i += 1) {
      if (r === skipRing && (i === skipVertex || (i + 1) % n === skipVertex)) continue;
      const a = ring[i];
      const b = ring[(i + 1) % n];
      if (!a || !b) continue;
      const on = closestOnSeg(p, a, b);
      const d = distMap(p, on);
      if (d <= bestEd) {
        bestEd = d;
        bestE = on;
      }
    }
  });
  if (bestV) return copyMapPt(bestV);
  if (bestE) return bestE;
  return copyMapPt(p);
}
