import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CARE_GLYPHS } from "../components/care-glyphs";
import { hasActionIcon } from "../components/FarmIcon";
import { HARVEST_GLYPHS } from "../components/harvest-glyphs";
import {
  HARVEST_GENERIC_ICON,
  HARVEST_ICON_OPTIONS,
  applyHarvestDraftToRow,
  clipHarvestColor,
  clipHarvestIcon,
  createHarvestPlanRows,
  defaultHarvestColor,
  draftFromHarvestPlan,
  emptyHarvestDraft,
  expandHarvestWho,
  formatHarvestColor,
  harvestBatchAllLabel,
  harvestBatchEditPrompt,
  harvestCarePlanRow,
  harvestCollectLabel,
  harvestDefaultTitle,
  harvestDraftError,
  harvestFrequencySummary,
  harvestIfMissed,
  harvestLookIcon,
  harvestPlanClock,
  harvestReminderLabel,
  harvestWhoLabel,
  isCareUuid,
  windowLengthDays,
} from "./harvest-reminder";

const USER = "11111111-1111-4111-8111-111111111111";
const PET_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PET_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ITEM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PLAN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const PLANTING = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const AREA = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const BATCH = "99999999-9999-4999-8999-999999999999";

const pets = [
  { id: PET_A, name: "Clover", animal_group: "goat", kind: "goat" },
  { id: PET_B, name: "Pip", animal_group: "goat", kind: "goat" },
];

function draft() {
  const next = emptyHarvestDraft("2026-12-06");
  next.harvestItemId = ITEM;
  next.petIds = [PET_A];
  next.title = "Harvest Eggs from Clover";
  return next;
}

