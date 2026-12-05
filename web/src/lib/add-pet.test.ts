import assert from "node:assert/strict";
import test from "node:test";
import {
  addPetError,
  addPetRow,
  canAddPet,
  countsTowardSlot,
  defaultPlaceId,
  familyMainPlaceId,
  parentChoices,
  slotsFullMessage,
  stallPoolLimits,
  unknownRemainder,
  usesHatchDate,
  type AddPetInput,
} from "./add-pet";

const base: AddPetInput = {
  name: "Clover",
  nickname: "",
  group: false,
  typeLabel: "Goat",
  typeId: "goat",
  animalGroup: "mammal",
  breedLabel: "Nubian",
  breedId: "nubian",
  sex: "female",
  birthday: "2024-03-02",
  locationId: "place-home",
  headCount: 1,
  female: 0,
  male: 0,
  originNotes: "",
  damPetId: "",
  damName: "",
  sirePetId: "",
  sireName: "",
};

test("slot pets skip archived, transferred, removed, and shared rows", () => {
  assert.equal(countsTowardSlot({ archived: false, status: "active" }), true);
  assert.equal(countsTowardSlot({ archived: true, status: "active" }), false);
  assert.equal(countsTowardSlot({ status: "transferred" }), false);
  assert.equal(countsTowardSlot({ status: "removed" }), false);
  assert.equal(countsTowardSlot({ shared: true, status: "active" }), false);
  assert.equal(countsTowardSlot({ purged: true, status: "active" }), false);
});

test("a full plan blocks the insert and uses the app slot copy", () => {
  const room = { used: 2, maxPets: 3, unlimited: false, poolTotal: 0, poolOthers: 0 };
  const full = { used: 3, maxPets: 3, unlimited: false, poolTotal: 0, poolOthers: 0 };
  assert.equal(canAddPet(room), true);
  assert.equal(canAddPet(full), false);
  assert.equal(canAddPet({ ...full, unlimited: true }), true);
  assert.equal(slotsFullMessage(full), "You're using 3 of 3 pet slots");
  const family = { used: 2, maxPets: 2, unlimited: false, poolTotal: 10, poolOthers: 8 };
  assert.equal(canAddPet(family), false);
  assert.equal(slotsFullMessage(family), "Your family is using 10 of 10 stalls");
});

test("the insert payload carries kind and breed and the row does not", () => {
  assert.equal(addPetError({ ...base, name: " " }), "Name is required.");
  assert.equal(addPetError({ ...base, typeLabel: "", animalGroup: "unknown" }), "Pick or type a pet type.");
  assert.equal(addPetError({ ...base, group: true, headCount: 0 }), "A group needs a starting count.");
  const row = addPetRow({ ...base, group: true, headCount: 8, female: 5, male: 2, originNotes: "Hatch" });
  assert.equal("kind" in row, false);
  assert.equal("breed" in row, false);
  assert.equal(row.payload.kind, "group");
  assert.equal(row.payload.breed, "Nubian");
  assert.equal(row.payload.breed_id, "nubian");
  assert.equal(row.payload.head_count, 8);
  assert.equal(row.payload.count_unknown, unknownRemainder(8, 5, 2));
  assert.equal(row.animal_type_id, "goat");
  assert.equal(row.location_id, "place-home");
  const born = addPetRow(base);
  assert.equal(born.payload.birthday_millis, Date.UTC(2024, 2, 2, 12, 0, 0));
  assert.equal(born.payload.kind, "individual");
});

test("the default place is the family main place when it is in the list, otherwise Home", () => {
  const places = [
    { id: "barn", name: "Barn" },
    { id: "home", name: "Home" },
  ];
  const present = familyMainPlaceId({ in_family: true, location_id: "barn" });
  assert.equal(defaultPlaceId(places, present), "barn");
  const missing = familyMainPlaceId({ in_family: false });
  assert.equal(defaultPlaceId(places, missing), "home");
  assert.equal(defaultPlaceId(places, familyMainPlaceId(null)), "home");
  // applyLocationDefault leaves the field empty when the main Place is not in the list.
  const absent = familyMainPlaceId({ in_family: true, location_id: "missing" });
  assert.equal(defaultPlaceId(places, absent), "");
});

test("mom and dad pickers keep the same kind and a matching sex", () => {
  const mine = [
    { id: "doe", name: "Doe", sex: "female", animalGroup: "mammal", typeId: "goat", typeKey: "goat" },
    { id: "buck", name: "Buck", sex: "male", animalGroup: "mammal", typeId: "goat", typeKey: "goat" },
    { id: "hen", name: "Hen", sex: "female", animalGroup: "bird", typeId: "chicken", typeKey: "chicken" },
    { id: "old", name: "Old", sex: "female", animalGroup: "mammal", typeId: "goat", typeKey: "goat", archived: true },
    { id: "gone", name: "Gone", sex: "male", animalGroup: "mammal", typeId: "goat", typeKey: "goat", status: "removed" },
  ];
  const subject = { animalGroup: "mammal", typeId: "goat", typeKey: "goat" };
  assert.deepEqual(parentChoices(mine, "dam", subject).map((pet) => pet.id), ["doe"]);
  assert.deepEqual(parentChoices(mine, "sire", subject).map((pet) => pet.id), ["buck"]);
  assert.equal(usesHatchDate("bird"), true);
  assert.equal(usesHatchDate("mammal"), false);
  assert.deepEqual(stallPoolLimits({ pooled: true, capacity: 15, others: 4 }), { poolTotal: 15, poolOthers: 4 });
  assert.deepEqual(stallPoolLimits({ pooled: false, capacity: 3, others: 0 }), { poolTotal: 0, poolOthers: 0 });
});
