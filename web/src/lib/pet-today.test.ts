import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPetToday,
  defaultIfMissed,
  fillCounts,
  firstOpenSlot,
  ifMissedRule,
  longInterval,
  overdueLabel,
  streakLabel,
  todayHeaderText,
  type PetTodayLog,
  type PetTodayPlan,
} from "./pet-today";

const TZ = "UTC";

function day(stamp: string): Date {
  return new Date(stamp);
}

function plan(partial: Partial<PetTodayPlan> & Pick<PetTodayPlan, "id" | "kind">): PetTodayPlan {
  return {
    title: partial.title ?? partial.kind,
    hour: partial.hour ?? 7,
    minute: partial.minute ?? 0,
    timed: partial.timed,
    repeat: partial.repeat ?? "daily",
    interval: partial.interval ?? 1,
    weekdays: partial.weekdays ?? 0,
    until: partial.until ?? null,
    start: partial.start ?? day("2026-01-01T00:00:00.000Z"),
    timesPerPeriod: partial.timesPerPeriod ?? 1,
    ifMissed: partial.ifMissed,
    ...partial,
  };
}

function log(partial: Partial<PetTodayLog> & Pick<PetTodayLog, "id" | "planId" | "at">): PetTodayLog {
  return {
    kind: partial.kind ?? "feed",
    action: partial.action ?? "given",
    ...partial,
  };
}

test("ifMissed defaults: meds missed, feed/water skip, long interval still", () => {
  assert.equal(defaultIfMissed("med", "daily", 1), "missed");
  assert.equal(defaultIfMissed("feed", "daily", 1), "skip");
  assert.equal(defaultIfMissed("water", "daily", 1), "skip");
  assert.equal(defaultIfMissed("walk", "weekly", 1), "still");
  assert.equal(defaultIfMissed("walk", "daily", 3), "still");
  assert.equal(longInterval("daily", 1), false);
  assert.equal(longInterval("daily", 2), true);
  assert.equal(ifMissedRule(plan({ id: "1", kind: "walk", ifMissed: "skip", repeat: "weekly" })), "skip");
});

test("today header text and streak pill copy", () => {
  assert.equal(todayHeaderText(0, 0), "Nothing due today");
  assert.equal(todayHeaderText(2, 5), "2 of 5 done");
  assert.equal(streakLabel(0), "");
  assert.equal(streakLabel(4), "4 day streak");
  assert.equal(overdueLabel(3, "2026-12-01T07:00:00.000Z", TZ), "Overdue by 3 days");
  assert.equal(overdueLabel(1, "2026-12-03T07:00:00.000Z", TZ), "Overdue by 1 day");
  assert.match(overdueLabel(0, "2026-12-04T07:00:00.000Z", TZ), /^Overdue/);
});

test("untimed plans open timesPerPeriod checks filled in log order", () => {
  const now = day("2026-12-04T15:00:00.000Z");
  const board = buildPetToday(
    [plan({ id: "water", kind: "water", hour: -1, timed: false, timesPerPeriod: 3 })],
    [
      log({ id: "a", planId: "water", at: day("2026-12-04T08:00:00.000Z"), kind: "water" }),
      log({ id: "b", planId: "water", at: day("2026-12-04T09:00:00.000Z"), kind: "water" }),
    ],
    now,
    TZ,
  );
  assert.equal(board.total, 3);
  assert.equal(board.done, 2);
  assert.equal(board.rows[0]?.slots.length, 3);
  assert.equal(board.rows[0]?.slots[0]?.done, true);
  assert.equal(board.rows[0]?.slots[1]?.done, true);
  assert.equal(board.rows[0]?.slots[2]?.done, false);
  assert.equal(board.rows[0]?.slots[0]?.overdue, false);
  assert.deepEqual(fillCounts(5, 3), [1, 1, 3]);
});

