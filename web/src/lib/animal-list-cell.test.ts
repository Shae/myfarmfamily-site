import assert from "node:assert/strict";
import test from "node:test";
import {
  CHOOSE_PET,
  accessOut,
  animalsCsv,
  awayReasons,
  canExportHealth,
  grantHealthScope,
  isLongInterval,
  countLine,
  daysLeftLabel,
  healthCsv,
  listTodayMarks,
  restorePatch,
  rowMenu,
  sharedLine,
  storkFor,
} from "./animal-list-cell";
import type { CarePlanRow } from "./types";

const NOW = new Date("2026-12-04T15:00:00.000Z");

function plan(patch: Partial<CarePlanRow> = {}): CarePlanRow {
  return {
    id: "plan",
    pet_id: "pet",
    kind: "feed",
    title: "Hay",
    dosage: null,
    hour: 7,
    minute: 0,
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
    ...patch,
  };
}

test("a plan due today is a mark, and a log for that slot clears it", () => {
  const open = listTodayMarks({
    petId: "pet",
    plans: [plan()],
    logs: [],
    events: [],
    birthday: null,
    now: NOW,
    timeZone: "UTC",
  });
  assert.deepEqual(open.map((mark) => mark.kind), ["feed"]);
  const done = listTodayMarks({
    petId: "pet",
    plans: [plan()],
    logs: [{ planId: "plan", at: "2026-12-04T12:00:00.000Z", action: "given" }],
    events: [],
    birthday: null,
    now: NOW,
    timeZone: "UTC",
  });
  assert.equal(done.length, 0);
});

test("a long-interval miss still shows, and birthday sorts ahead of the plan", () => {
  const marks = listTodayMarks({
    petId: "pet",
    plans: [plan({ repeat: "daily", repeat_interval: 10, first_due: "2026-12-01", created_at: "2026-12-01T00:00:00.000Z" })],
    logs: [],
    events: [{ id: "ev", startsAt: "2026-12-04T18:00:00.000Z", petIds: ["pet"] }],
    birthday: "2018-12-04",
    now: NOW,
    timeZone: "UTC",
  });
  assert.deepEqual(marks.map((mark) => mark.kind), ["birthday", "event", "feed"]);
});

test("stork is active breeding on a living pet", () => {
  assert.equal(storkFor("confirmed", false), true);
  assert.equal(storkFor("possible", false), true);
  assert.equal(storkFor("confirmed", true), false);
  assert.equal(storkFor("ended", false), false);
});

test("access is an outgoing grant, and away is sitter or vet but not family", () => {
  assert.equal(accessOut("pet", [{ ownerUserId: "me", petIds: ["pet"], status: "active" }], "me"), true);
  assert.equal(accessOut("pet", [{ ownerUserId: "me", petIds: ["pet"], status: "active" }], "other"), false);
  assert.deepEqual(awayReasons({ role: "sitter", preset: "sitter" }, false), ["sitter"]);
  assert.deepEqual(awayReasons({ role: "sitter", preset: "family" }, true), []);
});

test("a weekly plan and a one-shot still show after their due day", () => {
  assert.equal(isLongInterval({ repeat: "weekly", repeat_interval: 1 }), true);
  assert.equal(isLongInterval({ repeat: "none", repeat_interval: 1 }), true);
  assert.equal(isLongInterval({ repeat: "daily", repeat_interval: 1 }), false);
  const weekly = listTodayMarks({
    petId: "pet",
    plans: [plan({ id: "week", repeat: "weekly", repeat_interval: 1, weekdays: 8, first_due: "2026-11-26", created_at: "2026-11-26T15:00:00.000Z" })],
    logs: [],
    events: [],
    birthday: null,
    now: NOW,
    timeZone: "UTC",
  });
  assert.deepEqual(weekly.map((mark) => mark.kind), ["feed"]);
  const shot = listTodayMarks({
    petId: "pet",
    plans: [plan({ id: "once", repeat: "none", repeat_interval: 1, first_due: "2026-12-01", created_at: "2026-12-01T15:00:00.000Z" })],
    logs: [],
    events: [],
    birthday: null,
    now: NOW,
    timeZone: "UTC",
  });
  assert.deepEqual(shot.map((mark) => mark.kind), ["feed"]);
  const logged = listTodayMarks({
    petId: "pet",
    plans: [plan({ id: "once", repeat: "none", repeat_interval: 1, first_due: "2026-12-01", created_at: "2026-12-01T15:00:00.000Z" })],
    logs: [{ planId: "once", at: "2026-12-01T16:00:00.000Z", action: "given" }],
    events: [],
    birthday: null,
    now: NOW,
    timeZone: "UTC",
  });
  assert.equal(logged.length, 0);
});

