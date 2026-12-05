import assert from "node:assert/strict";
import test from "node:test";
import {
  aboutLines,
  ageDisplay,
  canReproduceLabel,
  logMenuActions,
  mergeRecent,
  petAccess,
  sexLabel,
  speciesLine,
} from "./pet-page";

test("about lines match app copy order", () => {
  const lines = aboutLines({
    birthday: "2022-04-03",
    sex: "female",
    breed: "Nigerian dwarf",
    scientificName: "Capra hircus",
    weight: "68 lb",
    status: "active",
    notes: "Loves browse",
    now: new Date("2026-12-04T12:00:00Z"),
  });
  assert.equal(lines[0], "Age: 4 years, 8 months");
  assert.equal(lines[1], "Sex: Female");
  assert.equal(lines[2], "Breed: Nigerian dwarf");
  assert.equal(lines[3], "Capra hircus");
  assert.equal(lines[4], "Weight: 68 lb");
  assert.equal(lines.at(-1), "Notes: Loves browse");
  assert.equal(sexLabel(""), "Unknown");
  assert.equal(canReproduceLabel("yes"), "Yes");
  assert.equal(canReproduceLabel("no"), "No");
  assert.equal(canReproduceLabel(""), "Unknown");
  assert.ok(ageDisplay("2026-11-04", new Date("2026-12-04T12:00:00Z")).includes("month"));
});

test("species line joins common name and breed, then flock count", () => {
  assert.equal(speciesLine({ commonName: "Goat", breed: "Nigerian dwarf" }), "Goat · Nigerian dwarf");
  assert.equal(speciesLine({ commonName: "Hen", headCount: 12 }), "Hen · 12");
});

test("+ menu action order and gates", () => {
  const full = logMenuActions({
    planKinds: ["walk", "feed"],
    canLog: true,
    canLogMed: true,
    canAddNote: true,
    canAddPhoto: true,
    canAddDocument: true,
    canAddEvent: true,
  });
  assert.deepEqual(
    full.map((row) => row.special || row.kind),
    ["walk", "feed", "water", "med", "weight", "note", "photo", "document", "other_entry", "health"],
  );
  const aliased = logMenuActions({
    planKinds: ["medication", "feed"],
    canLog: true,
    canLogMed: true,
    canAddNote: false,
    canAddPhoto: false,
    canAddDocument: false,
    canAddEvent: false,
  });
  assert.deepEqual(
    aliased.map((row) => row.special || row.kind),
    ["med", "feed", "water", "weight", "other_entry"],
  );
  const noMed = logMenuActions({
    planKinds: ["med", "feed"],
    canLog: true,
    canLogMed: false,
    canAddNote: false,
    canAddPhoto: false,
    canAddDocument: false,
    canAddEvent: false,
  });
  assert.deepEqual(
    noMed.map((row) => row.special || row.kind),
    ["feed", "water", "weight", "other_entry"],
  );
  assert.deepEqual(logMenuActions({ planKinds: ["feed"], canLog: false, canLogMed: true, canAddNote: true, canAddPhoto: true, canAddDocument: true, canAddEvent: true }), []);
});

test("owner can log and change photos; viewer cannot log", () => {
  const owner = petAccess({ userId: "me", ownerUserId: "me" });
  assert.equal(owner.owner, true);
  assert.equal(owner.canLog, true);
  assert.equal(owner.canChangePhotos, true);
  const viewer = petAccess({
    userId: "me",
    ownerUserId: "them",
    share: { role: "viewer", preset: "viewer" },
  });
  assert.equal(viewer.canLog, false);
  assert.equal(viewer.canChangePhotos, false);
  const sitter = petAccess({
    userId: "me",
    ownerUserId: "them",
    share: { role: "sitter", preset: "sitter", share_meds: false },
  });
  assert.equal(sitter.canLog, true);
  assert.equal(sitter.canLogMed, false);
});

test("Recent merges logs, health, and harvest newest first and keeps three", () => {
  const rows = mergeRecent({
    logs: [
      { id: "l1", kind: "feed", body: "Hay", happened_at: "2026-12-04T10:00:00.000Z", who: "Jamie" },
      { id: "l2", kind: "water", body: "Water", happened_at: "2026-12-01T10:00:00.000Z" },
    ],
    health: [{ id: "h1", kind: "vaccine", title: "CDT", given_on: "2026-12-03" }],
    harvest: [{ id: "v1", title: "6 eggs", happened_at: "2026-12-04T08:00:00.000Z" }],
    seeLogs: true,
    seeMeds: true,
    seeHealth: true,
    seeHarvest: true,
    now: Date.parse("2026-12-04T12:00:00.000Z"),
  });
  assert.equal(rows.length, 3);
  assert.equal(rows[0]?.title, "Hay");
  assert.equal(rows[1]?.source, "harvest");
  assert.equal(rows[2]?.source, "health");
  assert.match(rows[0]?.meta ?? "", /by Jamie/);
});