test("timed slot is overdue after due time and not overdue before", () => {
  const feed = plan({ id: "feed", kind: "feed", hour: 7, minute: 0 });
  const late = buildPetToday([feed], [], day("2026-12-04T15:00:00.000Z"), TZ);
  assert.equal(late.rows[0]?.slots[0]?.overdue, true);
  assert.equal(late.done, 0);
  const early = buildPetToday([feed], [], day("2026-12-04T06:00:00.000Z"), TZ);
  assert.equal(early.rows[0]?.slots[0]?.overdue, false);
  const done = buildPetToday(
    [feed],
    [log({ id: "g", planId: "feed", at: day("2026-12-04T07:05:00.000Z") })],
    day("2026-12-04T15:00:00.000Z"),
    TZ,
  );
  assert.equal(done.rows[0]?.slots[0]?.done, true);
  assert.equal(done.rows[0]?.slots[0]?.overdue, false);
  assert.equal(done.rows[0]?.slots[0]?.logId, "g");
});

test("long-interval still carries overdue N days; skip does not", () => {
  const weekly = plan({
    id: "worm",
    kind: "walk",
    hour: 9,
    repeat: "weekly",
    interval: 1,
    weekdays: 1,
    ifMissed: "still",
    start: day("2026-11-02T09:00:00.000Z"),
  });
  const friday = day("2026-12-04T15:00:00.000Z");
  const board = buildPetToday([weekly], [], friday, TZ);
  const slot = board.rows[0]?.slots[0];
  assert.ok(slot);
  assert.equal(slot.overdue, true);
  assert.ok((slot.overdueDays ?? 0) >= 1);
  const skipped = buildPetToday([{ ...weekly, ifMissed: "skip" }], [], friday, TZ);
  assert.equal(skipped.rows.some((row) => row.slots.some((item) => item.overdueDays > 0)), false);
});

test("streak counts consecutive all-done days and ignores empty days", () => {
  const feed = plan({ id: "feed", kind: "feed", hour: 7 });
  const logs: PetTodayLog[] = [
    log({ id: "1", planId: "feed", at: day("2026-12-04T07:10:00.000Z") }),
    log({ id: "2", planId: "feed", at: day("2026-12-03T07:10:00.000Z") }),
    log({ id: "3", planId: "feed", at: day("2026-12-02T07:10:00.000Z") }),
  ];
  const board = buildPetToday([feed], logs, day("2026-12-04T15:00:00.000Z"), TZ);
  assert.equal(board.streak, 3);
  const broken = buildPetToday(
    [feed],
    [log({ id: "1", planId: "feed", at: day("2026-12-04T07:10:00.000Z") }), log({ id: "3", planId: "feed", at: day("2026-12-02T07:10:00.000Z") })],
    day("2026-12-04T15:00:00.000Z"),
    TZ,
  );
  assert.equal(broken.streak, 1);
});

test("missedLogId is attached when a missed row matches the due slot", () => {
  const feed = plan({ id: "feed", kind: "feed", hour: 7, minute: 0 });
  const due = "2026-12-04T07:00:00.000Z";
  const board = buildPetToday(
    [feed],
    [log({ id: "miss", planId: "feed", at: day(due), action: "missed", dueAt: due })],
    day("2026-12-04T15:00:00.000Z"),
    TZ,
  );
  assert.equal(board.rows[0]?.slots[0]?.missedLogId, "miss");
  assert.equal(board.rows[0]?.slots[0]?.done, false);
});

test("firstOpenSlot returns the earliest empty check for a kind", () => {
  const now = day("2026-12-04T15:00:00.000Z");
  const board = buildPetToday(
    [plan({ id: "water", kind: "water", hour: -1, timed: false, timesPerPeriod: 2 })],
    [log({ id: "a", planId: "water", at: day("2026-12-04T08:00:00.000Z"), kind: "water" })],
    now,
    TZ,
  );
  const open = firstOpenSlot(board, "water");
  assert.equal(open?.done, false);
  assert.equal(firstOpenSlot(board, "feed"), null);
});
