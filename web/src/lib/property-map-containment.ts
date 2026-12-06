import { centroid, containsRing, copyRing, type MapPt } from "./property-geom";

export type NestShape = {
  id: string;
  kind: string;
  name: string;
  areaId: string;
  points: MapPt[];
  deleted?: boolean;
};

export type Nest = {
  childAreaId: string;
  parentAreaId: string;
  childName: string;
  parentName: string;
};

export const KIND_PROPERTY = "property";
export const KIND_BUILDING = "building";
export const KIND_AREA = "area";

export function areasInside(outline: NestShape | null | undefined, shapes: NestShape[] | null | undefined): NestShape[] {
  if (!outline || !shapes) return [];
  const ring = copyRing(outline.points);
  if (ring.length < 3) return [];
  const out: NestShape[] = [];
  for (const shape of shapes) {
    if (!shape || shape.deleted || shape.id === outline.id) continue;
    if (shape.kind === KIND_PROPERTY) continue;
    const inner = copyRing(shape.points);
    if (inner.length < 3) continue;
    const c = centroid(inner);
    if (containsRing(ring, c.x, c.y)) out.push(shape);
  }
  out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id));
  return out;
}

export function suggestedNests(shapes: NestShape[] | null | undefined): Nest[] {
  if (!shapes?.length) return [];
  const withArea = shapes.filter((s) => s && !s.deleted && s.areaId && s.kind !== KIND_PROPERTY && copyRing(s.points).length >= 3);
  const out: Nest[] = [];
  for (const child of withArea) {
    let parent: NestShape | null = null;
    let bestArea = Infinity;
    for (const cand of withArea) {
      if (cand.id === child.id || cand.areaId === child.areaId) continue;
      const ring = copyRing(cand.points);
      const inner = copyRing(child.points);
      const c = centroid(inner);
      if (!containsRing(ring, c.x, c.y)) continue;
      const area = ringArea(ring);
      if (area < bestArea) {
        bestArea = area;
        parent = cand;
      }
    }
    if (parent) {
      out.push({
        childAreaId: child.areaId,
        parentAreaId: parent.areaId,
        childName: child.name,
        parentName: parent.name,
      });
    }
  }
  return out;
}

function ringArea(ring: MapPt[]): number {
  let a = 0;
  const n = ring.length;
  for (let i = 0; i < n; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) * 0.5;
}
