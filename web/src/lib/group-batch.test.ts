import assert from "node:assert/strict";
import test from "node:test";
import {
  CARD_ROWS,
  countMembers,
  groupSummary,
  dueEnd,
  dueStart,
  exposureEnd,
  exposureStart,
  groupLine,
  groupSize,
  indexOf,
  isGroup,
  members,
  seeAllCount,
  sire,
  step,
  topEntries,
  type ListEntry,
} from "./group-batch";
import type { BreedingLike } from "./stork-watch";

function row(id: string, female: string, name: string, status: string): BreedingLike {
  return {
    id,
    female_pet_id: female,
    female_name: name,
    status,
    batch_id: "batch-1",
    batch_label: "3",
    sire_name: "Max",
    bred_start: "2026-05-01",
    bred_end: "2026-06-15",
    due_start: "2026-10-01",
    due_end: "2026-11-10",
  };
}

function batch(): BreedingLike[] {
  const rows = [row("c", "3", "Clover", "possible"), row("a", "1", "Annie", "confirmed"), row("b", "2", "Bella", "lost")];
  const other = row("x", "9", "Zed", "possible");
  other.batch_id = "batch-2";
  rows.push(other);
  return rows;
}

function ofBatch(rows: BreedingLike[]): BreedingLike[] {
  return members(rows, "batch-1", (r) => String(r.female_name ?? ""));
}

test("members are the batch rows in name order", () => {
  const m = ofBatch(batch());
  assert.equal(m.length, 3);
  assert.equal(m[0].id, "a");
  assert.equal(m[1].id, "b");
  assert.equal(m[2].id, "c");
});

test("deleted rows and blank batch are left out", () => {
  const rows = batch();
  rows[0].deleted_at = "2026-01-01";
  assert.equal(ofBatch(rows).length, 2);
  assert.equal(members(rows, "", (r) => String(r.female_name ?? "")).length, 0);
  assert.equal(isGroup(rows[1]), true);
  assert.equal(isGroup({ id: "z" }), false);
  assert.equal(groupSize(rows[1]), 3);
  assert.equal(groupSize({ id: "z" }), 0);
});

test("counts each female's own status", () => {
  const rows = batch();
  rows.push(row("d", "4", "Dot", "delivered"));
  const c = countMembers(ofBatch(rows));
  assert.equal(c.pregnant, 1);
  assert.equal(c.open, 1);
  assert.equal(c.waiting, 1);
  assert.equal(c.delivered, 1);
  assert.equal(groupSummary(c), "1 pregnant · 1 open · 1 delivered · 1 waiting");
  assert.equal(groupSummary({ waiting: 2, pregnant: 0, open: 0, delivered: 0 }), "2 waiting");
});

test("step moves between females without wrapping", () => {
  const m = ofBatch(batch());
  assert.equal(step(m, "a", 1)?.id, "b");
  assert.equal(step(m, "b", -1)?.id, "a");
  assert.equal(step(m, "a", -1), null);
  assert.equal(step(m, "c", 1), null);
  assert.equal(step(m, "nope", 1), null);
  assert.equal(indexOf(m, "c"), 2);
});

test("exposure and due span the whole group", () => {
  const rows = batch();
  rows[0].due_start = "2026-09-20";
  rows[1].due_end = "2026-12-01";
  rows[2].bred_start = "2026-04-20";
  const m = ofBatch(rows);
  assert.equal(exposureStart(m), "2026-04-20");
  assert.equal(exposureEnd(m), "2026-06-15");
  assert.equal(dueStart(m), "2026-09-20");
  assert.equal(dueEnd(m), "2026-12-01");
  assert.equal(sire(m), "Max");
  rows[1].bred_end = "";
  assert.equal(exposureEnd(ofBatch(rows)), "");
  assert.equal(groupLine(m, m[0]), "Part of group with Max (3)");
  const nosire = m.map((item) => ({ ...item, sire_name: "" }));
  assert.equal(groupLine(nosire, nosire[0]), "Part of a group of 3");
});

test("card cap is five and See all names the count", () => {
  assert.equal(CARD_ROWS, 5);
  assert.equal(seeAllCount(12), "See all (12)");
  const now = Date.parse("2026-06-01T00:00:00Z");
  const entries: ListEntry[] = [
    { id: "1", title: "old done", dueMillis: now - 20 * 86_400_000, done: true },
    { id: "2", title: "new done", dueMillis: now - 2 * 86_400_000, done: true },
    { id: "3", title: "later", dueMillis: now + 10 * 86_400_000 },
    { id: "4", title: "soon", dueMillis: now + 86_400_000 },
    { id: "5", title: "now", dueMillis: now + 3_600_000 },
    { id: "6", title: "overdue", dueMillis: now - 86_400_000, overdue: true },
  ];
  const top = topEntries(entries, 5, now);
  assert.equal(top.length, 5);
  assert.equal(top[0].id, "6");
  assert.equal(top[4].title, "new done");
});
