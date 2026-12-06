import assert from "node:assert/strict";
import test from "node:test";
import { areaHasBedShape, gardenBedRows, insideOutline, outlineJson, parseBedOutline, pickDefaultBedArea, rectOutline } from "./bed-designer";

test("a rectangle bed is 96 by 48 inches unless the outline says otherwise", () => {
  const outline = parseBedOutline({ v: 1, kind: "rect", w: 120, h: 36, points: [] });
  assert.equal(outline?.w, 120);
  assert.equal(outline?.h, 36);
  assert.equal(outline?.points.length, 4);
  assert.equal(insideOutline(outline!, 10, 10), true);
  assert.equal(insideOutline(outline!, 200, 10), false);
});

test("a new rectangle serializes as BedShape v1", () => {
  const json = outlineJson(rectOutline(96, 48));
  assert.equal(json.v, 1);
  assert.equal(json.kind, "rect");
  assert.equal(json.w, 96);
  assert.deepEqual((json.points as number[][])[2], [96, 48]);
});

test("the designer opens the first garden area that already has a saved shape", () => {
  const barn = { id: "barn", name: "Barn", type_id: "area_barn", sort: 0 };
  const emptyBed = { id: "empty", name: "Empty bed", type_id: "area_garden_bed", sort: 1, bed_shape: null };
  const salad = {
    id: "salad",
    name: "Salad bed",
    type_id: "area_garden_bed",
    sort: 2,
    bed_shape: { v: 1, kind: "rect", w: 96, h: 48, points: [[0, 0], [96, 0], [96, 48], [0, 48]] },
  };
  assert.equal(areaHasBedShape(salad), true);
  assert.equal(areaHasBedShape(emptyBed), false);
  assert.deepEqual(
    gardenBedRows([barn, salad, emptyBed]).map((row) => row.id),
    ["empty", "salad"],
  );
  assert.equal(pickDefaultBedArea([barn, emptyBed, salad]), "salad");
  assert.equal(pickDefaultBedArea([barn, emptyBed]), "empty");
  assert.equal(pickDefaultBedArea([barn]), "barn");
});
