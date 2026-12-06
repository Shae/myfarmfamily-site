import assert from "node:assert/strict";
import test from "node:test";
import {
  availableGroupModes,
  BY_KIND,
  BY_NONE,
  BY_STATUS,
  filterEntries,
  groupModeLabel,
  groupRows,
  offers,
  SEARCH_MIN,
  searchable,
  type ListEntry,
} from "./list-groups";

function item(id: string, extra: Partial<ListEntry> = {}): ListEntry {
  return { id, title: extra.title ?? id, ...extra };
}

test("search shows after SEARCH_MIN and matches title, sub, kind", () => {
  assert.equal(SEARCH_MIN, 30);
  assert.equal(searchable(30), false);
  assert.equal(searchable(31), true);
  const rows = [item("a", { title: "Ultrasound", kind: "Check" }), item("b", { sub: "Daisy", kind: "Temp" })];
  assert.equal(filterEntries(rows, "ultra").map((e) => e.id).join(), "a");
  assert.equal(filterEntries(rows, "daisy").map((e) => e.id).join(), "b");
  assert.equal(filterEntries(rows, "temp").map((e) => e.id).join(), "b");
  assert.equal(filterEntries(rows, "  ").length, 2);
});

test("group by none is flat; kind and status add headers", () => {
  const now = Date.parse("2026-06-01T12:00:00");
  const rows = [
    item("1", { title: "Temp", kind: "Temperature", done: true, dueMillis: now }),
    item("2", { title: "Prog", kind: "Progesterone", done: true, dueMillis: now }),
    item("3", { title: "Soon", kind: "Temperature", dueMillis: now + 86_400_000 }),
  ];
  const labels = {
    overdue: "Overdue",
    now: "Due now",
    later: "Later",
    undated: "Other",
    done: "Past",
    noArea: "No area",
    noKind: "Other",
    noTime: "No time",
  };
  const flat = groupRows(rows, BY_NONE, "", true, labels, now);
  assert.equal(flat.every((row) => row.type === "entry"), true);
  assert.equal(flat.length, 3);

  const byKind = groupRows(rows, BY_KIND, "", true, labels, now);
  const kindHeads = byKind.filter((row) => row.type === "header");
  assert.equal(kindHeads.length, 2);

  const byStatus = groupRows(rows, BY_STATUS, "", false, labels, now);
  const doneHead = byStatus.find((row) => row.type === "header" && row.label === "Past");
  assert.equal(doneHead?.type === "header" && doneHead.folded, true);
  assert.equal(byStatus.filter((row) => row.type === "entry").length, 1);
});

test("Group by is offered only when the host is not BY_NONE", () => {
  const mixed: ListEntry[] = [item("a", { kind: "Temp" }), item("b", { kind: "Check" })];
  assert.deepEqual(availableGroupModes(mixed, false), []);
  const modes = availableGroupModes(mixed, true);
  assert.equal(modes.includes(BY_NONE), true);
  assert.equal(modes.includes(BY_STATUS), true);
  assert.equal(modes.includes(BY_KIND), true);
  assert.equal(offers(mixed, BY_KIND), true);
  assert.equal(offers([item("a", { kind: "Temp" }), item("b", { kind: "Temp" })], BY_KIND), false);
  assert.equal(groupModeLabel(BY_NONE), "No grouping");
  assert.equal(groupModeLabel(BY_KIND), "Kind");
});
