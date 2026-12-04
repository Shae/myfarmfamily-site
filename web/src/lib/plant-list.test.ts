import assert from "node:assert/strict";
import test from "node:test";
import { activePlantingCounts, plantList, plantSlotLabel } from "./plant-list";

test("plant types group under the category and show the active count", () => {
  const items = plantList(
    [
      { id: "tomato", name: "Tomato", category: "vegetable", profile: null },
      { id: "roma", name: "Roma", category: "vegetable", profile: { variety: "Roma", common_name: "Tomato" } },
    ],
    new Map([["tomato", 1]]),
    "",
  );
  assert.deepEqual(
    items.map((item) => (item.kind === "header" ? item.title : item.title)),
    ["Vegetable", "Roma tomato", "Tomato"],
  );
  const roma = items.find((item) => item.kind === "row" && item.id === "roma");
  const tomato = items.find((item) => item.kind === "row" && item.id === "tomato");
  assert.equal(roma && roma.kind === "row" ? roma.secondary : "", "Tomato · Roma");
  assert.equal(tomato && tomato.kind === "row" ? tomato.secondary : "", "Vegetable");
  assert.equal(tomato && tomato.kind === "row" ? tomato.active : 0, 1);
  assert.equal(plantSlotLabel(2, null), "2 of 12 plant types");
});

test("search keeps a matching variety", () => {
  const items = plantList(
    [{ id: "roma", name: "Roma", category: "vegetable", profile: { variety: "Roma", common_name: "Tomato" } }],
    new Map(),
    "roma",
  );
  assert.equal(items.filter((item) => item.kind === "row").length, 1);
});

test("an ended planting does not count as active", () => {
  const counts = activePlantingCounts([
    { plant_type_id: "tomato", status: "active" },
    { plant_type_id: "tomato", status: "ended" },
    { plant_type_id: "tomato", status: "active", ended_on: "2026-01-01" },
  ]);
  assert.equal(counts.get("tomato"), 1);
});
