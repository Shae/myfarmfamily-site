import assert from "node:assert/strict";
import test from "node:test";
import { animalCards, animalListLine } from "./animal-card";
import type { CarePlanRow, PetRow } from "./types";

const pet = {
  id: "pet",
  name: "Clover",
  kind: "sheep",
  type: "sheep",
  common_name: "Sheep",
  scientific_name: "",
  breed: "Katahdin",
  sex: "female",
  birthday: null,
  weight: null,
  head_count: 1,
  status: "active",
  archived: false,
  deceased: false,
  photo_thumb_path: "owner/pet/thumb.jpg",
  photo_display_path: null,
  location_id: "place",
  area_id: null,
  is_stub: false,
  is_epet: false,
  server_purged_at: null,
  merged_into: null,
  animal_group: "",
  profile_fields: {},
  care_facts: null,
  pet_code: null,
  owner_name: null,
} satisfies PetRow;

const feed = {
  id: "plan",
  pet_id: "pet",
  kind: "feed",
  title: "Hay",
  dosage: null,
  hour: 7,
  minute: 30,
  repeat: "daily",
  repeat_interval: 1,
  weekdays: 0,
  until_at: null,
  calendar_on: true,
  created_at: "2026-01-01T00:00:00.000Z",
  window_start: null,
  window_end: null,
  icon: "",
  color: "",
  times_per_period: 1,
  timed: true,
  if_missed: "still",
  after_unit: null,
  first_due: "2026-01-01",
  area_id: null,
  planting_id: null,
  assignee_id: "sam",
} satisfies CarePlanRow;

test("an animal card keeps photo, breed, today's dial, next care, and who cares", () => {
  const [card] = animalCards({
    pets: [pet],
    plans: [feed],
    logs: [],
    places: [{ id: "place", name: "North pasture" }],
    carers: [{ id: "sam", name: "Sam" }],
    now: new Date("2026-12-04T15:00:00.000Z"),
    timeZone: "UTC",
  });
  assert.equal(card.species, "Katahdin · Sheep");
  assert.equal(card.place, "North pasture");
  assert.equal(card.photoPath, "owner/pet/thumb.jpg");
  assert.equal(card.dialTotal, 0);
  assert.equal(card.dialDone, 0);
  assert.equal(card.nextCare, "Hay · 7:30 AM");
  assert.deepEqual(card.marks, ["feed"]);
  assert.equal(animalListLine(card), "North pasture");
  assert.deepEqual(card.carers, [{ id: "sam", name: "Sam" }]);
});
