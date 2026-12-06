import assert from "node:assert/strict";
import test from "node:test";
import { clampTimes, clampWeeks, expandSeries, samePlanting, seriesDates, shiftAll, thisAndLater, typeSlotCount, type SeriesPlanting } from "./planting-series";

function planting(id: string, typeId: string): SeriesPlanting {
  return {
    id,
    typeId,
    startedOn: "2026-04-01",
    harvestStart: "2026-06-01",
    harvestEnd: "2026-06-15",
    targetHarvestOn: "2026-06-01",
    seriesId: "",
    seriesIndex: 0,
    seedLotId: "lot",
  };
}

test("dates every two weeks four times", () => {
  const dates = seriesDates("2026-04-01", 2, 4);
  assert.equal(dates.length, 4);
  assert.equal(dates[0], "2026-04-01");
  assert.equal(dates[1], "2026-04-15");
  assert.equal(dates[2], "2026-04-29");
  assert.equal(dates[3], "2026-05-13");
});

test("expand sets series id and index", () => {
  const first = planting("p1", "t1");
  let n = 0;
  const rows = expandSeries(first, 2, 3, () => `n${++n}`);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].seriesId, "p1");
  assert.equal(rows[0].seriesIndex, 0);
  assert.equal(rows[1].seriesId, "p1");
  assert.equal(rows[1].seriesIndex, 1);
  assert.equal(rows[1].startedOn, "2026-04-15");
  assert.equal(rows[1].harvestStart, "2026-06-15");
  assert.equal(rows[2].seriesIndex, 2);
  assert.equal(rows[2].startedOn, "2026-04-29");
  assert.equal(rows[1].seedLotId, "lot");
});

test("this and later selects from index", () => {
  const a = planting("a", "t1");
  a.seriesId = "s";
  a.seriesIndex = 0;
  const b = planting("b", "t1");
  b.seriesId = "s";
  b.seriesIndex = 1;
  const c = planting("c", "t1");
  c.seriesId = "s";
  c.seriesIndex = 2;
  const other = planting("d", "t1");
  other.seriesId = "x";
  other.seriesIndex = 1;
  const later = thisAndLater([a, b, c, other], "s", 1);
  assert.equal(later.length, 2);
  assert.equal(later[0].id, "b");
  assert.equal(later[1].id, "c");
  shiftAll(later, 7);
  assert.equal(b.startedOn, "2026-04-08");
  assert.equal(c.startedOn, "2026-04-08");
  assert.equal(a.startedOn, "2026-04-01");
});

test("clamps weeks and times", () => {
  assert.equal(clampWeeks(0), 1);
  assert.equal(clampWeeks(99), 8);
  assert.equal(clampTimes(1), 2);
  assert.equal(clampTimes(20), 12);
});

test("same planting groups equal series and index", () => {
  const a = planting("a", "t1");
  a.seriesId = "s";
  a.seriesIndex = 0;
  const b = planting("b", "t1");
  b.seriesId = "s";
  b.seriesIndex = 0;
  const c = planting("c", "t1");
  c.seriesId = "s";
  c.seriesIndex = 1;
  const same = samePlanting([a, b, c], a);
  assert.equal(same.length, 2);
  shiftAll(same, 3);
  assert.equal(a.startedOn, "2026-04-04");
  assert.equal(b.startedOn, "2026-04-04");
  assert.equal(c.startedOn, "2026-04-01");
});

test("four plantings of one type use one slot", () => {
  const rows = [planting("a", "t1"), planting("b", "t1"), planting("c", "t1"), planting("d", "t1")];
  for (const row of rows) row.seriesId = "s";
  assert.equal(typeSlotCount(rows), 1);
  assert.equal(typeSlotCount([...rows, planting("e", "t2")]), 2);
});
