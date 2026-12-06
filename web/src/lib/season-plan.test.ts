import assert from "node:assert/strict";
import test from "node:test";
import { emptyFrost, parseFrost, frostFromLookup, mergeLookup, writeFrost, SOURCE_LOOKUP, SOURCE_YOU } from "./garden-calendar";
import {
  bloomBand,
  calendarGroups,
  countLabel,
  FILTER_AREA,
  FILTER_PLACE,
  frostBands,
  frostBandsSpan,
  GROWING,
  HARVEST,
  INDOOR,
  plantingBands,
  planFilters,
  planGroups,
  shiftByDays,
  shiftIso,
  SOW,
  TRANSPLANT,
  visible,
  visibleRows,
  type PlanPlanting,
  type PlanType,
} from "./season-plan";

function planting(id: string, areaId: string, method: string, started: string): PlanPlanting {
  return {
    id,
    areaId,
    typeId: "t1",
    method,
    startedOn: started,
    status: "active",
    stage: "Growing",
    label: "Lettuce",
    harvestStart: "",
    harvestEnd: "",
    targetHarvestOn: "",
    seriesId: "",
    seriesIndex: 0,
    archived: false,
    removed: false,
  };
}

test("indoor transplant growing harvest bands", () => {
  const row = planting("p1", "a1", "start_indoors", "2026-03-01");
  row.harvestStart = "2026-07-01";
  row.harvestEnd = "2026-07-20";
  const fields = { weeks_indoor_before: { v: 6, t: 1 } };
  const bands = plantingBands(row, null, fields);
  assert.equal(bands[0].kind, INDOOR);
  assert.equal(bands[0].start, "2026-03-01");
  assert.equal(bands[0].end, "2026-04-11");
  assert.equal(bands[1].kind, TRANSPLANT);
  assert.equal(bands[2].kind, GROWING);
  assert.equal(bands[3].kind, HARVEST);
  assert.equal(bands[3].start, "2026-07-01");
  assert.equal(bands[3].end, "2026-07-20");
});

test("direct sow bands", () => {
  const row = planting("p1", "a1", "direct_sow", "2026-05-01");
  row.harvestStart = "2026-07-10";
  row.harvestEnd = "2026-07-24";
  const bands = plantingBands(row, null, {});
  assert.equal(bands[0].kind, SOW);
  assert.equal(bands[0].start, "2026-05-01");
  assert.equal(bands[1].kind, GROWING);
  assert.equal(bands[2].kind, HARVEST);
});

test("frost bands from location dates", () => {
  const frost = emptyFrost();
  frost.lastSpring = "04-15";
  frost.firstFall = "10-20";
  frost.source = SOURCE_YOU;
  const bands = frostBands(frost, 2026);
  assert.equal(bands.length, 2);
  assert.equal(bands[0].start, "2026-01-01");
  assert.equal(bands[0].end, "2026-04-15");
  assert.equal(bands[1].start, "2026-10-20");
  assert.equal(bands[1].end, "2026-12-31");
  const spanBands = frostBandsSpan(frost, 2026, 2);
  assert.equal(spanBands.length, 4);
  assert.equal(spanBands[0].start, "2026-01-01");
  assert.equal(spanBands[1].end, "2026-12-31");
  assert.equal(spanBands[2].start, "2027-01-01");
  assert.equal(spanBands[2].end, "2027-04-15");
  assert.equal(spanBands[3].start, "2027-10-20");
  assert.equal(spanBands[3].end, "2027-12-31");
});

test("shift moves started harvest and target", () => {
  const row = planting("p1", "a1", "direct_sow", "2026-05-01");
  row.harvestStart = "2026-07-10";
  row.harvestEnd = "2026-07-24";
  row.targetHarvestOn = "2026-07-12";
  shiftByDays(row, 7);
  assert.equal(row.startedOn, "2026-05-08");
  assert.equal(row.harvestStart, "2026-07-17");
  assert.equal(row.harvestEnd, "2026-07-31");
  assert.equal(row.targetHarvestOn, "2026-07-19");
  assert.equal(shiftIso("2026-05-01", 7), "2026-05-08");
});

