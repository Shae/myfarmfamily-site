import assert from "node:assert/strict";
import test from "node:test";
import {
  clusterCount,
  clusterIndexes,
  countBadgeText,
  ICON_L,
  ICON_M,
  ICON_S,
  iconScale,
  iconSizeLabel,
  iconSizeLetter,
  nextIconSize,
  normalizeIconSize,
  PREF_ZOOM_YEAR,
  stepZoom,
  timelineDayPx,
  visibleDays,
  YEAR_VISIBLE_DAYS,
  zoomFromPref,
  zoomPref,
  ZOOM_DAY,
  ZOOM_MONTH,
  ZOOM_WEEK,
  ZOOM_YEAR,
} from "./timeline";

test("normalizeIconSize defaults to M", () => {
  assert.equal(normalizeIconSize(null), ICON_M);
  assert.equal(normalizeIconSize(undefined), ICON_M);
  assert.equal(normalizeIconSize(""), ICON_M);
  assert.equal(normalizeIconSize("x"), ICON_M);
  assert.equal(normalizeIconSize("S"), ICON_M);
  assert.equal(normalizeIconSize(ICON_S), ICON_S);
  assert.equal(normalizeIconSize(ICON_M), ICON_M);
  assert.equal(normalizeIconSize(ICON_L), ICON_L);
});

test("iconScale S M L", () => {
  assert.equal(iconScale(ICON_S), 1);
  assert.equal(iconScale(ICON_M), 1.4);
  assert.equal(iconScale(ICON_L), 1.8);
  assert.equal(iconScale("nope"), 1.4);
});

test("nextIconSize cycles S to M to L to S", () => {
  assert.equal(nextIconSize(ICON_S), ICON_M);
  assert.equal(nextIconSize(ICON_M), ICON_L);
  assert.equal(nextIconSize(ICON_L), ICON_S);
  assert.equal(nextIconSize(null), ICON_L);
  assert.equal(iconSizeLetter(ICON_S), "S");
  assert.equal(iconSizeLabel(ICON_M), "Icon size M. Tap to change.");
  assert.equal(iconSizeLabel(ICON_L), "Icon size L. Tap to change.");
});

test("year zoom pref and stepZoom", () => {
  assert.equal(zoomPref(ZOOM_YEAR), PREF_ZOOM_YEAR);
  assert.equal(zoomFromPref(PREF_ZOOM_YEAR), ZOOM_YEAR);
  assert.equal(zoomFromPref(zoomPref(ZOOM_YEAR)), ZOOM_YEAR);
  assert.equal(stepZoom(ZOOM_MONTH, false, false), ZOOM_MONTH);
  assert.equal(stepZoom(ZOOM_MONTH, false, true), ZOOM_YEAR);
  assert.equal(stepZoom(ZOOM_YEAR, true, true), ZOOM_MONTH);
  assert.equal(stepZoom(ZOOM_YEAR, false, true), ZOOM_YEAR);
  assert.equal(stepZoom(ZOOM_WEEK, true, true), ZOOM_DAY);
  assert.equal(visibleDays(ZOOM_YEAR), YEAR_VISIBLE_DAYS);
});

test("timelineDayPx year uses YEAR_VISIBLE_DAYS", () => {
  assert.equal(timelineDayPx(365, ZOOM_YEAR), 1);
  assert.equal(timelineDayPx(730, ZOOM_YEAR), 2);
  assert.equal(timelineDayPx(300, ZOOM_MONTH), 10);
  assert.equal(timelineDayPx(70, ZOOM_WEEK), 10);
  assert.equal(timelineDayPx(48, ZOOM_DAY), 48);
});

test("clusterIndexes groups by distance from the first stamp", () => {
  const groups = clusterIndexes([10, 14, 40, 41, 90], 16);
  assert.deepEqual(groups, [
    [0, 1],
    [2, 3],
    [4, 4],
  ]);
  assert.equal(clusterCount(groups[0]), 2);
  assert.equal(clusterCount(groups[2]), 1);
  assert.deepEqual(clusterIndexes([], 16), []);
  assert.deepEqual(clusterIndexes([8], 16), [[0, 0]]);
});

test("clusterIndexes splits when first-to-last crosses the gap even if last-to-last is small", () => {
  const xs = [0, 4, 8, 12];
  const firstToLast = clusterIndexes(xs, 10);
  assert.deepEqual(firstToLast, [
    [0, 2],
    [3, 3],
  ]);
  const lastToLastWouldKeep = xs.every((_, i) => i === 0 || xs[i] - xs[i - 1] < 10);
  assert.equal(lastToLastWouldKeep, true);
  assert.equal(xs[xs.length - 1] - xs[0] >= 10, true);
});

test("countBadgeText caps at 99+", () => {
  assert.equal(countBadgeText(2), "2");
  assert.equal(countBadgeText(99), "99");
  assert.equal(countBadgeText(100), "99+");
});
