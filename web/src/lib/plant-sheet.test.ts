import assert from "node:assert/strict";
import test from "node:test";
import { enumLabel } from "./plant-labels";
import { PET_SAFETY_LINES, safetyForName, safetyLine, safetyRows } from "./plant-safety";
import { EMPTY_FIELD, scientificName, sheetLines, varietyNote } from "./plant-sheet";

const CARROT_PROFILE = {
  sun: "full",
  soil: "Loose, deep, stone-free",
  water: "med",
  life_cycle: "biennial",
  family: "Apiaceae",
  notes: "Sweet roots",
  support: "none",
  dtm_from: "seed",
  ph_min: 6,
  ph_max: 6.8,
  care_weed: { n: 1, unit: "week" },
};

const CARROT_TYPE = {
  name: "Carrot",
  starter_id: "carrot",
  variety_slug: "",
  species_key: "",
  profile_fields: CARROT_PROFILE,
};

const CARROT_STARTER = {
  id: "carrot",
  common_name: "Carrot",
  scientific_name: "Daucus carota subsp. sativus",
  profile_fields: CARROT_PROFILE,
};

const SAFETY = safetyRows([
  { botanical_key: "daucus carota", match_rank: "species", species: "cat", status: "non_toxic" },
  { botanical_key: "daucus carota", match_rank: "species", species: "dog", status: "non_toxic" },
  { botanical_key: "daucus carota", match_rank: "species", species: "horse", status: "non_toxic" },
  { botanical_key: "daucus carota", match_rank: "species", species: "bird", status: "non_toxic" },
]);

test("carrot profile fields use plant_default labels and starter scientific name", () => {
  const lines = sheetLines(CARROT_TYPE, CARROT_STARTER);
  const value = (section: string, label: string) => lines.find((line) => line.section === section && line.label === label)?.value;
  assert.equal(value("Growing", "Sun"), "Full sun");
  assert.equal(value("Growing", "Water"), "Medium");
  assert.equal(value("Identity", "Life cycle"), "Biennial");
  assert.equal(value("Growing", "Soil"), "Loose, deep, stone-free");
  assert.equal(value("Identity", "Botanical family"), "Apiaceae");
  assert.equal(value("Growing", "Support"), "None");
  assert.equal(value("Timing", "Maturity counted from"), "Sowing");
  assert.equal(value("Growing", "pH from"), "6");
  assert.equal(value("Suggested care", "Weed"), "Every week");
  assert.equal(value("Identity", "Scientific name"), "Daucus carota subsp. sativus");
  assert.equal(value("Identity", "Description"), EMPTY_FIELD);
  assert.equal(value("Pests and diseases", "Pests"), EMPTY_FIELD);
  assert.equal(value("Suggested care", "Water"), EMPTY_FIELD);
  const sun = lines.findIndex((line) => line.label === "Sun");
  const soil = lines.findIndex((line) => line.label === "Soil");
  assert.ok(sun >= 0 && soil > sun);
  assert.equal(scientificName({ ...CARROT_TYPE, profile_fields: {} }, CARROT_STARTER), "Daucus carota subsp. sativus");
  const fromStarter = sheetLines({ ...CARROT_TYPE, profile_fields: {} }, CARROT_STARTER);
  assert.equal(fromStarter.find((line) => line.label === "Sun")?.value, "Full sun");
  assert.match(varietyNote(CARROT_TYPE, CARROT_STARTER), /Using general Carrot info/);
});

test("carrot pet safety matches the binomial and uses the app wording", () => {
  const lines = safetyForName(SAFETY, scientificName(CARROT_TYPE, CARROT_STARTER)).map(safetyLine);
  assert.deepEqual(lines, [
    "Cats · Not known to be toxic",
    "Dogs · Not known to be toxic",
    "Horses · Not known to be toxic",
    "Birds · Not known to be toxic",
  ]);
  assert.match(PET_SAFETY_LINES.join(" "), /Not a substitute for your vet/);
  assert.match(PET_SAFETY_LINES.join(" "), /ASPCA Animal Poison Control/);
});

test("enum labels never stay snake_case", () => {
  assert.equal(enumLabel("Growing"), "Growing");
  assert.equal(enumLabel("raised_bed"), "Raised bed");
  assert.equal(enumLabel("direct_sow"), "Direct sow");
  assert.equal(enumLabel("bought_start"), "Bought start");
  assert.equal(enumLabel("active"), "Active");
  for (const raw of ["Growing", "raised_bed", "direct_sow", "start_indoors", "transplant", "bought_start", "existing", "active", "done", "failed"]) {
    assert.doesNotMatch(enumLabel(raw), /[a-z]+_[a-z]+/);
  }
});