test("groups and filters by place and bed", () => {
  const loc = { id: "L1", name: "Home" };
  const bed = { id: "a1", name: "Bed 1", locationId: "L1" };
  const a = planting("p1", "a1", "direct_sow", "2026-05-01");
  a.stage = "Planned";
  const archived = planting("p2", "a1", "direct_sow", "2026-05-01");
  archived.archived = true;
  const groups = planGroups([a, archived], [], [bed], [loc], "");
  assert.equal(groups.length, 1);
  assert.equal(groups[0].title, "Home · Bed 1");
  assert.equal(groups[0].rows.length, 1);
  const none = planGroups([a], [], [bed], [loc], FILTER_PLACE + "other");
  assert.equal(none.length, 0);
  const filters = planFilters([a], [bed], [loc], "All");
  assert.equal(filters[0].label, "All");
  assert.equal(filters[1].id, FILTER_PLACE + "L1");
  assert.equal(filters[2].id, FILTER_AREA + "a1");
});

test("ornamental adds bloom band", () => {
  const row = planting("p1", "a1", "direct_sow", "2026-05-01");
  const type: PlanType = {
    id: "t1",
    name: "Peony",
    category: "flower",
    templateId: "plant_ornamental",
    fields: { bloom_start_month: { v: 7, t: 1 }, bloom_end_month: { v: 8, t: 1 } },
  };
  const bands = plantingBands(row, type, type.fields);
  const bloom = bands.find((item) => item.kind === "bloom");
  assert.ok(bloom);
  assert.equal(bloom?.start, "2026-07-01");
  assert.equal(bloomBand(type.fields, 2026)?.end, "2026-08-31");
});

test("planned counts and done does not", () => {
  const planned = planting("p1", "a1", "direct_sow", "2026-05-01");
  planned.stage = "Planned";
  planned.status = "active";
  const done = planting("p2", "a1", "direct_sow", "2026-05-01");
  done.stage = "Done";
  done.status = "done";
  assert.equal(visible(planned), true);
  assert.equal(visible(done), false);
});

test("calendar groups by plant type", () => {
  const tomato = { id: "t1", name: "Tomato", category: "vegetable", icon: "tomato", fields: {} };
  const lettuce = { id: "t2", name: "Lettuce", category: "vegetable", icon: "", fields: {} };
  const a = planting("p1", "", "direct_sow", "2026-04-01");
  a.typeId = "t1";
  a.stage = "Planned";
  const b = planting("p2", "", "direct_sow", "2026-04-15");
  b.typeId = "t1";
  b.stage = "Planned";
  const c = planting("p3", "", "direct_sow", "2026-05-01");
  c.typeId = "t2";
  c.stage = "Planned";
  const groups = calendarGroups([a, b, c], [tomato, lettuce], [], [], "");
  assert.equal(groups.length, 2);
  assert.equal(groups[0].plantName, "Tomato");
  assert.equal(groups[0].plantings.length, 2);
  assert.equal(countLabel(groups[0].plantings.length), "2 plantings");
  assert.equal(groups[1].plantName, "Lettuce");
  assert.equal(countLabel(1), "1 planting");
  const collapsed = new Set(["t1"]);
  assert.equal(visibleRows(groups[0], collapsed).length, 0);
});

test("frost lookup merge and write", () => {
  const looked = frostFromLookup({
    found: true,
    usda_zone: "7a",
    last_spring_md: "04-04",
    first_fall_md: "10-28",
    station_name: "BOSTON",
    station_distance_km: 3.2,
    frost_free: false,
  });
  assert.equal(looked.zone, "7a");
  assert.equal(looked.lastSpring, "04-04");
  assert.equal(looked.station, "BOSTON");
  assert.equal(looked.distanceKm, "3.2");
  const you = emptyFrost();
  you.zone = "7a";
  you.lastSpring = "04-01";
  you.firstFall = "10-01";
  you.source = SOURCE_YOU;
  const kept = mergeLookup(you, looked);
  assert.equal(kept.zone, "7a");
  assert.equal(kept.lastSpring, "04-01");
  assert.equal(kept.source, SOURCE_YOU);
  const none = mergeLookup(emptyFrost(), looked);
  assert.equal(none.source, SOURCE_LOOKUP);
  const written = writeFrost({ phones: { v: "555" } }, { ...looked, lookupAttempted: true }, 50);
  assert.deepEqual(written.phones, { v: "555" });
  const back = parseFrost(written);
  assert.equal(back.zone, "7a");
  assert.equal(back.station, "BOSTON");
  assert.equal(back.lookupAttempted, true);
});
