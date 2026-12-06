import assert from "node:assert/strict";
import test from "node:test";
import { calendarAreas, frostUsable, parseFrost, plantingSpan, typeBands, withFrost } from "./garden-calendar";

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

test("saving frost keeps the other Place fields", () => {
  const next = withFrost({ phones: { v: "555" }, garden_usda_zone: { v: "5a" } }, { zone: "6b", lastSpring: "04-15", firstFall: "10-15" }, 9);
  assert.deepEqual(next.phones, { v: "555" });
  assert.deepEqual(next.garden_last_spring_frost, { v: "04-15", t: 9 });
  assert.equal((next.garden_frost_source as { v: string }).v, "you");
});
