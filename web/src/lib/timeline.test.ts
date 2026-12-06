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
  LABEL_BAND_MONTH,
  LABEL_BAND_TICK,
  labelVisible,
  nextIconSize,
  normalizeIconSize,
  PREF_ZOOM_YEAR,
  stepZoom,
  timelineDayPx,
  timelineWheelIntent,
  visibleDays,
  visibleRulerLabels,
  YEAR_VISIBLE_DAYS,
  zoomFromPref,
  zoomPref,
  ZOOM_DAY,
  ZOOM_MONTH,
  ZOOM_WEEK,
  ZOOM_YEAR,
  type RulerLabel,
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

test("timelineWheelIntent zooms on ctrl/meta and pinch, pages on a plain vertical wheel", () => {
  assert.equal(timelineWheelIntent({ deltaX: 0, deltaY: 40 }), "page");
  assert.equal(timelineWheelIntent({ deltaX: 0, deltaY: -80 }), "page");
  assert.equal(timelineWheelIntent({ ctrlKey: true, deltaX: 0, deltaY: 40 }), "zoom");
  assert.equal(timelineWheelIntent({ metaKey: true, deltaX: 0, deltaY: -20 }), "zoom");
  assert.equal(timelineWheelIntent({ ctrlKey: true, deltaX: 4, deltaY: 12 }), "zoom");
  assert.equal(timelineWheelIntent({ deltaX: 30, deltaY: 4 }), "pan");
  assert.equal(timelineWheelIntent({ deltaX: -50, deltaY: 10 }), "pan");
});

function tick(hour: number, text: string, extra: Partial<RulerLabel> = {}): RulerLabel {
  return {
    dayIndex: 0,
    hour,
    text,
    shortText: extra.shortText ?? text,
    key: extra.key ?? `h${hour}`,
    band: extra.band ?? LABEL_BAND_TICK,
    weekStart: false,
    pinnedLeft: extra.pinnedLeft ?? false,
  };
}

test("visibleRulerLabels skips Day midnight dates and Year pinnedLeft", () => {
  const measure = (text: string) => text.length * 4;
  const midnight: RulerLabel = {
    ...tick(0, "Tue, Dec 1"),
    band: LABEL_BAND_MONTH,
    key: "midnight",
  };
  const hour = tick(3, "3 AM");
  const day = visibleRulerLabels([midnight, hour], {
    zoom: ZOOM_DAY,
    pad: 0,
    dayPx: 720,
    density: 1,
    offsetX: 0,
    viewWidth: 720,
    measure,
    baseSize: 12,
    minSize: 9,
  });
  assert.equal(day.some((label) => label.key === "midnight"), false);
  assert.equal(day.some((label) => label.key === "h3"), true);

  const pinned = { ...tick(0, "May"), band: LABEL_BAND_MONTH, key: "may", pinnedLeft: true };
  const june = { ...tick(0, "Jun"), band: LABEL_BAND_MONTH, key: "jun", dayIndex: 30 };
  const year = visibleRulerLabels([pinned, june], {
    zoom: ZOOM_YEAR,
    pad: 0,
    dayPx: 2,
    density: 1,
    offsetX: 0,
    viewWidth: 400,
    measure,
    baseSize: 12,
    minSize: 9,
  });
  assert.equal(year.some((label) => label.key === "may"), false);
  assert.equal(year.some((label) => label.key === "jun"), true);
});

test("visibleRulerLabels thins overlapping Day-zoom hour labels", () => {
  const wide = () => 80;
  const labels = [tick(0, "12 AM"), tick(3, "3 AM"), tick(6, "6 AM")];
  const thinned = visibleRulerLabels(labels, {
    zoom: ZOOM_DAY,
    pad: 0,
    dayPx: 240,
    density: 1,
    offsetX: 0,
    viewWidth: 240,
    measure: wide,
    baseSize: 12,
    minSize: 9,
  });
  assert.equal(thinned.length, 1);
  assert.equal(thinned[0].key, "h0");

  const slim = () => 8;
  const all = visibleRulerLabels(labels, {
    zoom: ZOOM_DAY,
    pad: 0,
    dayPx: 720,
    density: 1,
    offsetX: 0,
    viewWidth: 720,
    measure: slim,
    baseSize: 12,
    minSize: 9,
  });
  assert.equal(all.length, 3);
  assert.equal(labelVisible(-10, 20, 100, 0), false);
  assert.equal(labelVisible(10, 20, 100, 0), true);
});
