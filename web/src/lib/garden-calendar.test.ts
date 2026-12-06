import assert from "node:assert/strict";
import test from "node:test";
import { chartMonthLabel, chartMonthLabels, dayCount, LABEL_MARGIN_PX, months, ofYears, visibleDays } from "./calendar-span";
import { calendarAreas, frostPresent, frostUsable, gardenFields, gardenPlace, parseFrost, plantingSpan, typeBands, withFrost, type Frost } from "./garden-calendar";

const frost = { zone: "6b", lastSpring: "04-15", firstFall: "10-15", source: "you", frostFree: false, station: "", distanceKm: "", lookupAttempted: false };

test("frost dates come off a Place and stay usable when the owner typed them", () => {
  const parsed = parseFrost({
    garden_last_spring_frost: { v: "4/15", t: 1 },
    garden_first_fall_frost: { v: "10-15", t: 1 },
    garden_frost_source: { v: "you", t: 1 },
    garden_usda_zone: { v: "6b", t: 1 },
  });
  assert.equal(parsed.lastSpring, "04-15");
  assert.equal(parsed.firstFall, "10-15");
  assert.equal(frostUsable(parsed), true);
  assert.equal(frostUsable({ ...parsed, frostFree: true, source: "lookup" }), false);
});

test("a tomato sheet starts indoors before the last spring frost", () => {
  const bands = typeBands(
    { weeks_indoor_before: { v: 6 }, transplant_offset_weeks: { v: 2 }, days_to_maturity_min: { v: 60 }, days_to_maturity_max: { v: 80 }, life_cycle: { v: "annual" } },
    frost,
    2026,
  );
  const indoor = bands.find((band) => band.kind === "start_indoors");
  const transplant = bands.find((band) => band.kind === "transplant");
  assert.equal(indoor?.start, "2026-02-25");
  assert.equal(indoor?.end, "2026-03-11");
  assert.equal(transplant?.start, "2026-04-29");
  assert.ok(bands.some((band) => band.kind === "harvest"));
});

test("a planting uses its saved harvest window", () => {
  const span = plantingSpan({
    startedOn: "2026-05-01",
    method: "direct_sow",
    harvestStart: "2026-07-01",
    harvestEnd: "2026-08-01",
    fields: {},
  });
  assert.deepEqual(span, { start: "2026-07-01", end: "2026-08-01" });
});

test("the area filter lists only areas that have a planting", () => {
  const areas = calendarAreas(
    [
      { id: "bed", name: "Kitchen bed", locationId: "home" },
      { id: "empty", name: "Empty bed", locationId: "home" },
      { id: "other", name: "Other place", locationId: "away" },
    ],
    [{ areaId: "bed" }],
    "home",
  );
  assert.deepEqual(areas.map((area) => area.id), ["bed"]);
});

const empty: Frost = { zone: "", lastSpring: "", firstFall: "", source: "", frostFree: false, station: "", distanceKm: "", lookupAttempted: false };

test("garden frost parse matches every profile shape the app accepts", () => {
  const stored = {
    garden_last_spring_frost: { v: "4/15", t: 1 },
    garden_first_fall_frost: { v: "10-15", t: 1 },
    garden_usda_zone: { v: "6b", t: 1 },
    garden_frost_source: { v: "you", t: 1 },
    _keys: ["garden_usda_zone"],
  };
  for (const profile of [stored, JSON.stringify(stored)]) {
    const parsed = parseFrost(profile);
    assert.equal(parsed.lastSpring, "04-15");
    assert.equal(parsed.zone, "6b");
    assert.equal(frostUsable(parsed), true);
    assert.equal("_keys" in gardenFields(profile), false);
  }
  for (const profile of [[], "[]", ["phones"], null, undefined, "", "not json", 0]) {
    const parsed = parseFrost(profile);
    assert.deepEqual(parsed, empty);
    assert.equal(frostUsable(parsed), false);
    assert.equal(frostPresent(parsed), false);
  }
  const free = parseFrost({ garden_frost_free: { v: "true" }, garden_frost_station: { v: "Albany" }, garden_frost_source: { v: "lookup" } });
  assert.equal(frostUsable(free), false);
  assert.equal(frostPresent(free), true);
});

test("the garden place is the first with usable or present frost, else home", () => {
  const blank = { ...empty };
  const present = { ...empty, frostFree: true, station: "Albany", source: "lookup" };
  const places = [
    { id: "rivers", kind: "home", frost: blank },
    { id: "willow", kind: "farm", frost: present },
  ];
  assert.equal(gardenPlace(places)?.id, "willow");
  assert.equal(gardenPlace([{ id: "rivers", kind: "home", frost: blank }, { id: "willow", kind: "farm", frost: blank }])?.id, "rivers");
  assert.equal(gardenPlace([{ id: "first", kind: "farm", frost: blank }])?.id, "first");
});

test("chart month labels stay on the short name", () => {
  const labels = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => chartMonthLabel(month));
  assert.deepEqual(labels, ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  assert.equal(labels.some((label) => label.length > 3), false);
  assert.equal(visibleDays("season", 365), 122);
  assert.equal(visibleDays("month", 366), 31);
  assert.equal(visibleDays("year", 366), 366);
});

function labelBoxes(trackPx: number, wide: boolean) {
  const span = ofYears(2026, 1);
  const drawn = chartMonthLabels(months(span), trackPx, dayCount(span), "year", wide);
  return drawn.map((label) => {
    const left = (label.leftPct / 100) * trackPx;
    const width = (label.widthPct / 100) * trackPx;
    return { text: label.text, left, right: left + width };
  });
}

function assertSeparated(boxes: { left: number; right: number }[]) {
  for (let i = 1; i < boxes.length; i++) {
    assert.ok(boxes[i].left >= boxes[i - 1].right + LABEL_MARGIN_PX - 0.01);
  }
}

test("year month labels thin out when the chart is narrow and all twelve show when it is wide", () => {
  const narrow = labelBoxes(260, true);
  assert.equal(narrow.length, 12);
  assert.deepEqual(narrow.map((label) => label.text), ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]);
  assertSeparated(narrow);

  const lane = labelBoxes(275, true);
  assert.equal(lane.length, 12);
  assert.equal(lane.some((label) => label.text.length === 1), true);
  assertSeparated(lane);

  const cramped = labelBoxes(72, true);
  assert.ok(cramped.length < 12);
  assert.ok(cramped.length > 0);
  assert.equal(cramped.every((label) => label.text.length === 1), true);
  assertSeparated(cramped);

  const wide = labelBoxes(1100, true);
  assert.equal(wide.length, 12);
  assert.deepEqual(wide.map((label) => label.text), ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  assertSeparated(wide);
});

test("saving frost keeps the other Place fields", () => {
  const next = withFrost({ phones: { v: "555" }, garden_usda_zone: { v: "5a" } }, { zone: "6b", lastSpring: "04-15", firstFall: "10-15" }, 9);
  assert.deepEqual(next.phones, { v: "555" });
  assert.deepEqual(next.garden_last_spring_frost, { v: "04-15", t: 9 });
  assert.equal((next.garden_frost_source as { v: string }).v, "you");
});
