import assert from "node:assert/strict";
import test from "node:test";
import { dayIndexOf, startMillis } from "./breeding-dates";
import {
  DEFAULT_STORK_LABELS,
  ICON_CHECK,
  ICON_STORK,
  ICON_TEMP,
  KIND_DUE,
  KIND_HEAT,
  KIND_OTHER_DUE,
  KIND_PREGNANCY,
  storkTimelineRows,
  windowBreedingId,
  windowDays,
  windowKind,
} from "./stork-timeline";
import { emptyRow, LAYER_EVENT, pack, rangeEnd, rangeStart, slotCount, slotOf, timelineContentWidth, timelineFeedbackWidth, ZOOM_MONTH, type TimelineRow } from "./timeline";
import type { BreedingLike } from "./stork-watch";

function row(id: string, bred: string, dueStart: string, dueEnd: string): BreedingLike {
  return { id, female_pet_id: "7", bred_start: bred, due_start: dueStart, due_end: dueEnd, gestation_days: 283, sire_name: id, status: "possible" };
}

function named(rows: TimelineRow[], name: string): TimelineRow | undefined {
  return rows.find((item) => item.name === name);
}

test("builds bands heat and ultrasound for a cow", () => {
  const hub = row("bull", "2026-01-01", "2026-10-05", "2026-10-15");
  const rows = storkTimelineRows(hub, null, { type: "Cattle" }, null, null, null, DEFAULT_STORK_LABELS);
  const band = named(rows, "Pregnancy");
  assert.ok(band);
  assert.equal(band.windowStart, startMillis("2026-01-01"));
  assert.equal(band.windowEnd, startMillis("2026-10-15"));
  assert.equal(band.icon, ICON_STORK);
  assert.equal(band.point, false);
  const due = named(rows, "Due window");
  assert.equal(due?.windowStart, startMillis("2026-10-05"));
  const heat = named(rows, "Return-to-heat watch");
  assert.equal(heat?.windowStart, startMillis("2026-01-19"));
  assert.equal(heat?.windowEnd, startMillis("2026-01-25"));
  assert.ok(named(rows, "Bred heat"));
  assert.ok(named(rows, "Ultrasound window"));
  assert.equal(named(rows, "Checks and readings"), undefined);
});

test("second breeding adds its due window", () => {
  const ai = row("ai", "2026-01-01", "2026-10-05", "2026-10-15");
  const bull = row("bull", "2026-01-22", "2026-10-26", "2026-11-05");
  const rows = storkTimelineRows(ai, [ai, bull], null, null, null, null, DEFAULT_STORK_LABELS);
  const other = named(rows, "Due if bull took");
  assert.ok(other);
  assert.equal(other.windowEnd, startMillis("2026-11-05"));
});

test("ended breeding has no watches and no bred date no rows", () => {
  const hub = row("a", "2026-01-01", "2026-10-05", "2026-10-15");
  hub.status = "delivered";
  const rows = storkTimelineRows(hub, null, { type: "Cattle" }, null, null, null, DEFAULT_STORK_LABELS);
  assert.equal(named(rows, "Return-to-heat watch"), undefined);
  assert.equal(named(rows, "Ultrasound window"), undefined);
  assert.equal(storkTimelineRows(row("b", "", "", ""), null, { type: "Cattle" }, null, null, null, DEFAULT_STORK_LABELS).length, 0);
});

test("appointments are points and marks share one sorted row", () => {
  const hub = row("a", "2026-01-01", "2026-10-05", "2026-10-15");
  const rows = storkTimelineRows(
    hub,
    null,
    null,
    [{ checked_on: "2026-02-10" }],
    [{ kind: "temperature", created_at: startMillis("2026-02-03") + 3_600_000 }],
    [{ id: "42", title: "Ultrasound: Bess", allDay: true, startMillis: startMillis("2026-02-05") }],
    DEFAULT_STORK_LABELS,
  );
  const appt = named(rows, "Ultrasound: Bess");
  assert.equal(appt?.point, true);
  assert.equal(appt?.planId, "42");
  assert.equal(appt?.layer, LAYER_EVENT);
  const marks = named(rows, "Checks and readings");
  assert.equal(marks?.strip, true);
  assert.equal(marks?.stamps.length, 2);
  assert.equal(marks?.stripIcons[0], ICON_TEMP);
  assert.equal(marks?.stripIcons[1], ICON_CHECK);
  assert.ok(marks && marks.stamps[0] < marks.stamps[1]);
});

