import assert from "node:assert/strict";
import test from "node:test";
import { clamp01, containsRing, mapPt, parseMapRing } from "./property-geom";
import { MapEditSession } from "./property-map-history";
import { pickShape } from "./property-map-hit";
import { snapPoint } from "./property-map-snap";
import { clampScale, clampTranslate, drawnImageRect, fitCamera, fitScale, imageToScreen, minScale, maxScale, normToView, panBy, refitRelative, SNAP_ROT_DEG, snapRotation, zoomAboutCursor } from "./property-map-zoom";
import { areasInside, KIND_AREA, KIND_PROPERTY } from "./property-map-containment";
import { mapColorCss, normalizeMapColor } from "./property-map-colors";

test("map points stay in the 0 to 1 image space", () => {
  const points = parseMapRing([
    [0.2, 0.3],
    [-1, 2],
    ["nope", 0.5],
  ]);
  assert.deepEqual(
    points.map((p) => ({ x: p.x, y: p.y })),
    [
      { x: 0.2, y: 0.3 },
      { x: 0, y: 1 },
    ],
  );
  assert.equal(clamp01(-1), 0);
  assert.equal(clamp01(2), 1);
});

test("min zoom allows 0.3 fit and clamps below", () => {
  const fit = 2;
  assert.equal(minScale(fit), 0.6);
  assert.equal(clampScale(0.6, fit), 0.6);
  assert.equal(clampScale(0.1, fit), 0.6);
  assert.equal(clampScale(2, fit), 2);
  assert.equal(maxScale(fit), 60);
  assert.equal(clampScale(70, fit), 60);
  assert.equal(clampScale(30, fit), 30);
});

test("fit includes margin", () => {
  const flush = Math.min(400 / 200, 300 / 100);
  const fit = fitScale(400, 300, 200, 100);
  assert.equal(fit, flush * (1 - 0.08));
  assert.ok(fit < flush);
});

test("corner can sit at view center", () => {
  const t = clampTranslate(400, 400, 200, 100, 1, 0, 200, 200, 48);
  assert.equal(t.tx, 200);
  assert.equal(t.ty, 200);
  const p = imageToScreen(0, 0, 200, 100, 1, 0, t.tx, t.ty);
  assert.equal(p.x, 200);
  assert.equal(p.y, 200);
});

test("normalized map points land on the aspect-fit image rect, not the canvas", () => {
  const viewW = 800;
  const viewH = 400;
  const imageW = 200;
  const imageH = 200;
  const cam = fitCamera(viewW, viewH, imageW, imageH);
  const rect = drawnImageRect(imageW, imageH, cam.scale, cam.tx, cam.ty);
  assert.ok(rect.w < viewW);
  assert.ok(Math.abs(rect.h - viewH * (1 - 0.08)) < 0.5);
  const origin = normToView(0, 0, imageW, imageH, cam.scale, 0, cam.tx, cam.ty);
  const corner = normToView(1, 1, imageW, imageH, cam.scale, 0, cam.tx, cam.ty);
  const mid = normToView(0.5, 0.5, imageW, imageH, cam.scale, 0, cam.tx, cam.ty);
  assert.ok(Math.abs(origin.x - rect.x) < 0.02);
  assert.ok(Math.abs(origin.y - rect.y) < 0.02);
  assert.ok(Math.abs(corner.x - (rect.x + rect.w)) < 0.02);
  assert.ok(Math.abs(corner.y - (rect.y + rect.h)) < 0.02);
  assert.ok(Math.abs(mid.x - viewW / 2) < 0.5);
  assert.ok(Math.abs(mid.y - viewH / 2) < 0.5);
  assert.ok(origin.x > 1);
  assert.ok(corner.x < viewW - 1);
  const canvasMapped = { x: 1 * viewW, y: 1 * viewH };
  assert.ok(Math.abs(corner.x - canvasMapped.x) > 50);
  const zoomed = zoomAboutCursor(mid.x, mid.y, 2, imageW, imageH, cam.scale, 0, cam.tx, cam.ty, cam.scale);
  const midZoomed = normToView(0.5, 0.5, imageW, imageH, zoomed.scale, 0, zoomed.tx, zoomed.ty);
  assert.ok(Math.abs(midZoomed.x - mid.x) < 0.05);
  assert.ok(Math.abs(midZoomed.y - mid.y) < 0.05);
});

test("zoom about cursor keeps the image point", () => {
  const before = imageToScreen(50, 25, 200, 100, 1, 0, 10, 20);
  const next = zoomAboutCursor(before.x, before.y, 2, 200, 100, 1, 0, 10, 20, 1);
  const after = imageToScreen(50, 25, 200, 100, next.scale, 0, next.tx, next.ty);
  assert.ok(Math.abs(after.x - before.x) < 0.02);
  assert.ok(Math.abs(after.y - before.y) < 0.02);
});

