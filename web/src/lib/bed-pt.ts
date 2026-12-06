export type BedPt = { x: number; y: number };

export function pt(x: number, y: number): BedPt {
  return { x, y };
}

export function copyPt(p: BedPt): BedPt {
  return { x: p.x, y: p.y };
}

export function distPt(a: BedPt, b: BedPt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
