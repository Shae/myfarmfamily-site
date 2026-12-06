import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isMedicationKind, todayDials, type DialPlan } from "./today-board";

test("isMedicationKind matches med and CarePlan.KIND_MED", () => {
  assert.equal(isMedicationKind("med"), true);
  assert.equal(isMedicationKind(" medication "), true);
  assert.equal(isMedicationKind("Medication"), true);
  assert.equal(isMedicationKind("feed"), false);
  assert.equal(isMedicationKind("medicine"), false);
  const start = new Date("2026-06-01T00:00:00Z");
  const now = new Date("2026-06-15T18:00:00Z");
  const plan: DialPlan = {
    id: "m",
    kind: "medication",
    hour: 8,
    repeat: "daily",
    interval: 1,
    weekdays: 0,
    until: null,
    start,
    timesPerPeriod: 1,
    petActive: true,
  };
  const dials = todayDials([plan], [], now, "UTC");
  assert.equal(dials.meds.total, 1);
  assert.equal(dials.care.total, 0);
});

test("stork and thermometer glyphs are their own vectors", () => {
  const src = readFileSync(new URL("../components/FarmIcon.tsx", import.meta.url), "utf8");
  const stork = src.slice(src.indexOf("stork:"), src.indexOf("contacts:"));
  const thermometer = src.slice(src.indexOf("thermometer:"), src.indexOf("cal_zoom_month:"));
  const month = src.slice(src.indexOf("cal_zoom_month:"), src.indexOf("cal_zoom_week:"));
  const today = src.slice(src.indexOf("cal_today:"), src.indexOf("stork:"));
  const calendar = src.slice(src.indexOf("calendar:"), src.indexOf("thermometer:"));
  assert.match(stork, /w: 36, h: 24/);
  assert.match(stork, /M7\.65,22\.73/);
  assert.doesNotMatch(stork, /#[0-9A-Fa-f]{3,8}/);
  assert.doesNotMatch(stork, /M19,4h-1V2h-2v2H8V2/);
  assert.match(thermometer, /M5\.59,21\.79/);
  assert.doesNotMatch(thermometer, /M19,3H5/);
  assert.match(month, /M3\.09,21\.12/);
  assert.match(today, /C10\.1,12\.3/);
  assert.match(calendar, /M19,4h-1V2/);
  assert.match(src, /fill="currentColor"/);
});
