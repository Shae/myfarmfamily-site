import assert from "node:assert/strict";
import test from "node:test";
import type { PetRow } from "./types";
import {
  applySelection,
  endedCopy,
  keyKind,
  keyModeBlocks,
  myFarm,
  parseKeysMine,
  petAllowed,
  placeAllowed,
  scopeDashInput,
  selectorVisible,
  shortLabel,
  type KeyMine,
  type KeyOption,
} from "./key-session";
import { eventLinkInScope, parseEventLinks, type TodayBoard } from "./dashboard-today";

const ME = "00000000-0000-4000-8000-000000000001";
const ALEX = "00000000-0000-4000-8000-0000000000aa";
const STAR = "44444444-4444-4444-8444-444444444444";
const CLOVER = "11111111-1111-4111-8111-111111111111";
const CONTRACT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function pet(id: string, owner: string, location = ""): PetRow {
  return {
    id,
    name: id,
    kind: "goat",
    type: "goat",
    common_name: null,
    scientific_name: null,
    breed: null,
    sex: null,
    birthday: null,
    weight: null,
    head_count: 1,
    status: "active",
    archived: false,
    deceased: false,
    photo_thumb_path: null,
    photo_display_path: null,
    location_id: location,
    area_id: null,
    is_stub: false,
    is_epet: false,
    server_purged_at: null,
    merged_into: null,
    animal_group: "mammal",
    profile_fields: {},
    care_facts: null,
    pet_code: null,
    owner_name: null,
    owner_user_id: owner,
  };
}

function held(): KeyOption {
  return {
    contractId: CONTRACT,
    kind: "sitter",
    scopeMode: "pets",
    scopes: null,
    endAt: 0,
    locationId: "",
    locationName: "",
    petIds: [STAR],
    pets: [{ id: STAR, name: "Star" }],
    ownerId: ALEX,
    ownerName: "Alex Rivera",
    ownerAvatar: "",
    ownerPlan: { storageBytes: 2_000_000_000, petUnlimited: false, petSlots: 15, plantUnlimited: false, plantSlots: 12 },
    roleLabel: "sitter",
    userId: ME,
    householdHead: "",
  };
}

function mine(): KeyMine {
  return { me: myFarm(ME, "Shae", "", ""), keys: [held()], kid: false, aiBlocked: false };
}

test("My farm is the default, and a remembered key stays until it is gone", () => {
  const board = mine();
  assert.deepEqual(applySelection(board, "", ""), { contractId: "", ended: false, endedOwner: "" });
  assert.deepEqual(applySelection(board, CONTRACT, "Alex Rivera"), { contractId: CONTRACT, ended: false, endedOwner: "" });
  assert.deepEqual(applySelection(board, "gone-key", "Alex Rivera"), { contractId: "", ended: true, endedOwner: "Alex Rivera" });
  assert.equal(endedCopy("Alex Rivera"), "Your key to Alex Rivera's farm ended");
});

test("the picker hides for a signed-out person, with no held keys, and while a kid key is acting", () => {
  const board = mine();
  assert.equal(selectorVisible(board, ME, ""), true);
  assert.equal(selectorVisible(board, "", ""), false);
  assert.equal(selectorVisible({ ...board, keys: [] }, ME, ""), false);
  assert.equal(selectorVisible(board, ME, "kid-key"), false);
  assert.equal(keyModeBlocks("drawer_account", "kid-key"), true);
  assert.equal(keyModeBlocks("drawer_store", "kid-key"), true);
  assert.equal(keyModeBlocks("drawer_account", ""), false);
  assert.equal(keyKind(held()), "Pet Sitter");
  assert.equal(shortLabel({ ...held(), ownerName: "Alexandria Rivera" }), "Alexandria R");
});

