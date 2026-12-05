import assert from "node:assert/strict";
import test from "node:test";
import { missedLogId, reviewOnComplete } from "./care-log";
import { todayLogCards, type LogHit } from "./dashboard";
import { countsAsDone, planIsMine } from "./today-board";
import { isOverdue, rollUps, sheetOrder } from "./todo-sheet";
import type { CareCheckRow } from "./dashboard";

test("done is given or skipped and not a redo", () => {
  assert.equal(countsAsDone("given"), true);
  assert.equal(countsAsDone("skipped"), true);
  assert.equal(countsAsDone("given", "redo"), false);
  assert.equal(countsAsDone("missed"), false);
  assert.equal(countsAsDone(""), false);
});

test("unassigned care is mine, and a kid key counts", () => {
  assert.equal(planIsMine({}, "me"), true);
  assert.equal(planIsMine({ assigneeId: "other" }, "me"), false);
  assert.equal(planIsMine({ kidKeyId: "key" }, "key"), true);
});

test("a kid's assigned chore is pending review", () => {
  assert.equal(reviewOnComplete({ assigneeId: "kid" }, { isChild: true }), "pending");
  assert.equal(reviewOnComplete({ assigneeId: "kid" }, { isChild: false }), null);
  assert.equal(reviewOnComplete({}, { isChild: true }), null);
});

test("a missed slot is updated instead of inserted", () => {
  assert.equal(
    missedLogId([{ id: "old", planId: "p", dueAt: "due", action: "missed" }], "p", "due"),
    "old",
  );
  assert.equal(missedLogId([{ id: "old", planId: "p", dueAt: "due", action: "given" }], "p", "due"), null);
});

test("the sheet puts overdue first and rolls up the same task", () => {
  const now = new Date("2026-12-04T18:00:00Z");
  const rows: CareCheckRow[] = [
    row("later", "2026-12-04T20:00:00Z", "Hay"),
    row("late", "2026-12-04T08:00:00Z", "Hay"),
    row("other", "2026-12-04T08:00:00Z", "Hay", "pet-2"),
  ];
  assert.equal(isOverdue(rows[1]!, now), true);
  assert.equal(sheetOrder(rows, now, true)[0]?.key, "late");
  const groups = rollUps(rows);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]?.rows.length, 3);
});

test("today's logs collapse a batch and name the pet", () => {
  const logs: LogHit[] = [
    hit("a", "batch", "Fed"),
    hit("b", "batch", "Fed"),
    hit("c", null, "Walk"),
  ];
  const cards = todayLogCards(logs, new Map([["pet", "Clover"]]), new Set(["pet"]));
  assert.equal(cards.some((card) => card.title === "2 animals"), true);
  assert.match(cards.find((card) => card.id === "c")?.detail ?? "", /^Clover · /);
  const own = todayLogCards(
    [{ ...hit("me", null, "Hay"), author: "Jamie Rivers", authorUserId: "user-1" }],
    new Map([["pet", "Willow"]]),
    new Set(["pet"]),
    "user-1",
  );
  assert.match(own[0]?.detail ?? "", /by You$/);
  assert.equal(own[0]?.icon, "feed");
});

function row(key: string, dueAt: string, title: string, petId = "pet"): CareCheckRow {
  return { key, planId: key, petId, kind: "feed", title, detail: petId, dueAt, slots: 1, doneIds: [] };
}

function hit(id: string, batchId: string | null, body: string): LogHit {
  return {
    id,
    petId: "pet",
    kind: "feed",
    body,
    at: "2026-12-04T15:00:00Z",
    planId: "p",
    action: "given",
    icon: "feed",
    batchId,
  };
}
