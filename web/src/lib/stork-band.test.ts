import assert from "node:assert/strict";
import test from "node:test";
import { addDays, startMillis } from "./breeding-dates";
import { buildStorkBand, dayOf, millisAt } from "./stork-band";
import { stepZoom, zoomFromPref, zoomPref, ZOOM_MONTH, ZOOM_YEAR } from "./timeline";
import type { BreedingLike } from "./stork-watch";

function row(bred: string, dueStart: string, dueEnd: string): BreedingLike {
  return { id: "a", female_pet_id: "7", bred_start: bred, due_start: dueStart, due_end: dueEnd, gestation_days: 283 };
}

test("spans breeding to due window with room each side", () => {
  const now = startMillis("2026-05-01");
  const b = buildStorkBand(row("2026-01-01", "2026-10-05", "2026-10-15"), null, null, null, now);
  assert.ok(b);
  assert.equal(b.bred, startMillis("2026-01-01"));
  assert.equal(b.start, startMillis("2025-12-29"));
  assert.equal(b.end, startMillis("2026-10-26"));
  assert.equal(b.dueStart, startMillis("2026-10-05"));
  assert.equal(b.dueEnd, startMillis("2026-10-15"));
  assert.ok(Math.abs(dayOf(b, b.bred) - 3) < 0.01);
  assert.equal(millisAt(b, 3), b.bred);
});

test("due from gestation when missing and end never before today", () => {
  const now = startMillis("2026-12-20");
  const b = buildStorkBand(row("2026-01-01", "", ""), null, null, null, now);
  assert.ok(b);
  assert.equal(b.dueStart, startMillis(addDays("2026-01-01", 283)));
  assert.equal(b.dueStart, b.dueEnd);
  assert.ok(b.end > now);
});

test("no bred date means no band", () => {
  assert.equal(buildStorkBand(row("", "2026-10-05", ""), null, null, null, 0), null);
});

test("carries event and check dots", () => {
  const b = buildStorkBand(
    row("2026-01-01", "2026-10-05", "2026-10-15"),
    null,
    [{ checked_on: "2026-02-12" }],
    [{ startMillis: startMillis("2026-02-10") }],
    startMillis("2026-03-01"),
  );
  assert.equal(b?.events.length, 1);
  assert.equal(b?.checks.length, 1);
});

test("year zoom only when allowed", () => {
  assert.equal(stepZoom(ZOOM_MONTH, false, false), ZOOM_MONTH);
  assert.equal(stepZoom(ZOOM_MONTH, false, true), ZOOM_YEAR);
  assert.equal(stepZoom(ZOOM_YEAR, true, true), ZOOM_MONTH);
  assert.equal(zoomFromPref(zoomPref(ZOOM_YEAR)), ZOOM_YEAR);
});
