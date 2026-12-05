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
  selectorVisible,
  shortLabel,
  type KeyMine,
  type KeyOption,
} from "./key-session";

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
});
