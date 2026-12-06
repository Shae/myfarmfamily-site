import assert from "node:assert/strict";
import test from "node:test";
import { dayIndexOf } from "./breeding-dates";
import {
  centerLabel,
  centerMillis,
  clusterCount,
  clusterIndexes,
  clusterMinGapPx,
  countBadgeText,
  dayDateBand,
  ICON_L,
  ICON_M,
  ICON_S,
  LABEL_GAP_DP,
  iconScale,
  iconSizeLabel,
  iconSizeLetter,
  LABEL_BAND_MONTH,
  LABEL_BAND_TICK,
  labelVisible,
  labelX,
  lineX,
  nextIconSize,
  normalizeIconSize,
  PREF_ZOOM_YEAR,
  rangeEnd,
  rangeStart,
  rulerLabels,
  stepZoom,
  stripIconPx,
  timelineDayPx,
  timelineWheelIntent,
  visibleDayBounds,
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

test("month ruler shows day numbers and keeps each month name on that month's start", () => {
  const now = new Date(2026, 11, 6, 12).getTime();
  const start = rangeStart(now);
  const dayCount = dayIndexOf(start, rangeEnd(now)) + 1;
  const nov20 = new Date(2026, 10, 20, 12).getTime();
  const nov1 = new Date(2026, 10, 1).getTime();
  const dec1 = new Date(2026, 11, 1).getTime();
  const pad = 12;
  const dayPx = 23;
  const viewW = 690;
  const nov20Index = dayIndexOf(start, nov20);
  const offsetX = Math.max(0, pad + (nov20Index + 0.5) * dayPx - viewW / 2);
  const bounds = visibleDayBounds(offsetX, viewW, pad, dayPx, dayCount);
  const labels = rulerLabels(ZOOM_MONTH, bounds.first, bounds.last, start, 0);

  const twenty = labels.find((label) => label.band === LABEL_BAND_TICK && label.dayIndex === nov20Index);
  assert.equal(twenty?.text, "20");
  assert.equal(lineX(twenty!, pad, dayPx), pad + nov20Index * dayPx);

  const dec = labels.find((label) => label.band === LABEL_BAND_MONTH && label.text === "Dec");
  assert.ok(dec);
  assert.equal(dec.pinnedLeft, false);
  assert.equal(dec.dayIndex, dayIndexOf(start, dec1));
  assert.equal(lineX(dec, pad, dayPx), pad + dec.dayIndex * dayPx);

  const nov = labels.find((label) => label.band === LABEL_BAND_MONTH && label.text === "Nov");
  assert.ok(nov);
  assert.equal(nov.dayIndex, dayIndexOf(start, nov1));
  assert.equal(labels.filter((label) => label.band === LABEL_BAND_MONTH && label.text === "Dec").length, 1);

  const shown = visibleRulerLabels(labels, {
    zoom: ZOOM_MONTH,
    pad,
    dayPx,
    density: 1,
    offsetX,
    viewWidth: viewW,
    measure: (text) => text.length * 7,
    baseSize: 12.5,
    minSize: 10.5,
  });
  const months = shown.filter((label) => label.band === LABEL_BAND_MONTH);
  assert.deepEqual(months.map((label) => label.text).filter((text) => text === "Dec"), ["Dec"]);
  const decShown = shown.find((label) => label.key === dec.key);
  assert.ok(decShown);
  assert.equal(decShown.x, labelX(lineX(dec, pad, dayPx), 1));
  const novShown = shown.find((label) => label.key === nov.key);
  assert.ok(novShown);
  assert.equal(novShown.x, offsetX + viewW * 0.22 + LABEL_GAP_DP);
  assert.equal(shown.some((label) => label.band === LABEL_BAND_TICK && label.text === "20"), true);
  assert.equal(centerLabel(ZOOM_MONTH, centerMillis(offsetX, viewW, pad, dayPx, start, dayCount)), "November 2026");
});

test("a month name on screen stays on the month line instead of the left fade", () => {
  const onStart: RulerLabel = {
    dayIndex: 2,
    hour: 0,
    text: "Dec",
    shortText: "Dec",
    key: "dec",
    band: LABEL_BAND_MONTH,
    weekStart: false,
    pinnedLeft: false,
  };
  const args = {
    zoom: ZOOM_MONTH,
    pad: 0,
    dayPx: 20,
    density: 1,
    offsetX: 0,
    viewWidth: 400,
    measure: () => 18,
    baseSize: 12,
    minSize: 9,
  };
  const stayed = visibleRulerLabels([onStart], args);
  assert.equal(stayed.length, 1);
  assert.equal(stayed[0].x, labelX(lineX(onStart, 0, 20), 1));

  const pinned = visibleRulerLabels([{ ...onStart, key: "pinned", pinnedLeft: true }], args);
  assert.equal(pinned.length, 1);
  assert.ok(pinned[0].x > stayed[0].x);
});

test("a visible month start survives a pinned previous month", () => {
  const now = new Date(2026, 11, 6, 12).getTime();
  const start = rangeStart(now);
  const dayCount = dayIndexOf(start, rangeEnd(now)) + 1;
  const sep30 = new Date(2026, 8, 30).getTime();
  const oct1 = new Date(2026, 9, 1).getTime();
  const pad = 12;
  const dayPx = 23;
  const viewW = 690;
  const sep30Index = dayIndexOf(start, sep30);
  // Sep 30 sits at the left edge, so "30" and Oct 1 are on screen and the 22% fade falls over early October.
  const offsetX = pad + sep30Index * dayPx - 8;
  const bounds = visibleDayBounds(offsetX, viewW, pad, dayPx, dayCount);
  const labels = rulerLabels(ZOOM_MONTH, bounds.first, bounds.last, start, 0);
  const thirty = labels.find((label) => label.band === LABEL_BAND_TICK && label.dayIndex === sep30Index);
  assert.equal(thirty?.text, "30");

  const oct = labels.find((label) => label.band === LABEL_BAND_MONTH && label.text === "Oct");
  assert.ok(oct);
  assert.equal(oct.pinnedLeft, false);
  assert.equal(oct.dayIndex, dayIndexOf(start, oct1));

  const shown = visibleRulerLabels(labels, {
    zoom: ZOOM_MONTH,
    pad,
    dayPx,
    density: 1,
    offsetX,
    viewWidth: viewW,
    measure: (text) => text.length * 7,
    baseSize: 12.5,
    minSize: 10.5,
  });
  const octShown = shown.find((label) => label.key === oct.key);
  assert.ok(octShown);
  assert.equal(octShown.x, labelX(lineX(oct, pad, dayPx), 1));
  const months = shown.filter((label) => label.band === LABEL_BAND_MONTH).map((label) => label.text);
  assert.ok(months.includes("Oct"));
  assert.notDeepEqual(months, ["Sep"]);
  const sepShown = shown.find((label) => label.band === LABEL_BAND_MONTH && label.text === "Sep");
  if (sepShown) assert.notEqual(sepShown.x, offsetX + viewW * 0.22 + LABEL_GAP_DP);
});

test("day zoom keeps a date band over the hours", () => {
  const at = new Date(2026, 10, 20, 15).getTime();
  assert.equal(dayDateBand(at), "Fri, Nov 20");
  assert.equal(centerLabel(ZOOM_DAY, at), "Fri, Nov 20 · 3 PM");
  assert.equal(centerLabel(ZOOM_DAY, at, { hour24: true }), "Fri, Nov 20 · 15");
  const start = rangeStart(at);
  const dayCount = dayIndexOf(start, rangeEnd(at)) + 1;
  const index = dayIndexOf(start, at);
  const dayPx = 480;
  const viewW = 480;
  const pad = 12;
  const offsetX = pad + index * dayPx;
  assert.equal(dayDateBand(centerMillis(offsetX, viewW, pad, dayPx, start, dayCount)).startsWith("Fri, Nov 20"), true);
});

test("daily stamps at 23px per day and M icon size do not cluster", () => {
  const icon = stripIconPx(ICON_M);
  const gap = clusterMinGapPx(icon);
  assert.ok(gap < 23, `overlap gap ${gap}px would cluster a 23px day`);
  const daily = [0, 23, 46, 69, 92];
  const apart = clusterIndexes(daily, gap);
  assert.equal(apart.length, daily.length);
  assert.ok(apart.every((group) => clusterCount(group) === 1));

  const crowded = clusterIndexes([0, gap - 0.5, gap * 4], gap);
  assert.equal(clusterCount(crowded[0]), 2);
  assert.equal(clusterCount(crowded[1]), 1);
});
