import assert from "node:assert/strict";
import test from "node:test";
import { dialNumbers, earlyLogQuestion, gardenAccess, gardenDialVisible, groupOffers, groupStorageKey, groupTodos, keptGroup, logCards, orderedTodos, sheetSearchable, todoDetail, todoInserts, todoIsMine, todoRowKey, type TodayTodo } from "./dashboard-today";

const me = "user-1";

function todo(patch: Partial<TodayTodo> = {}): TodayTodo {
  return {
    dialKey: "care",
    kind: "feed",
    name: "Morning hay",
    petId: "pet",
    petName: "Clover",
    plantingId: null,
    areaId: null,
    plantTypeId: null,
    areaPlantingIds: [],
    planId: "plan",
    eventId: null,
    location: "",
    slotDueAt: "2026-12-04T15:00:00Z",
    status: "due",
    done: false,
    counts: true,
    later: false,
    daysLeft: null,
    nextDueAt: null,
    lastDoneAt: null,
    logId: null,
    doneAt: null,
    openLogId: null,
    assigneeUserId: me,
    assigneeKidKeyId: null,
    canLog: true,
    reviewOnComplete: false,
    nav: "pet",
    ...patch,
  };
}

test("mine only keeps my assignee and every event, and drops unassigned", () => {
  const rows = [
    todo(),
    todo({ name: "Open", assigneeUserId: null }),
    todo({ dialKey: "events", name: "Vet", assigneeUserId: null, nav: "event", canLog: false }),
  ];
  assert.equal(todoIsMine(rows[0]!, me), true);
  assert.equal(todoIsMine(rows[1]!, me), false);
  assert.equal(todoIsMine(rows[2]!, me), true);
});

test("mine only recounts dials from the rows that count", () => {
  const board = {
    dials: [
      { key: "care" as const, label: "Care", done: 4, total: 4 },
      { key: "meds" as const, label: "Meds", done: 0, total: 0 },
      { key: "events" as const, label: "Events", done: 1, total: 1 },
      { key: "garden" as const, label: "Garden", done: 1, total: 1 },
    ],
    activePlantings: 2,
    todos: [
      todo({ done: true }),
      todo({ name: "Other", assigneeUserId: "other", done: false }),
      todo({ name: "Later", status: "coming_up", counts: false, done: false }),
    ],
  };
  const mine = dialNumbers(board, { mineOnly: true, userId: me, gardenUnlocked: false });
  assert.deepEqual(
    mine.map((dial) => [dial.key, dial.done, dial.total]),
    [
      ["care", 1, 1],
      ["meds", 0, 0],
      ["events", 0, 0],
    ],
  );
  const all = dialNumbers(board, { mineOnly: false, userId: me, gardenUnlocked: true });
  assert.equal(all.find((dial) => dial.key === "garden")?.total, 1);
  assert.equal(gardenDialVisible(false, 2), false);
  assert.equal(gardenDialVisible(true, 0), false);
});

test("a check writes the server slot time, and a garden area fans out", () => {
  const row = todo({ reviewOnComplete: true });
  const [written] = todoInserts(row, "given", "2026-12-04T16:00:00Z", ["id-1"]);
  assert.equal(written?.data.due_at, row.slotDueAt);
  assert.equal(written?.data.action, "given");
  assert.equal(written?.data.review_status, "pending");
  assert.equal(written?.review_status, "pending");
  const area = todo({
    dialKey: "garden",
    petId: null,
    planId: "plan",
    areaId: "area",
    areaPlantingIds: ["p1", "p2"],
    nav: "area",
  });
  assert.equal(todoInserts(area, "skipped", "2026-12-04T16:00:00Z", ["a", "b"]).length, 2);
  assert.equal(todoInserts(todo({ openLogId: "open" }), "given", "2026-12-04T16:00:00Z", ["x"]).length, 0);
  assert.equal(todoDetail(todo({ status: "overdue" })).includes("overdue"), false);
  assert.equal(
    todoDetail(todo({ status: "coming_up", nextDueAt: "2026-12-08T15:00:00Z" })).startsWith("Clover · due "),
    true,
  );
  assert.equal(
    earlyLogQuestion(todo({ status: "coming_up", lastDoneAt: "2026-12-01T15:00:00Z" }), new Date("2026-12-04T15:00:00Z")),
    "You did this 3 days ago. Log it again?",
  );
  assert.equal(
    earlyLogQuestion(todo({ status: "coming_up", lastDoneAt: "2026-12-03T15:00:00Z" }), new Date("2026-12-04T15:00:00Z")),
    "You did this 1 day ago. Log it again?",
  );
  const first = todo({ planId: "a", openLogId: "open-a" });
  const second = todo({ planId: "b", openLogId: "open-b", name: "Evening hay" });
  assert.notEqual(todoRowKey(first), todoRowKey(second));
  assert.equal(todoRowKey(first), todoRowKey({ ...first, name: "Renamed" }));
  assert.equal(groupTodos([todo(), todo({ kind: "water", name: "Trough" })], "kind").map((group) => group.title).join(","), "Feed,Water");
  assert.equal(todoIsMine(todo({ assigneeUserId: "head", assigneeKidKeyId: "kid" }), { userId: "head", kidKeyId: "kid" }), true);
  assert.equal(todoIsMine(todo({ assigneeUserId: "head", assigneeKidKeyId: "other" }), { userId: "head", kidKeyId: "kid" }), false);
  assert.equal(todoIsMine(todo({ assigneeUserId: null, assigneeKidKeyId: "kid" }), { userId: "head" }), false);
  const sheet = orderedTodos(
    [
      todo({ name: "Later", slotDueAt: "2026-12-04T20:00:00Z", petName: "Z" }),
      todo({ name: "Late", status: "overdue", slotDueAt: "2026-12-04T08:00:00Z", petName: "A" }),
      todo({ name: "Done", status: "done", done: true }),
      todo({ name: "Soon", status: "coming_up", counts: false }),
    ],
    "care",
  );
  assert.deepEqual(sheet.map((row) => row.name), ["Late", "Later", "Soon"]);
  assert.equal(gardenAccess("free", ["feature_garden"]), true);
  assert.equal(gardenAccess("free", ["garden"]), false);
  assert.equal(gardenAccess("family", []), true);
  assert.equal(gardenAccess("plus", []), true);
  assert.equal(gardenAccess("free", []), false);
  const cards = logCards([todo({ logId: "log", doneAt: "2026-12-04T16:00:00Z", done: true })]);
  assert.equal(cards[0]?.title, "Morning hay");
});

test("group by offers and search follow the app list rules", () => {
  const one = [todo()];
  assert.deepEqual(groupOffers(one), ["none", "status"]);
  const mixed = [
    todo(),
    todo({
      kind: "water",
      location: "Barn",
      areaId: "barn",
      slotDueAt: "2026-12-04T18:30:00Z",
    }),
  ];
  assert.deepEqual(groupOffers(mixed), ["none", "status", "time", "area", "kind"]);
  assert.equal(keptGroup("kind", groupOffers(one)), "none");
  assert.equal(keptGroup("kind", groupOffers(mixed)), "kind");
  assert.equal(keptGroup(null, groupOffers(mixed)), "none");
  assert.equal(groupStorageKey("care"), "mff-group-todo_care");
  assert.equal(sheetSearchable(3), false);
  assert.equal(sheetSearchable(30), false);
  assert.equal(sheetSearchable(31), true);
  assert.equal(groupTodos(mixed, "area").map((group) => group.title).join(","), "No area,Barn");
});