test("My farm keeps owned animals and drops a pet that exists only on a held key", () => {
  const board = mine();
  const own = pet(CLOVER, ME);
  const star = pet(STAR, ALEX);
  assert.equal(petAllowed(own, board, ""), true);
  assert.equal(petAllowed(star, board, ""), false);
  assert.equal(petAllowed(star, board, CONTRACT), true);
  assert.equal(petAllowed(own, board, CONTRACT), false);
  assert.equal(placeAllowed({ id: "home", userId: ME }, board, ""), true);
  assert.equal(placeAllowed({ id: "home", userId: ME }, board, CONTRACT), false);
  const placeKey: KeyOption = { ...held(), scopeMode: "location", locationId: "barn", petIds: [], pets: [] };
  const located = { ...board, keys: [placeKey] };
  assert.equal(placeAllowed({ id: "barn", userId: ALEX }, located, CONTRACT), true);
  assert.equal(placeAllowed({ id: "home", userId: ME }, located, CONTRACT), false);
  assert.equal(petAllowed(pet("hen", ALEX, "barn"), located, CONTRACT), true);
});

test("keys_mine parses My farm and a held key", () => {
  const parsed = parseKeysMine({
    me: { user_id: ME, name: "Shae", avatar_path: "", household_head: ME },
    keys: [{
      contract_id: CONTRACT,
      kind: "sitter",
      scope_mode: "pets",
      pet_ids: [STAR],
      pets: [{ id: STAR, name: "Star" }],
      owner: { id: ALEX, name: "Alex Rivera", avatar_path: "" },
      role_label: "sitter",
    }],
    kid: false,
    ai_blocked: false,
  });
  assert.equal(parsed.me.userId, ME);
  assert.equal(parsed.keys[0]?.ownerName, "Alex Rivera");
  assert.equal(parsed.keys[0]?.petIds[0], STAR);
  const withPlan = parseKeysMine({
    me: { user_id: ME, name: "Shae" },
    keys: [{
      contract_id: CONTRACT,
      kind: "sitter",
      owner: { id: ALEX, name: "Alex Rivera" },
      owner_plan: { storage_bytes: 50, pet_unlimited: false, pet_slots: 15, plant_unlimited: false, plant_slots: 12 },
    }],
  });
  assert.equal(withPlan.keys[0]?.ownerPlan.petSlots, 15);
  assert.equal(withPlan.keys[0]?.ownerPlan.storageBytes, 50);
});

