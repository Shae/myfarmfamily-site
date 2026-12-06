/** Bed canvas camera. Fit and pan share one rectangle so a drag stays 1:1 until an edge. */

export const BED_PAD = 32;
export const BED_PAN_SLACK = 48;

export function bedFit(viewW: number, viewH: number, bedW: number, bedH: number): { scale: number; x: number; y: number } {
  const bw = Math.max(bedW, 8);
  const bh = Math.max(bedH, 8);
  const scale = Math.min(40, Math.max(1.5, Math.min((viewW - BED_PAD * 2) / bw, (viewH - BED_PAD * 2) / bh)));
  return { scale, x: BED_PAD, y: BED_PAD };
}

/** Apply a pointer delta, then clamp. At fit, a little slack remains. Zoomed in, only the bed edges stop the drag. */
export function panBed(
  dx: number,
  dy: number,
  viewW: number,
  viewH: number,
  bedW: number,
  bedH: number,
  scale: number,
  x: number,
  y: number,
): { x: number; y: number } {
  const fit = bedFit(viewW, viewH, bedW, bedH).scale;
  return clampBedPan(viewW, viewH, bedW, bedH, scale, x + dx, y + dy, fit);
}

export function clampBedPan(
  viewW: number,
  viewH: number,
  bedW: number,
  bedH: number,
  scale: number,
  x: number,
  y: number,
  fit: number,
): { x: number; y: number } {
  const sw = Math.max(bedW, 8) * scale;
  const sh = Math.max(bedH, 8) * scale;
  const zoomed = fit > 0 && scale > fit * 1.001;
  return {
    x: clampAxis(viewW, sw, x, zoomed ? 0 : BED_PAN_SLACK),
    y: clampAxis(viewH, sh, y, zoomed ? 0 : BED_PAN_SLACK),
  };
}

function clampAxis(view: number, size: number, origin: number, slack: number): number {
  if (size >= view) {
    if (origin > 0) return 0;
    if (origin + size < view) return view - size;
    return origin;
  }
  const keep = Math.min(slack, size);
  if (origin + size < keep) return keep - size;
  if (origin > view - keep) return view - keep;
  return origin;
}