test("resize refit keeps zoom relative to fit and the overlay on the photo", () => {
  const imageW = 200;
  const imageH = 200;
  const fit = fitCamera(800, 400, imageW, imageH);
  const resized = refitRelative(800, 400, 1000, 500, imageW, imageH, fit.scale, 0, fit.tx, fit.ty);
  const nextFit = fitCamera(1000, 500, imageW, imageH);
  assert.ok(Math.abs(resized.scale - nextFit.scale) < 0.02);
  assert.ok(Math.abs(resized.tx - nextFit.tx) < 0.5);
  assert.ok(Math.abs(resized.ty - nextFit.ty) < 0.5);
  const zoomed = zoomAboutCursor(400, 200, 2, imageW, imageH, fit.scale, 0, fit.tx, fit.ty, fit.scale);
  const rel = zoomed.scale / fit.scale;
  const kept = refitRelative(800, 400, 600, 300, imageW, imageH, zoomed.scale, 0, zoomed.tx, zoomed.ty);
  const smallFit = fitCamera(600, 300, imageW, imageH);
  assert.ok(Math.abs(kept.scale / smallFit.scale - rel) < 0.02);
  const rect = drawnImageRect(imageW, imageH, kept.scale, kept.tx, kept.ty);
  const origin = normToView(0, 0, imageW, imageH, kept.scale, 0, kept.tx, kept.ty);
  assert.ok(Math.abs(origin.x - rect.x) < 0.02);
  assert.ok(Math.abs(origin.y - rect.y) < 0.02);
});

test("zoomed pan moves 1:1 and stops at the photo edge", () => {
  const imageW = 200;
  const imageH = 100;
  const fit = fitScale(400, 300, imageW, imageH);
  const scale = fit * 3;
  const start = { tx: -40, ty: -10 };
  const moved = panBy(15, -6, 400, 300, imageW, imageH, scale, 0, start.tx, start.ty, fit, 48);
  assert.equal(moved.tx, start.tx + 15);
  assert.equal(moved.ty, start.ty - 6);
  const past = panBy(5000, 0, 400, 300, imageW, imageH, scale, 0, start.tx, start.ty, fit, 48);
  assert.equal(past.tx, 0);
});

test("rotation snaps to cardinals", () => {
  assert.equal(snapRotation(8), 0);
  assert.equal(snapRotation(95), 90);
  assert.equal(SNAP_ROT_DEG, 10);
});

test("snap prefers a vertex over an edge", () => {
  const rings = [
    [mapPt(0.1, 0.1), mapPt(0.9, 0.1), mapPt(0.9, 0.9), mapPt(0.1, 0.9)],
  ];
  const snapped = snapPoint(mapPt(0.11, 0.11), rings, 0.05);
  assert.ok(Math.abs(snapped.x - 0.1) < 1e-6);
  assert.ok(Math.abs(snapped.y - 0.1) < 1e-6);
});

test("pick shape prefers the selected unlocked ring then the smallest", () => {
  const big = { id: "big", locked: false, ring: [mapPt(0, 0), mapPt(1, 0), mapPt(1, 1), mapPt(0, 1)] };
  const small = { id: "small", locked: false, ring: [mapPt(0.2, 0.2), mapPt(0.4, 0.2), mapPt(0.4, 0.4), mapPt(0.2, 0.4)] };
  assert.equal(pickShape([big, small], null, 0.3, 0.3), "small");
  assert.equal(pickShape([big, small], "big", 0.3, 0.3), "big");
});

test("edit session undo includes a new point", () => {
  const session = new MapEditSession();
  session.addPoint(0.2, 0.3);
  assert.equal(session.draft.length, 1);
  assert.equal(session.undo(), true);
  assert.equal(session.draft.length, 0);
  assert.equal(session.redo(), true);
  assert.equal(session.draft.length, 1);
});

test("areas inside uses the centroid", () => {
  const outline = {
    id: "p",
    kind: KIND_PROPERTY,
    name: "Place",
    areaId: "loc",
    points: [mapPt(0, 0), mapPt(1, 0), mapPt(1, 1), mapPt(0, 1)],
  };
  const inner = {
    id: "a",
    kind: KIND_AREA,
    name: "Bed",
    areaId: "bed",
    points: [mapPt(0.2, 0.2), mapPt(0.4, 0.2), mapPt(0.4, 0.4), mapPt(0.2, 0.4)],
  };
  const outside = {
    id: "b",
    kind: KIND_AREA,
    name: "Road",
    areaId: "road",
    points: [mapPt(1.2, 1.2), mapPt(1.4, 1.2), mapPt(1.4, 1.4), mapPt(1.2, 1.4)].map((p) => mapPt(clamp01(p.x), clamp01(p.y))),
  };
  const found = areasInside(outline, [inner, outside]);
  assert.ok(found.some((s) => s.id === "a"));
  assert.ok(containsRing(outline.points, 0.3, 0.3));
});

test("map colors stay on theme tokens", () => {
  assert.equal(normalizeMapColor("accent_leaf"), "leaf");
  assert.equal(normalizeMapColor(""), "");
  assert.match(mapColorCss("red"), /var\(--mff-/);
  assert.match(mapColorCss("leaf"), /var\(--mff-leaf\)/);
});
