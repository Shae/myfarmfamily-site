import assert from "node:assert/strict";
import test from "node:test";
import {
  animalBucket,
  applyAnimalFilters,
  caringPetIds,
  countdownLabel,
  currentFarmId,
  resolveCurrentFarm,
  filterAnimals,
  normalizeSearch,
  onlyMinePets,
  ownedByLine,
  searchMatches,
  sortPets,
  type AccessGrant,
  type ListPet,
} from "./animals";

function pet(partial: Partial<ListPet> & Pick<ListPet, "id" | "name">): ListPet {
  return {
    status: "active",
    archived: false,
    is_stub: false,
    server_purged_at: null,
    merged_into: null,
    purge_at: 0,
    farm_id: "home",
    payload_purged: false,
    createdAt: 1,
    typeKey: "goat",
    typeLabel: "Goat",
    animalGroup: "mammal",
    placeId: "home",
    areaId: "",
    shared: false,
    group: false,
    nickname: "",
    petCode: "",
    typeText: "goat",
    breed: "",
    colors: "",
    microchip: "",
    license: "",
    ownerUserId: "",
    ownerName: "",
    ownerInFamily: false,
    ...partial,
  };
}

test("buckets follow AnimalDao, and a stub is not Former by itself", () => {
  const stub = pet({ id: "s", name: "Stub", is_stub: true, status: "active", archived: false });
  const archivedStub = pet({ id: "as", name: "Kept", is_stub: true, status: "transferred", archived: true });
  const moved = pet({ id: "m", name: "Moved", status: "transferred", archived: false });
  const removed = pet({ id: "r", name: "Bin", status: "removed", purge_at: 9, farm_id: "home" });
  const otherFarm = pet({ id: "o", name: "Other", status: "removed", purge_at: 9, farm_id: "barn" });
  const noPurge = pet({ id: "n", name: "Stay", status: "removed", purge_at: 0, farm_id: "home" });
  assert.equal(animalBucket(stub, "home"), "active");
  assert.equal(animalBucket(archivedStub, "home"), "former");
  assert.equal(animalBucket(moved, "home"), null);
  assert.equal(animalBucket(removed, "home"), "trash");
  assert.equal(animalBucket(otherFarm, "home"), null);
  assert.equal(animalBucket(noPurge, "home"), null);
  assert.deepEqual(filterAnimals([removed, otherFarm, noPurge], "trash", "home").map((row) => row.id), ["r"]);
});

test("search requires every normalized word and skips chip and license on a shared pet", () => {
  const ada = pet({
    id: "a",
    name: "Ada",
    nickname: "Spot",
    petCode: "A-1",
    breed: "Nigerian dwarf",
    colors: "black belt",
    microchip: "CHIP9",
    license: "LIC2",
    group: true,
  });
  assert.equal(normalizeSearch("Nigérian-dwarf"), "nigerian dwarf");
  assert.equal(searchMatches(ada, "ada dwarf"), true);
  assert.equal(searchMatches(ada, "ada herd"), true);
  assert.equal(searchMatches(ada, "chip9"), true);
  assert.equal(searchMatches(ada, "ada missing"), false);
  assert.equal(searchMatches({ ...ada, shared: true }, "chip9"), false);
  assert.equal(searchMatches({ ...ada, shared: true }, "lic2"), false);
});

test("sort keys match AnimalListFilter, including newest then name", () => {
  const rows = [
    pet({ id: "z", name: "Zed", createdAt: 1, farm_id: "b" }),
    pet({ id: "a", name: "Ann", createdAt: 9, farm_id: "h" }),
    pet({ id: "b", name: "Bo", createdAt: 9, farm_id: "b" }),
  ];
  assert.deepEqual(sortPets(rows, "newest", { b: "Barn", h: "House" }).map((row) => row.name), ["Ann", "Bo", "Zed"]);
  assert.deepEqual(sortPets(rows, "location", { b: "Barn", h: "House" }).map((row) => row.name), ["Bo", "Zed", "Ann"]);
  assert.deepEqual(sortPets(rows, "name_desc", {}).map((row) => row.name), ["Zed", "Bo", "Ann"]);
});

