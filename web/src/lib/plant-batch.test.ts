import assert from "node:assert/strict";
import test from "node:test";
import { kidFeatureHidden } from "./key-session";
import { plantIconKey } from "./plant-icons";
import { buildNeedList, needDateLine } from "./plant-needs";
import { parsePlantTypePool, plantSlotLine } from "./plant-pool";
import { safetyForName, safetyLine, safetyRows } from "./plant-safety";
import { nameHits } from "./plant-lookup";

test("a plant type pool wins over the visible row count", () => {
  const pool = parsePlantTypePool({ occupied: 4, capacity: 20, base: 12, bonus: 8 });
  assert.equal(plantSlotLine(pool, 1), "4 of 20 plant types");
  assert.equal(plantSlotLine(null, 2), "2 of 12 plant types");
  assert.equal(parsePlantTypePool('[{"used":3,"cap":9}]')?.occupied, 3);
});

test("plant icons follow PlantIcons aliases", () => {
  const registered = (key: string) => key === "garden_tomato" || key === "garden_bell_pepper" || key === "garden_seedling_pot";
  assert.equal(plantIconKey("tomato", registered), "garden_tomato");
  assert.equal(plantIconKey("pepper_sweet", registered), "garden_bell_pepper");
  assert.equal(plantIconKey("nope", registered), "garden_seedling_pot");
  assert.equal(plantIconKey("", registered), "garden_seedling_pot");
});

test("need list counts planned plantings short of tracked stock", () => {
  const groups = buildNeedList(
    [{ id: "p2", plantTypeId: "tomato", label: "Spring sowing", method: "direct_sow", stage: "Planned", status: "active", countStart: 8, startedOn: "2026-05-12", seriesId: "", archived: false, removed: false }],
    [],
    new Map([["tomato", { name: "Tomato", variety: "" }]]),
    "2026-05-01",
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.shortfall, 8);
  assert.equal(needDateLine("2026-05-01", "2026-05-12"), "Plant by May 12 · in 11 days");
});

test("pet safety lines come only from matching rows", () => {
  const rows = safetyRows([{ botanical_key: "solanum lycopersicum", botanical_name: "Solanum lycopersicum", species: "cat", status: "toxic", parts: "Leaves", signs: "Upset", source_name: "Pet Poison Helpline" }]);
  assert.equal(safetyLine(safetyForName(rows, "Solanum lycopersicum")[0]), "Cats · Toxic");
  assert.equal(safetyLine(safetyForName(rows, "Daucus carota")[0]), "Cats · No data");
});

test("name lookup reads the results the edge function returns", () => {
  const hits = nameHits({ results: [{ name: "Solanum lycopersicum", common: "Tomato", rank: "species", starter_id: "tomato" }] });
  assert.equal(hits[0]?.starterId, "tomato");
});

test("a kid key hides plants and add plant type", () => {
  assert.equal(kidFeatureHidden("drawer_plants", false, "kid-key"), true);
  assert.equal(kidFeatureHidden("add_plant_type", false, "kid-key"), true);
  assert.equal(kidFeatureHidden("drawer_plants", true), true);
  assert.equal(kidFeatureHidden("add_plant_type", false, ""), false);
});
