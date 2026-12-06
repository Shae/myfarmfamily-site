/** Bed/planter rotation: 15° nudge and a soft snap. Port of BedRotate.java. */

export const STEP_DEG = 15;
export const SNAP_DEG = 4;

export function wrapRot(deg: number): number {
  let d = deg % 360;
  if (d <= -180) d += 360;
  else if (d > 180) d -= 360;
  return d;
}

export function snapRot(deg: number): number {
  const d = wrapRot(deg);
  const nearest = Math.round(d / STEP_DEG) * STEP_DEG;
  if (Math.abs(wrapRot(d - nearest)) <= SNAP_DEG) return wrapRot(nearest);
  return d;
}

export function nudgeRot(deg: number, steps: number): number {
  return wrapRot(deg + steps * STEP_DEG);
}

export function applyGestureRot(baseDeg: number, deltaDeg: number): number {
  return snapRot(baseDeg + deltaDeg);
}