test("active list drops pets covered by an incoming grant, and search still applies", () => {
  const ada = pet({ id: "a", name: "Ada" });
  const bo = pet({ id: "b", name: "Bo", breed: "collie" });
  const shown = applyAnimalFilters([ada, bo], {
    assignedMine: false,
    minePetIds: new Set(),
    types: new Set(),
    farms: new Set(),
    places: new Set(),
    areas: new Set(),
    tags: new Set(),
    tagsByPet: new Map(),
    ownership: "all",
    sort: "name",
    farmNames: {},
    query: "collie",
    caringPetIds: new Set(["a"]),
  }, "active");
  assert.deepEqual(shown.map((row) => row.id), ["b"]);
});

test("grant countdown and owned-by follow the phone strings", () => {
  const now = Date.parse("2026-06-01T00:00:00Z");
  const grant: AccessGrant = {
    id: "g",
    ownerUserId: "owner",
    granteeUserId: "me",
    status: "active",
    petIds: ["a"],
    startsAt: now,
    expiresAt: now + 2 * 86_400_000 + 3 * 3_600_000,
  };
  assert.equal(countdownLabel(grant, now), "2d 3h left");
  assert.equal(countdownLabel({ ...grant, expiresAt: 0 }, now), "Standing");
  assert.equal(countdownLabel({ ...grant, status: "pending", startsAt: 0 }, now), "Starts when they accept");
  assert.deepEqual([...caringPetIds([grant], "me", now)], ["a"]);
  assert.equal(caringPetIds([grant], "owner", now).size, 0);
  const line = ownedByLine({ ownerUserId: "out", ownerName: "Sam", ownerInFamily: false }, "me", true);
  assert.equal(line, "Owned by Sam");
  assert.equal(ownedByLine({ ownerUserId: "me", ownerName: "Me", ownerInFamily: false }, "me", true), null);
  assert.equal(ownedByLine({ ownerUserId: "out", ownerName: "Sam", ownerInFamily: true }, "me", true), null);
  assert.equal(ownedByLine({ ownerUserId: "out", ownerName: "Sam", ownerInFamily: false }, "me", false), null);
});

test("onlyMinePets drops a pet that also has a plan assigned to someone else", () => {
  const plans = [
    { petId: "ada", assigneeUserId: "me", assigneeKidKeyId: null },
    { petId: "ada", assigneeUserId: "sam", assigneeKidKeyId: null },
    { petId: "bo", assigneeUserId: "me", assigneeKidKeyId: null },
    { petId: "bo", assigneeUserId: null, assigneeKidKeyId: null },
    { petId: "cy", assigneeUserId: "sam", assigneeKidKeyId: null },
    { petId: "dee", assigneeUserId: null, assigneeKidKeyId: null },
  ];
  assert.deepEqual([...onlyMinePets(plans, "me")].sort(), ["bo"]);
  assert.equal(onlyMinePets([{ petId: "ada", assigneeUserId: "me", assigneeKidKeyId: "kid" }], "me", "kid").size, 1);
  assert.equal(onlyMinePets([{ petId: "ada", assigneeUserId: "me", assigneeKidKeyId: null }], "head", "kid").size, 0);
});

test("pending removal uses FarmDao order: URL, a stored id that exists, then first by name", () => {
  const places = [
    { id: "home", name: "Home" },
    { id: "barn", name: "Barn" },
  ];
  assert.equal(currentFarmId(places, null, null), "barn");
  assert.equal(currentFarmId(places, null, "missing"), "barn");
  assert.equal(currentFarmId(places, null, "home"), "home");
  assert.equal(currentFarmId(places, "home", "barn"), "home");
  assert.equal(currentFarmId([], null, "home"), null);
  const untouched = resolveCurrentFarm(places, null, null);
  const invalid = resolveCurrentFarm(places, null, "missing");
  assert.equal(untouched.write, null);
  assert.equal(invalid.write, null);
  assert.equal(invalid.id, "barn");
  const store = new Map<string, string>();
  for (const result of [untouched, invalid]) {
    if (result.write) store.set("mff.currentFarmId", result.write);
  }
  assert.equal(store.has("mff.currentFarmId"), false);
  const picked = resolveCurrentFarm(places, null, null, "home");
  assert.equal(picked.write, "home");
  const removed = pet({ id: "r", name: "Bin", status: "removed", purge_at: 9, farm_id: "home" });
  const other = pet({ id: "o", name: "Other", status: "removed", purge_at: 9, farm_id: "barn" });
  assert.deepEqual(filterAnimals([removed, other], "trash", currentFarmId(places, null, null)).map((row) => row.id), ["o"]);
});