test("every window carries its kind", () => {
  const hub = row("a", "2026-01-01", "2026-10-05", "2026-10-15");
  hub.bred_end = "2026-01-02";
  const other = row("b", "2026-01-20", "2026-10-25", "2026-11-04");
  const rows = storkTimelineRows(hub, [hub, other], null, null, null, null, DEFAULT_STORK_LABELS);
  let pregnancy = false;
  let due = false;
  let otherDue = false;
  let heat = false;
  for (const item of rows) {
    const kind = windowKind(item.itemId);
    pregnancy ||= kind === KIND_PREGNANCY;
    due ||= kind === KIND_DUE;
    heat ||= kind === KIND_HEAT;
    if (kind === KIND_OTHER_DUE) {
      otherDue = true;
      assert.equal(windowBreedingId(item.itemId), "b");
    }
    if (kind === KIND_HEAT) assert.equal(windowDays(item), 2);
    if (kind === KIND_DUE) assert.equal(windowDays(item), 11);
  }
  assert.ok(pregnancy && due && otherDue && heat);
});

test("kind parsing", () => {
  assert.equal(windowKind(""), "");
  assert.equal(windowKind("due"), "due");
  assert.equal(windowKind("other_due:x"), "other_due");
  assert.equal(windowBreedingId("due"), "");
});

const DAY = 86_400_000;
const T0 = startMillis("2026-01-01");

function window(fromDay: number, toDay: number): TimelineRow {
  const r = emptyRow();
  r.windowStart = T0 + fromDay * DAY;
  r.windowEnd = T0 + toDay * DAY;
  return r;
}

function point(day: number): TimelineRow {
  const r = window(day, day);
  r.point = true;
  return r;
}

test("non overlapping windows share a line", () => {
  const a = window(0, 2);
  const b = window(10, 20);
  const c = point(40);
  const rows = [a, b, c];
  assert.equal(pack(rows, 0), 1);
  assert.equal(a.slot, 0);
  assert.equal(b.slot, 0);
  assert.equal(c.slot, 0);
  assert.equal(slotCount(rows), 1);
});

test("only overlaps move down and later items fill gaps", () => {
  const band = window(0, 100);
  const early = window(5, 10);
  const overlap = window(8, 12);
  const late = window(50, 60);
  const rows = [band, early, overlap, late];
  assert.equal(pack(rows, 0), 3);
  assert.equal(band.slot, 0);
  assert.equal(early.slot, 1);
  assert.equal(overlap.slot, 2);
  assert.equal(late.slot, 1);
});

test("touching days overlap and gap keeps room", () => {
  const a = window(0, 2);
  const b = window(2, 4);
  pack([a, b], 0);
  assert.notEqual(a.slot, b.slot);
  const c = window(0, 2);
  const d = window(3, 4);
  pack([c, d], 0);
  assert.equal(c.slot, d.slot);
  pack([c, d], 3 * DAY);
  assert.notEqual(c.slot, d.slot);
});

test("strips and lanes keep their own line", () => {
  const strip = point(50);
  strip.strip = true;
  const a = window(0, 2);
  const b = point(80);
  const rows = [a, strip, b];
  assert.equal(pack(rows, 0), 2);
  assert.equal(a.slot, 0);
  assert.equal(strip.slot, 1);
  assert.equal(b.slot, 0);
});

test("unpacked rows use their list place", () => {
  const a = window(0, 2);
  const b = window(10, 12);
  const rows = [a, b];
  assert.equal(slotOf(a, 0), 0);
  assert.equal(slotOf(b, 1), 1);
  assert.equal(slotCount(rows), 2);
});

test("full timeline width stays the card width", () => {
  const card = 720;
  const now = Date.UTC(2026, 11, 6);
  const dayCount = Math.max(1, dayIndexOf(rangeStart(now), rangeEnd(now)) + 1);
  const once = timelineContentWidth(card, ZOOM_MONTH, dayCount);
  assert.equal(timelineContentWidth(card, ZOOM_MONTH, dayCount), once);
  assert.ok(once < 20_000, `content ${once} should stay on one card`);
  const blown = timelineFeedbackWidth(card, ZOOM_MONTH, dayCount, 4);
  assert.ok(blown > 33_000_000, `feedback ${blown} should show the old loop`);
  assert.ok(once < blown);
});

test("stork timeline packs heat beside the due window", () => {
  const hub = row("a", "2026-01-01", "2026-10-05", "2026-10-15");
  hub.status = "possible";
  const rows = storkTimelineRows(hub, null, null, null, null, null, DEFAULT_STORK_LABELS);
  const band = named(rows, "Pregnancy");
  const due = named(rows, "Due window");
  const heat = named(rows, "Bred heat");
  assert.equal(band?.slot, 0);
  assert.equal(due?.slot, heat?.slot);
  assert.equal(due?.slot, 1);
  assert.equal(slotCount(rows), 2);
});