test("count and shared lines match the cell", () => {
  assert.equal(countLine({ group: true, headCount: 8, typeLabel: "Chicken", place: "Home", status: "active", stub: false, transferredAt: 0, recipient: "" }), "8 Chicken · Home");
  const at = new Date(2026, 2, 2, 12, 0, 0);
  const when = at.toLocaleDateString("en-US", { dateStyle: "medium" });
  assert.equal(
    countLine({ group: false, headCount: 1, typeLabel: "Goat", place: "Home", status: "transferred", stub: true, transferredAt: at.getTime(), recipient: "" }),
    `Stub · transferred ${when}`,
  );
  assert.equal(
    countLine({ group: false, headCount: 1, typeLabel: "Goat", place: "Home", status: "transferred", stub: false, transferredAt: Date.parse("2026-03-02T00:00:00Z"), recipient: "Ada" }),
    "Transferred to Ada",
  );
  assert.equal(sharedLine("Pet Sitter", false), "Pet Sitter");
  assert.equal(sharedLine("", true), "Not backed up — no free slot");
});

test("trash restore matches restoreLocked, and the row says how many days are left", () => {
  assert.deepEqual(restorePatch(false), {
    status: "transferred",
    archived: true,
    purge_at: 0,
    purged: false,
    keep_mode: "full",
    archive_reason: "transferred",
  });
  assert.equal(restorePatch(true).status, "active");
  assert.equal(restorePatch(true).archived, false);
  const now = Date.parse("2026-12-04T00:00:00Z");
  assert.equal(daysLeftLabel(now + 3 * 86_400_000, now), "3 days left · Restore");
});

test("the row menu gates edit and log, and an empty give-access pick uses the app toast", () => {
  assert.equal(rowMenu({ epet: true, child: false, shared: false, role: "" }).edit, false);
  assert.equal(rowMenu({ epet: false, child: true, shared: false, role: "" }).edit, false);
  assert.equal(rowMenu({ epet: false, child: false, shared: true, role: "viewer" }).log, false);
  assert.equal(rowMenu({ epet: false, child: false, shared: true, role: "sitter" }).log, true);
  assert.equal(rowMenu({ epet: false, child: false, shared: false, role: "" }).edit, true);
  assert.equal(CHOOSE_PET, "Choose at least one pet.");
  assert.equal(canExportHealth({ owned: true }), true);
  assert.equal(canExportHealth({ owned: false, grant: { health: false, meds: true } }), false);
  assert.equal(canExportHealth({ owned: false, grant: { health: null, meds: true } }), true);
  assert.equal(canExportHealth({ owned: false, grant: null, shareMeds: false }), false);
  assert.equal(canExportHealth({ owned: false, grant: null, shareMeds: true }), true);
  const sitterOff = grantHealthScope({ "health.view": false, "meds.view": true }, "sitter");
  assert.equal(canExportHealth({ owned: false, grant: sitterOff }), false);
  const vetOff = grantHealthScope({ "health.view": false, "meds.view": true }, "vet");
  assert.equal(canExportHealth({ owned: false, grant: vetOff }), false);
  assert.equal(canExportHealth({ owned: false, grant: grantHealthScope({}, "sitter") }), true);
  assert.equal(canExportHealth({ owned: false, grant: grantHealthScope({}, "viewer") }), false);
});

test("csv download uses the export headers and leaves viewer health out of the caller", () => {
  const list = animalsCsv([
    {
      name: "Clover, Jr",
      nickname: "",
      type: "Goat",
      breed: "",
      sex: "female",
      birthday: "",
      petCode: "",
      microchip: "",
      place: "Home",
      status: "Active",
      shared: false,
      health: true,
    },
  ]);
  assert.ok(list.startsWith("Name,Nickname,Type,Breed,Sex,Birthday,Pet ID,Microchip,Place,Status,Access"));
  assert.ok(list.includes('"Clover, Jr"'));
  const health = healthCsv([
    { petName: "Clover", kind: "vaccine", title: "CDT", givenOn: "2026-01-01", nextDue: "", product: "", lot: "", vet: "", result: "", note: "" },
  ]);
  assert.ok(health.includes("Vaccine"));
  assert.ok(health.startsWith("Pet or group,Kind,Name"));
});
