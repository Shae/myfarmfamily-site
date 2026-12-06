import { containsRing, distToRing, shoelace, type MapPt } from "./property-geom";

export type MapHitCand = { id: string; locked: boolean; ring: MapPt[] };

export function pickShape(shapes: MapHitCand[] | null, selectedId: string | null, x: number, y: number, strokeThresh = 0): string | null {
  if (!shapes?.length) return null;
  const sel = selectedId ?? "";
  if (sel) {
    for (const c of shapes) {
      if (!c || c.id !== sel || c.locked) continue;
      if (hits(c, x, y, strokeThresh)) return c.id;
    }
  }
  let best: string | null = null;
  let bestArea = Infinity;
  for (const c of shapes) {
    if (!c || !hits(c, x, y, strokeThresh)) continue;
    const area = shoelace(c.ring);
    if (area < bestArea) {
      bestArea = area;
      best = c.id;
    }
  }
  return best;
}

function hits(c: MapHitCand, x: number, y: number, strokeThresh: number): boolean {
  if (containsRing(c.ring, x, y)) return true;
  if (!(strokeThresh > 0)) return false;
  return distToRing(c.ring, x, y, true) <= strokeThresh;
}