test("mapping is pure: harvest-reminder never writes or talks to supabase", () => {
  const source = readFileSync(new URL("./harvest-reminder.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /from "\.\/writes"/);
  assert.doesNotMatch(source, /from "\.\/supabase"/);
  assert.doesNotMatch(source, /getSupabase|fetch\(/);
});

test("clipColor matches CarePlan.clipColor", () => {
  assert.equal(clipHarvestColor("#e8b923"), "#E8B923");
  assert.equal(clipHarvestColor("e8b923"), "");
  assert.equal(clipHarvestColor("#GG0000"), "");
  assert.equal(clipHarvestColor(""), "");
  assert.equal(defaultHarvestColor(), formatHarvestColor(0xe8b923));
  assert.equal(clipHarvestIcon("eggs_three"), "eggs_three");
  assert.equal(clipHarvestIcon("x".repeat(80)).length, 64);
});

test("empty draft is all-day at 8:00 with daily repeat and notify on", () => {
  const next = emptyHarvestDraft("2026-12-06");
  assert.equal(next.repeat, "daily");
  assert.equal(next.notifyOn, true);
  assert.equal(next.allDay, true);
  assert.equal(next.hour, 8);
  assert.equal(next.minute, 0);
  assert.equal(next.windowStart, "2026-12-06");
  assert.equal(next.windowEnd, "2026-12-06");
  assert.equal(next.windowMode, false);
  const clock = harvestPlanClock(next);
  assert.equal(clock.hour, 8);
  assert.equal(clock.minute, 0);
  assert.equal(clock.timed, true);
});

test("validation: who, item, and window end on or after start", () => {
  const next = emptyHarvestDraft("2026-12-06");
  assert.equal(harvestDraftError(next, pets), "Choose who this reminder is for.");
  next.petIds = [PET_A];
  assert.equal(harvestDraftError(next, pets), "Choose a harvest item.");
  next.harvestItemId = ITEM;
  assert.equal(harvestDraftError(next, pets), null);
  next.windowMode = true;
  next.windowEnd = "2026-12-05";
  assert.equal(harvestDraftError(next, pets), "The end date has to be on or after the start.");
  next.windowEnd = "2026-12-08";
  assert.equal(harvestDraftError(next, pets), null);
});

test("draft to CloudCarePlans.upsert column names for one pet", () => {
  const next = draft();
  const row = harvestCarePlanRow({
    id: PLAN,
    userId: USER,
    draft: next,
    petId: PET_A,
    timeZone: "UTC",
  });
  assert.deepEqual(Object.keys(row).sort(), [
    "after_unit",
    "area_id",
    "assignee_id",
    "assignee_kid_key_id",
    "batch_id",
    "batch_label",
    "calendar_on",
    "color",
    "dosage",
    "first_due",
    "harvest_item_id",
    "harvest_qty",
    "hour",
    "icon",
    "id",
    "if_missed",
    "kind",
    "medication_id",
    "minute",
    "notify_on",
    "pet_id",
    "planting_id",
    "repeat",
    "repeat_interval",
    "timed",
    "times_per_period",
    "title",
    "until_at",
    "user_id",
    "weekdays",
    "window_end",
    "window_start",
  ]);
  assert.equal(row.kind, "harvest");
  assert.equal(row.medication_id, null);
  assert.equal(row.pet_id, PET_A);
  assert.equal(row.planting_id, null);
  assert.equal(row.area_id, null);
  assert.equal(row.harvest_item_id, ITEM);
  assert.equal(row.harvest_qty, null);
  assert.equal(row.hour, 8);
  assert.equal(row.minute, 0);
  assert.equal(row.timed, true);
  assert.equal(row.calendar_on, true);
  assert.equal(row.notify_on, true);
  assert.equal(row.repeat, "daily");
  assert.equal(row.repeat_interval, 1);
  assert.equal(row.times_per_period, 1);
  assert.equal(row.if_missed, "skip");
  assert.equal(row.window_start, "2026-12-06");
  assert.equal(row.window_end, "2026-12-06");
  assert.equal(row.until_at, null);
  assert.equal(row.color, "#E8B923");
  assert.equal(row.user_id, USER);
  assert.equal(row.id, PLAN);
});

test("date window writes until_at and matching ymd columns", () => {
  const next = draft();
  next.windowMode = true;
  next.windowStart = "2026-12-06";
  next.windowEnd = "2026-12-10";
  const row = harvestCarePlanRow({
    id: PLAN,
    userId: USER,
    draft: next,
    petId: PET_A,
    timeZone: "UTC",
  });
  assert.equal(row.window_start, "2026-12-06");
  assert.equal(row.window_end, "2026-12-10");
  assert.equal(row.until_at, "2026-12-10T00:00:00.000Z");
  assert.equal(windowLengthDays("2026-12-06", "2026-12-10"), 5);
});

test("single date copies window end onto the start day", () => {
  const next = draft();
  next.windowMode = false;
  next.windowStart = "2026-12-06";
  next.windowEnd = "2026-12-20";
  const row = harvestCarePlanRow({
    id: PLAN,
    userId: USER,
    draft: next,
    petId: PET_A,
    timeZone: "UTC",
  });
  assert.equal(row.window_start, "2026-12-06");
  assert.equal(row.window_end, "2026-12-06");
  assert.equal(row.until_at, null);
});

test("all-day uses hour 8; a clock time still sets timed from hour >= 0", () => {
  const next = draft();
  next.allDay = false;
  next.hour = 16;
  next.minute = 30;
  const timed = harvestCarePlanRow({
    id: PLAN,
    userId: USER,
    draft: next,
    petId: PET_A,
    timeZone: "UTC",
  });
  assert.equal(timed.hour, 16);
  assert.equal(timed.minute, 30);
  assert.equal(timed.timed, true);
  next.allDay = true;
  const allDay = harvestCarePlanRow({
    id: PLAN,
    userId: USER,
    draft: next,
    petId: PET_A,
    timeZone: "UTC",
  });
  assert.equal(allDay.hour, 8);
  assert.equal(allDay.minute, 0);
  assert.equal(allDay.timed, true);
});

test("create maps two pets to a shared batch_id and harvest_qty 0", () => {
  const next = draft();
  next.petIds = [PET_A, PET_B];
  let n = 0;
  const ids = [BATCH, PLAN, "12121212-1212-4121-8121-121212121212"];
  const rows = createHarvestPlanRows({
    draft: next,
    userId: USER,
    pets,
    newId: () => ids[n++] ?? "00000000-0000-4000-8000-000000000000",
    timeZone: "UTC",
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].pet_id, PET_A);
  assert.equal(rows[1].pet_id, PET_B);
  assert.equal(rows[0].id, PLAN);
  assert.equal(rows[0].batch_id, BATCH);
  assert.equal(rows[1].batch_id, BATCH);
  assert.equal(rows[0].harvest_qty, null);
  assert.equal(rows[0].medication_id, null);
  assert.equal(rows[0].batch_label, "Clover + 1 more");
});

test("planting who writes planting_id and area_id with null pet_id", () => {
  const next = draft();
  next.whoKind = "planting";
  next.plantingId = PLANTING;
  next.areaId = AREA;
  next.petIds = [];
  const rows = createHarvestPlanRows({
    draft: next,
    userId: USER,
    pets,
    newId: () => PLAN,
    timeZone: "UTC",
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].pet_id, null);
  assert.equal(rows[0].planting_id, PLANTING);
  assert.equal(rows[0].area_id, AREA);
  assert.equal(rows[0].if_missed, "skip");
});

test("group who expands animal_group to those pets", () => {
  const next = draft();
  next.whoKind = "group";
  next.groupKey = "goat";
  next.petIds = [];
  const who = expandHarvestWho(next, pets);
  assert.deepEqual(who.petIds, [PET_A, PET_B]);
  assert.equal(harvestDraftError(next, pets), null);
});

test("labels match HarvestReminderLabels and fragment strings", () => {
  assert.equal(harvestWhoLabel(["Clover"]), "Clover");
  assert.equal(harvestWhoLabel(["Clover", "Pip"]), "Clover + 1 more");
  assert.equal(harvestDefaultTitle("Eggs", "Clover"), "Harvest Eggs from Clover");
  assert.equal(harvestCollectLabel("Eggs"), "Collect Eggs");
  assert.equal(
    harvestReminderLabel({
      title: "",
      itemName: "Eggs",
      whoName: "Clover",
      qty: 0,
      windowStart: "2026-12-06",
      windowEnd: "2026-12-06",
      dayYmd: "2026-12-06",
    }),
    "Collect Eggs · Clover",
  );
  assert.equal(
    harvestReminderLabel({
      title: "",
      itemName: "Eggs",
      whoName: "Clover",
      qty: 0,
      windowStart: "2026-12-06",
      windowEnd: "2026-12-10",
      dayYmd: "2026-12-07",
    }),
    "Harvest window: Eggs · Clover (day 2 of 5)",
  );
  assert.equal(harvestFrequencySummary("daily", 1, 0), "Every day");
  assert.equal(harvestFrequencySummary("weekly", 1, 1 | 4), "Mon, Wed");
  assert.equal(harvestFrequencySummary("monthly", 1, 0), "Monthly");
  assert.equal(harvestLookIcon({ ...emptyHarvestDraft("2026-12-06"), icon: "" }, { name: "Eggs", icon: "" }), "eggs_three");
  assert.equal(harvestLookIcon({ ...emptyHarvestDraft("2026-12-06"), icon: "" }, null), HARVEST_GENERIC_ICON);
  assert.equal(harvestLookIcon({ ...emptyHarvestDraft("2026-12-06"), icon: "apple" }, { name: "Harvest", icon: "apple" }), HARVEST_GENERIC_ICON);
  assert.equal(harvestLookIcon({ ...emptyHarvestDraft("2026-12-06"), icon: "unknown_key" }, { name: "", icon: "" }), HARVEST_GENERIC_ICON);
  assert.equal(harvestBatchEditPrompt(3), "Change this animal only, or all 3 animals?");
  assert.equal(harvestBatchAllLabel(3), "All 3 animals");
});

test("no harvest icon key maps to an apple glyph or emoji", () => {
  const applePath = CARE_GLYPHS.apple.d;
  assert.equal(HARVEST_GENERIC_ICON, "harvest_basket");
  assert.equal(HARVEST_ICON_OPTIONS[0].value, HARVEST_GENERIC_ICON);
  for (const row of HARVEST_ICON_OPTIONS) {
    assert.notEqual(row.value, "apple");
    assert.doesNotMatch(row.value, /apple/i);
    assert.doesNotMatch(row.label, /🍎/);
    assert.equal(hasActionIcon(row.value), true, row.value);
    const glyph = HARVEST_GLYPHS[row.value] ?? CARE_GLYPHS[row.value];
    assert.ok(glyph, row.value);
    assert.notEqual(glyph.d, applePath, row.value);
  }
  assert.equal(hasActionIcon(HARVEST_GENERIC_ICON), true);
  assert.notEqual(HARVEST_GLYPHS.harvest_basket.d, applePath);
});

test("draftFromHarvestPlan and applyHarvestDraftToRow keep ids", () => {
  const next = draft();
  next.windowMode = true;
  next.windowEnd = "2026-12-09";
  const existing = harvestCarePlanRow({
    id: PLAN,
    userId: USER,
    draft: next,
    petId: PET_A,
    batchId: BATCH,
    timeZone: "UTC",
  });
  const loaded = draftFromHarvestPlan(existing, "2026-12-06");
  assert.equal(loaded.harvestItemId, ITEM);
  assert.equal(loaded.windowMode, true);
  assert.equal(loaded.windowEnd, "2026-12-09");
  assert.equal(loaded.petIds[0], PET_A);
  loaded.title = "Updated";
  const applied = applyHarvestDraftToRow({ existing, draft: loaded, timeZone: "UTC" });
  assert.equal(applied.id, PLAN);
  assert.equal(applied.title, "Updated");
  assert.equal(applied.batch_id, BATCH);
  assert.equal(applied.hour, 8);
});

test("CareSlots.ifMissed for harvest daily skip and weekly still", () => {
  assert.equal(harvestIfMissed({ repeat: "daily", repeatInterval: 1 }), "skip");
  assert.equal(harvestIfMissed({ repeat: "weekly", repeatInterval: 1 }), "still");
  assert.equal(harvestIfMissed({ plantingId: PLANTING, repeat: "daily", repeatInterval: 1 }), "skip");
  assert.equal(harvestIfMissed({ plantingId: PLANTING, repeat: "weekly", repeatInterval: 1 }), "still");
});

test("weekly keeps weekday bits; other repeats clear them", () => {
  const next = draft();
  next.weekdays = 1 | 4;
  next.repeat = "weekly";
  const weekly = harvestCarePlanRow({ id: PLAN, userId: USER, draft: next, petId: PET_A, timeZone: "UTC" });
  assert.equal(weekly.weekdays, 1 | 4);
  next.repeat = "daily";
  const daily = harvestCarePlanRow({ id: PLAN, userId: USER, draft: next, petId: PET_A, timeZone: "UTC" });
  assert.equal(daily.weekdays, 0);
});

test("uuid helper matches CloudQr.uuid", () => {
  assert.equal(isCareUuid(ITEM), true);
  assert.equal(isCareUuid("not-a-uuid"), false);
  assert.equal(isCareUuid(""), false);
});
