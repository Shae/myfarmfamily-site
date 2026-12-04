import assert from "node:assert/strict";
import test from "node:test";
import { harvestBoard } from "./harvest-list";

test("harvest cells sum an item and recent rows keep the source", () => {
  const board = harvestBoard([
    { id: "a", name: "Eggs", quantity: 6, unit: "count", source: "Orchard hens", at: "2026-12-04T12:00:00Z" },
    { id: "b", name: "Eggs", quantity: 2, unit: "count", source: "", at: "2026-12-03T12:00:00Z" },
    { id: "c", name: "Milk", quantity: 1.5, unit: "gal", source: "Clover", at: "" },
  ]);
  assert.deepEqual(board.cells, [
    { name: "Eggs", total: "8", unit: "count" },
    { name: "Milk", total: "1.5", unit: "gal" },
  ]);
  assert.equal(board.recent[0]?.qty, "6 count");
  assert.equal(board.recent[0]?.source, "Orchard hens");
});
