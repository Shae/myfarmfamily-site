import assert from "node:assert/strict";
import test from "node:test";
import { myFarm, type KeyOption } from "./key-session";
import {
  breedingWriteAllowed,
  femaleEligible,
  storkBredLine,
  storkDueLine,
  storkLockedCopy,
  storkLockedMessage,
  storkPill,
  storkSireLine,
} from "./stork";

test("view-only and kid keys cannot write breedings", () => {
  const sitter: KeyOption = {
    ...myFarm("u", "Alex", "", "u"),
    contractId: "k1",
    kind: "sitter",
    scopes: { "breeding.log": false },
  };
  assert.equal(breedingWriteAllowed({ preview: true, kidRestricted: false, key: null }), false);
  assert.equal(breedingWriteAllowed({ preview: false, kidRestricted: true, key: null }), false);
  assert.equal(breedingWriteAllowed({ preview: false, kidRestricted: false, key: sitter }), false);
  assert.equal(breedingWriteAllowed({ preview: false, kidRestricted: false, key: myFarm("u", "Me", "", "u") }), true);
  assert.equal(
    breedingWriteAllowed({
      preview: false,
      kidRestricted: false,
      key: { ...sitter, kind: "family", scopes: { "breeding.log": true } },
    }),
    true,
  );
});

test("stork pills and due lines match the app copy", () => {
  const today = new Date(2026, 0, 10);
  assert.equal(storkPill({ status: "possible" }, today), "Possible");
  assert.equal(storkPill({ status: "confirmed", due_start: "2026-04-01", gestation_days: 63 }, today), "Expecting");
  assert.equal(storkPill({ status: "confirmed", due_start: "2026-01-12", gestation_days: 63 }, today), "Due soon");
  assert.equal(storkPill({ status: "delivered" }, today), "Delivered");
  assert.equal(storkDueLine({ due_start: "2026-02-12", due_end: "2026-02-19" }), "Due Feb 12 to Feb 19");
  assert.equal(storkDueLine({ due_start: "2026-02-12" }), "Due Feb 12");
  assert.equal(storkDueLine({}), "Due date not known yet. Edit the breeding to add one.");
  assert.equal(storkBredLine({ bred_start: "2025-11-01", bred_end: "2025-11-04" }), "Bred Nov 1 – Nov 4");
  assert.equal(storkSireLine({ sire_name: "Buck" }), "with Buck");
  assert.equal(storkSireLine({ method: "ai" }), "AI");
  assert.equal(storkSireLine({}), "Unknown father");
});

test("group checks and preg checks surface the stork lock", () => {
  assert.equal(storkLockedMessage("42501 stork_watch_locked"), true);
  assert.match(storkLockedCopy(), /Stork Watch/);
});

test("only living females of a pregnancy kind can be logged", () => {
  assert.equal(femaleEligible({ sex: "female", animal_group: "mammal" }), true);
  assert.equal(femaleEligible({ sex: "female", animal_group: "" }), true);
  assert.equal(femaleEligible({ sex: "male", animal_group: "mammal" }), false);
  assert.equal(femaleEligible({ sex: "female", deceased: true, animal_group: "mammal" }), false);
  assert.equal(femaleEligible({ sex: "female", animal_group: "bird" }), false);
});
