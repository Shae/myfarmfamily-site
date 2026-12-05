import assert from "node:assert/strict";
import test from "node:test";
import { undoDeleteIds, type NearbyLog } from "./today-writes";
import type { TodayTodo } from "./dashboard-today";

function area(patch: Partial<TodayTodo> = {}): TodayTodo {
  return {
    dialKey: "garden",
    kind: "water",
    name: "Water the bed",
    petId: null,
    petName: "Tomatoes",
    plantingId: null,
    areaId: "bed",
    plantTypeId: null,
    areaPlantingIds: ["p1", "p2"],
    planId: "plan",
    eventId: null,
    location: "",
    slotDueAt: "2026-12-04T15:00:00Z",
    status: "done",
    done: true,
    counts: true,
    later: false,
    daysLeft: null,
    nextDueAt: null,
    lastDoneAt: null,
    logId: "mine",
    doneAt: "2026-12-04T16:00:00Z",
    openLogId: null,
    assigneeUserId: "me",
    assigneeKidKeyId: null,
    canLog: true,
    reviewOnComplete: false,
    nav: "area",
    ...patch,
  };
}

const nearby: NearbyLog[] = [
  { id: "sitter", authorUserId: "sitter", happenedAt: "2026-12-04T16:00:00Z", dueAt: "2026-12-04T15:00:00Z" },
  { id: "earlier", authorUserId: "me", happenedAt: "2026-12-03T16:00:00Z", dueAt: "2026-12-04T15:00:00Z" },
  { id: "second", authorUserId: "me", happenedAt: "2026-12-04T18:00:00Z", dueAt: "2026-12-04T15:00:00Z" },
];

test("an area undo after reload does not delete another person's log", () => {
  const ids = undoDeleteIds(area(), null, nearby);
  assert.equal(ids, null);
  const partial = undoDeleteIds(area(), { ids: ["mine"] }, nearby);
  assert.equal(partial, null);
});

test("a missing slot time does not delete area logs", () => {
  const ids = undoDeleteIds(area({ slotDueAt: null }), { ids: ["a", "b"] }, nearby);
  assert.equal(ids, null);
  assert.equal(undoDeleteIds(area({ slotDueAt: null }), null, nearby), null);
});

test("a complete area check-off undoes only the ids from this session", () => {
  const ids = undoDeleteIds(area(), { ids: ["a", "b"] }, nearby);
  assert.deepEqual(ids, ["a", "b"]);
});