test("a held key keeps only that farm's animals, places, garden, dials, money, and supplies", () => {
  const board = mine();
  const home = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const beds = "area-beds";
  const today: TodayBoard = {
    activePlantings: 1,
    dials: [
      { key: "care", label: "Care", done: 0, total: 6 },
      { key: "meds", label: "Meds", done: 0, total: 0 },
      { key: "events", label: "Events", done: 0, total: 0 },
      { key: "garden", label: "Garden", done: 0, total: 1 },
    ],
    todos: [
      todo("care", CLOVER),
      todo("care", STAR),
      { ...todo("garden", ""), areaId: beds, petId: null },
      { ...todo("events", ""), petId: null, areaId: null },
      { ...todo("events", STAR), petId: STAR, areaId: null },
    ],
  };
  const input = {
    pets: [pet(CLOVER, ME), pet(STAR, ALEX)],
    places: [{ id: home, userId: ME }],
    areas: [{ id: beds, locationId: home }],
    plans: [],
    logs: [{ petId: CLOVER }, { petId: STAR }],
    events: [{}],
    plantings: [{ areaId: beds, typeId: "tomato" }, { areaId: null, typeId: "basil" }],
    plantTypes: [{ id: "tomato" }, { id: "basil" }],
    today,
    keyMine: board,
    petSlots: 3,
    stallsUsed: 30,
    petUnlimited: false,
    plantSlots: 12,
    spentCents: 2400,
    salesCents: 1800,
    expenseRows: [{ cents: 2400, locationId: home }, { cents: 500, petId: STAR }],
    saleRows: [{ cents: 1800, locationId: home }],
    supplyItems: 6,
    supplyLow: 1,
    supplyShopping: 5,
    supplyRows: [{ locationId: home, low: true }, { locationId: home, low: false }],
    shoppingRows: [{ locationId: home }],
    storageCapacity: 100,
    storageUsed: 40,
    wallet: 12,
    openKeys: [{ kind: "family", available: 2 }],
    unread: 3,
  };
  const mineFarm = scopeDashInput(input, "");
  assert.equal(mineFarm.pets.length, 1);
  assert.equal(mineFarm.plantings.length, 2);
  assert.equal(mineFarm.today?.dials[0]?.total, 6);
  assert.equal(mineFarm.spentCents, 2400);
  assert.equal(mineFarm.supplyItems, 6);
  assert.equal(mineFarm.petSlots, 3);
  assert.equal(mineFarm.stallsUsed, 30);
  assert.equal(mineFarm.storageUsed, 40);
  assert.equal(mineFarm.wallet, 12);
  assert.equal(mineFarm.events.length, 1);
  assert.equal(mineFarm.today?.todos.filter((row) => row.dialKey === "events").length, 2);

  const other = scopeDashInput(input, CONTRACT);
  assert.deepEqual(other.pets.map((row) => row.id), [STAR]);
  assert.equal(other.places.length, 0);
  assert.equal(other.plantings.length, 0);
  assert.equal(other.plantTypes?.length, 0);
  assert.equal(other.logs.length, 1);
  assert.equal(other.logs[0]?.petId, STAR);
  assert.equal(other.today?.dials.find((dial) => dial.key === "care")?.total, 1);
  assert.equal(other.today?.dials.find((dial) => dial.key === "garden")?.total, 0);
  assert.equal(other.today?.activePlantings, 0);
  assert.equal(other.events.length, 0);
  assert.equal(other.today?.todos.filter((row) => row.dialKey === "events").length, 0);
  assert.equal(other.today?.dials.find((dial) => dial.key === "events")?.total, 0);
  assert.equal(other.spentCents, 500);
  assert.equal(other.salesCents, 0);
  assert.equal(other.supplyItems, 0);
  assert.equal(other.supplyShopping, 0);
  assert.equal(other.petSlots, 15);
  assert.equal(other.stallsUsed, null);
  assert.equal(other.storageCapacity, 2_000_000_000);
  assert.equal(other.storageUsed, 40);
  assert.equal(other.wallet, 12);
  const noStorage = scopeDashInput(
    { ...input, keyMine: { ...board, keys: [{ ...held(), ownerPlan: { ...held().ownerPlan, storageBytes: 0 } }] } },
    CONTRACT,
  );
  assert.equal(noStorage.storageCapacity, null);
  assert.equal(noStorage.storageUsed, null);
  assert.equal(noStorage.wallet, 12);
  assert.equal(other.openKeys.length, 0);
  assert.equal(other.unread, 0);

  const placeKey: KeyOption = { ...held(), scopeMode: "location", locationId: home, petIds: [], pets: [] };
  const located = scopeDashInput({ ...input, keyMine: { ...board, keys: [placeKey] } }, CONTRACT);
  assert.equal(located.places.length, 1);
  assert.equal(located.plantings.length, 1);
  assert.equal(located.plantings[0]?.typeId, "tomato");
  assert.equal(located.supplyItems, 2);
  assert.equal(located.spentCents, 2400);
});

