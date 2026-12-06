/** Horizontal placement for the season chart's pinned plant-name column. */

/**
 * Scroll offset that leaves today's marker just to the right of the pinned names.
 * markerPx is the marker's x inside the scrolling content.
 */
export function todayScrollLeft(markerPx: number, viewportPx: number, contentPx: number, pinPx: number): number {
  const max = Math.max(0, contentPx - Math.max(0, viewportPx));
  const pin = Number.isFinite(pinPx) && pinPx > 0 ? pinPx : 0;
  const marker = Number.isFinite(markerPx) ? markerPx : 0;
  return Math.min(max, Math.max(0, marker - pin));
}

/** Zoomed width so the days in view fill the lane beside the pinned column. */
export function seasonZoomCss(scale: number): string {
  const n = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return `calc(${n} * (100% - var(--mff-season-pin)) + var(--mff-season-pin))`;
}
