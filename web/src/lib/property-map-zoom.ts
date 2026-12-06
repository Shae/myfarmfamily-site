export const MIN_REL = 0.3;
export const MAX_REL = 30;
export const FIT_MARGIN = 0.08;
export const SNAP_ROT_DEG = 10;
export const OVERLAP_PX_DEFAULT = 48;

export function fitScale(viewW: number, viewH: number, imageW: number, imageH: number): number {
  if (!(viewW > 0) || !(viewH > 0) || !(imageW > 0) || !(imageH > 0)) return 1;
  return Math.min(viewW / imageW, viewH / imageH) * (1 - FIT_MARGIN);
}

export function minScale(fit: number): number {
  return fit > 0 ? fit * MIN_REL : 0;
}

export function maxScale(fit: number): number {
  return fit > 0 ? Math.max(fit * MAX_REL, minScale(fit)) : 0;
}

export function clampScale(scale: number, fit: number): number {
  if (!(fit > 0)) return scale;
  const lo = minScale(fit);
  const hi = maxScale(fit);
  if (scale < lo) return lo;
  if (scale > hi) return hi;
  return scale;
}

export function normalizeDeg(deg: number): number {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

export function snapRotation(deg: number): number {
  const d = normalizeDeg(deg);
  const cards = [0, 90, 180, 270, 360];
  for (const c of cards) {
    let diff = d - c;
    if (diff > 180) diff -= 360;
    else if (diff < -180) diff += 360;
    if (Math.abs(diff) <= SNAP_ROT_DEG) return c >= 360 ? 0 : c;
  }
  return d;
}

export function persistDeg(deg: number): number {
  return Math.round(normalizeDeg(deg)) % 360;
}

export function angleDiff(a: number, b: number): number {
  let d = normalizeDeg(b) - normalizeDeg(a);
  if (d > 180) d -= 360;
  else if (d < -180) d += 360;
  return d;
}

export type DrawnImageRect = { x: number; y: number; w: number; h: number };

/** Camera that aspect-fits the image in the view (letterboxed), matching PropertyMapZoom.fitScale. */
export function fitCamera(viewW: number, viewH: number, imageW: number, imageH: number): { scale: number; tx: number; ty: number } {
  const scale = fitScale(viewW, viewH, imageW, imageH);
  return {
    scale,
    tx: (viewW - imageW * scale) / 2,
    ty: (viewH - imageH * scale) / 2,
  };
}

/** Screen box of the photo after scale + translate (rotation is applied around this box's center). */
export function drawnImageRect(imageW: number, imageH: number, scale: number, tx: number, ty: number): DrawnImageRect {
  return { x: tx, y: ty, w: imageW * scale, h: imageH * scale };
}

/**
 * 0–1 points stored on the map are relative to the image, not the canvas.
 * Map them through image pixels × camera, never through view width/height.
 */
export function normToView(
  nx: number,
  ny: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
): { x: number; y: number } {
  return imageToScreen(nx * imageW, ny * imageH, imageW, imageH, scale, rotDeg, tx, ty);
}

export function imageToScreen(ix: number, iy: number, imageW: number, imageH: number, scale: number, rotDeg: number, tx: number, ty: number): { x: number; y: number } {
  const x = ix * scale;
  const y = iy * scale;
  const cx = imageW * scale * 0.5;
  const cy = imageH * scale * 0.5;
  const r = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const dx = x - cx;
  const dy = y - cy;
  return { x: dx * cos - dy * sin + cx + tx, y: dx * sin + dy * cos + cy + ty };
}

export function screenToImage(sx: number, sy: number, imageW: number, imageH: number, scale: number, rotDeg: number, tx: number, ty: number): { x: number; y: number } {
  const cx = imageW * scale * 0.5;
  const cy = imageH * scale * 0.5;
  const x = sx - tx - cx;
  const y = sy - ty - cy;
  const r = (-rotDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const rx = x * cos - y * sin + cx;
  const ry = x * sin + y * cos + cy;
  return { x: scale === 0 ? 0 : rx / scale, y: scale === 0 ? 0 : ry / scale };
}

export function screenToNorm(sx: number, sy: number, imageW: number, imageH: number, scale: number, rotDeg: number, tx: number, ty: number): { x: number; y: number } {
  const img = screenToImage(sx, sy, imageW, imageH, scale, rotDeg, tx, ty);
  return { x: imageW > 0 ? img.x / imageW : 0, y: imageH > 0 ? img.y / imageH : 0 };
}

export function keepImageAt(
  ix: number,
  iy: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  sx: number,
  sy: number,
): { tx: number; ty: number } {
  const cur = imageToScreen(ix, iy, imageW, imageH, scale, rotDeg, tx, ty);
  return { tx: tx + (sx - cur.x), ty: ty + (sy - cur.y) };
}

export function zoomAboutCursor(
  viewX: number,
  viewY: number,
  factor: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  fit: number,
): { scale: number; tx: number; ty: number } {
  const img = screenToImage(viewX, viewY, imageW, imageH, scale, rotDeg, tx, ty);
  const next = clampScale(scale * factor, fit);
  const kept = keepImageAt(img.x, img.y, imageW, imageH, next, rotDeg, tx, ty, viewX, viewY);
  return { scale: next, tx: kept.tx, ty: kept.ty };
}

export function pinchStep(
  imageW: number,
  imageH: number,
  fit: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  lastFocusX: number,
  lastFocusY: number,
  focusX: number,
  focusY: number,
  factor: number,
  dDeg: number,
): { scale: number; rotDeg: number; tx: number; ty: number } {
  const img = screenToImage(lastFocusX, lastFocusY, imageW, imageH, scale, rotDeg, tx, ty);
  const nextScale = clampScale(scale * factor, fit);
  const nextRot = rotDeg + dDeg;
  const t = keepImageAt(img.x, img.y, imageW, imageH, nextScale, nextRot, tx, ty, focusX, focusY);
  return { scale: nextScale, rotDeg: nextRot, tx: t.tx, ty: t.ty };
}

export function clampTranslate(
  viewW: number,
  viewH: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  overlap: number,
): { tx: number; ty: number } {
  const xs = [0, imageW, imageW, 0];
  const ys = [0, 0, imageH, imageH];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 4; i += 1) {
    const p = imageToScreen(xs[i], ys[i], imageW, imageH, scale, rotDeg, tx, ty);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  let ox = overlap;
  let oy = overlap;
  const iw = maxX - minX;
  const ih = maxY - minY;
  if (iw > 0) ox = Math.min(overlap, iw * 0.5);
  if (ih > 0) oy = Math.min(overlap, ih * 0.5);
  if (!(ox > 0)) ox = 1;
  if (!(oy > 0)) oy = 1;
  let dx = 0;
  let dy = 0;
  if (maxX < ox) dx = ox - maxX;
  else if (minX > viewW - ox) dx = viewW - ox - minX;
  if (maxY < oy) dy = oy - maxY;
  else if (minY > viewH - oy) dy = viewH - oy - minY;
  return { tx: tx + dx, ty: ty + dy };
}

/**
 * Resize uses the same fit rect as Fit. A zoomed camera keeps its scale as a
 * multiple of fit, and the image point under the old view center stays centered.
 */
export function refitRelative(
  prevViewW: number,
  prevViewH: number,
  nextViewW: number,
  nextViewH: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
): { scale: number; tx: number; ty: number } {
  const oldFit = fitCamera(prevViewW, prevViewH, imageW, imageH);
  const nextFit = fitCamera(nextViewW, nextViewH, imageW, imageH);
  const rel = oldFit.scale > 0 ? scale / oldFit.scale : 1;
  const nextScale = clampScale(nextFit.scale * rel, nextFit.scale);
  const focus = screenToImage(prevViewW / 2, prevViewH / 2, imageW, imageH, scale, rotDeg, tx, ty);
  const kept = keepImageAt(focus.x, focus.y, imageW, imageH, nextScale, rotDeg, nextFit.tx, nextFit.ty, nextViewW / 2, nextViewH / 2);
  return { scale: nextScale, tx: kept.tx, ty: kept.ty };
}

/** Pointer delta is applied 1:1. Fit zoom keeps a little slack. Zoomed in, only the photo edges stop the drag. */
export function panBy(
  dx: number,
  dy: number,
  viewW: number,
  viewH: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  fit: number,
  overlap: number,
): { tx: number; ty: number } {
  return clampPan(viewW, viewH, imageW, imageH, scale, rotDeg, tx + dx, ty + dy, fit, overlap);
}

export function clampPan(
  viewW: number,
  viewH: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  fit: number,
  overlap: number,
): { tx: number; ty: number } {
  const zoomed = fit > 0 && scale > fit * 1.001;
  if (!zoomed) return clampTranslate(viewW, viewH, imageW, imageH, scale, rotDeg, tx, ty, overlap);
  const box = imageBounds(imageW, imageH, scale, rotDeg, tx, ty);
  let dx = 0;
  let dy = 0;
  const iw = box.maxX - box.minX;
  const ih = box.maxY - box.minY;
  if (iw >= viewW) {
    if (box.minX > 0) dx = -box.minX;
    else if (box.maxX < viewW) dx = viewW - box.maxX;
  } else {
    const slack = clampTranslate(viewW, viewH, imageW, imageH, scale, rotDeg, tx, ty, overlap);
    dx = slack.tx - tx;
  }
  if (ih >= viewH) {
    if (box.minY > 0) dy = -box.minY;
    else if (box.maxY < viewH) dy = viewH - box.maxY;
  } else {
    const slack = clampTranslate(viewW, viewH, imageW, imageH, scale, rotDeg, tx, ty, overlap);
    dy = slack.ty - ty;
  }
  return { tx: tx + dx, ty: ty + dy };
}

function imageBounds(imageW: number, imageH: number, scale: number, rotDeg: number, tx: number, ty: number) {
  const xs = [0, imageW, imageW, 0];
  const ys = [0, 0, imageH, imageH];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 4; i += 1) {
    const p = imageToScreen(xs[i], ys[i], imageW, imageH, scale, rotDeg, tx, ty);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, maxX, minY, maxY };
}

export function releaseCamera(
  viewW: number,
  viewH: number,
  imageW: number,
  imageH: number,
  scale: number,
  rotDeg: number,
  tx: number,
  ty: number,
  overlap: number,
): { scale: number; rotDeg: number; tx: number; ty: number } {
  const t = clampTranslate(viewW, viewH, imageW, imageH, scale, rotDeg, tx, ty, overlap);
  return { scale, rotDeg, tx: t.tx, ty: t.ty };
}