test("a held key keeps an event only when a link names a scoped pet, Place, or area", () => {
  const home = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const beds = "area-beds";
  const parsed = parseEventLinks([
    { entity_id: STAR, entity_type: "pet" },
    { entity_type: "location", entity_id: null },
    { entity_type: "note", entity_id: home },
    "nope",
  ]);
  assert.deepEqual(parsed, [
    { entityType: "pet", entityId: STAR },
    { entityType: "location", entityId: null },
    { entityType: "note", entityId: home },
  ]);
  assert.equal(parseEventLinks(undefined).length, 0);
  assert.equal(eventLinkInScope(parsed, new Set([STAR]), new Set()), true);
  assert.equal(eventLinkInScope([{ entityType: "pet", entityId: null }], new Set([STAR]), new Set()), false);

  function event(name: string, links?: TodayBoard["todos"][number]["links"]): TodayBoard["todos"][number] {
    return { ...todo("events", ""), name, eventId: name, links };
  }
  const rows = [
    event("pet", [{ entityType: "pet", entityId: STAR }]),
    event("place", [{ entityType: "location", entityId: home }]),
    event("area", [{ entityType: "location", entityId: beds }]),
    event("out", [{ entityType: "pet", entityId: CLOVER }]),
    event("null-id", [{ entityType: "pet", entityId: null }]),
    event("empty", []),
    event("missing"),
    event("mixed", [
      { entityType: "pet", entityId: STAR },
      { entityType: "location", entityId: "place-out" },
    ]),
  ];
  const today: TodayBoard = {
    activePlantings: 0,
    dials: [
      { key: "care", label: "Care", done: 0, total: 6 },
      { key: "meds", label: "Meds", done: 0, total: 0 },
      { key: "events", label: "Events", done: 0, total: 0 },
      { key: "garden", label: "Garden", done: 0, total: 0 },
    ],
    todos: rows,
  };
  const input = {
    pets: [pet(CLOVER, ME), pet(STAR, ALEX)],
    places: [{ id: home, userId: ME }],
    areas: [{ id: beds, locationId: home }],
    plans: [],
    logs: [],
    events: rows.map((row) => ({ id: row.eventId })),
    plantings: [],
    today,
    keyMine: mine(),
    petSlots: 3,
    petUnlimited: false,
    spentCents: 0,
    salesCents: 0,
    supplyItems: 0,
    supplyLow: 0,
    supplyShopping: 0,
    storageCapacity: null,
    storageUsed: null,
    wallet: 12,
    openKeys: [],
  };
  const mineFarm = scopeDashInput(input, "");
  assert.equal(mineFarm.today?.todos.filter((row) => row.dialKey === "events").length, rows.length);
  assert.equal(mineFarm.today?.dials.find((dial) => dial.key === "events")?.total, 0);
  assert.equal(mineFarm.events.length, rows.length);

  const petKey = scopeDashInput(input, CONTRACT);
  assert.deepEqual(
    petKey.today?.todos.filter((row) => row.dialKey === "events").map((row) => row.name),
    ["pet", "mixed"],
  );
  assert.equal(petKey.today?.dials.find((dial) => dial.key === "events")?.total, 2);
  assert.deepEqual(petKey.events.map((row) => (row as { id: string }).id), ["pet", "mixed"]);

  const placeKey: KeyOption = { ...held(), scopeMode: "location", locationId: home, petIds: [], pets: [] };
  const located = scopeDashInput({ ...input, keyMine: { ...mine(), keys: [placeKey] } }, CONTRACT);
  assert.deepEqual(
    located.today?.todos.filter((row) => row.dialKey === "events").map((row) => row.name),
    ["place", "area"],
  );
  assert.equal(located.today?.dials.find((dial) => dial.key === "events")?.total, 2);
});

function todo(dial: "care" | "garden" | "events", petId: string): TodayBoard["todos"][number] {
  return {
    dialKey: dial,
    kind: "feed",
    name: "Task",
    petId: petId || null,
    petName: "",
    plantingId: null,
    areaId: null,
    plantTypeId: null,
    areaPlantingIds: [],
    planId: null,
    eventId: dial === "events" ? "event" : null,
    location: "",
    slotDueAt: null,
    status: "due",
    done: false,
    counts: true,
    later: false,
    daysLeft: null,
    nextDueAt: null,
    lastDoneAt: null,
    logId: null,
    doneAt: null,
    openLogId: null,
    assigneeUserId: null,
    assigneeKidKeyId: null,
    assigneeName: "",
    canLog: true,
    reviewOnComplete: false,
    nav: "pet",
  };
}
