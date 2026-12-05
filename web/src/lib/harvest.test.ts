import assert from "node:assert/strict";
import test from "node:test";
import { myFarm } from "./key-session";
import { harvestPeriodStart, harvestPeriodTotal, harvestUnlocked, harvestWriteAllowed, withDescendants } from "./harvest";

test("harvest unlocks from the pack or a plan that includes unlocks", () => {
  assert.equal(harvestUnlocked({ productIds: [], unlockAll: false }), false);
  assert.equal(harvestUnlocked({ productIds: ["feature_harvest"], unlockAll: false }), true);
  assert.equal(harvestUnlocked({ productIds: [], unlockAll: true }), true);
});

test("view-only and kid keys cannot write harvest", () => {
  const sitter = { ...myFarm("u", "Alex", "", "u"), contractId: "k1", kind: "sitter" };
  assert.equal(harvestWriteAllowed({ preview: true, kidRestricted: false, key: null }), false);
  assert.equal(harvestWriteAllowed({ preview: false, kidRestricted: true, key: null }), false);
  assert.equal(harvestWriteAllowed({ preview: false, kidRestricted: false, key: sitter }), false);
  assert.equal(harvestWriteAllowed({ preview: false, kidRestricted: false, key: myFarm("u", "Me", "", "u") }), true);
});

test("period start and area descendants match the app board", () => {
  const now = new Date("2026-12-04T18:00:00Z");
  const today = harvestPeriodStart(now, "today", "UTC");
  assert.equal(today.toISOString().slice(0, 10), "2026-12-04");
  const month = harvestPeriodStart(now, "month", "UTC");
  assert.equal(month.toISOString().slice(0, 10), "2026-12-01");
  const areas = [
    { id: "barn", parent_id: null },
    { id: "stall", parent_id: "barn" },
    { id: "pen", parent_id: "stall" },
    { id: "yard", parent_id: null },
  ];
  assert.deepEqual(withDescendants(areas, "barn").sort(), ["barn", "pen", "stall"]);
  const total = harvestPeriodTotal(
    [
      { itemId: "eggs", quantity: 6, at: "2026-12-04T12:00:00Z", areaId: "stall" },
      { itemId: "eggs", quantity: 2, at: "2026-11-20T12:00:00Z", areaId: "stall" },
      { itemId: "eggs", quantity: 1, at: "2026-12-04T12:00:00Z", areaId: "yard" },
    ],
    "eggs",
    today,
    ["barn", "stall", "pen"],
  );
  assert.equal(total, 6);
});
