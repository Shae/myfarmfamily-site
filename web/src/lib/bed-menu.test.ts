import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { bedOverflowItems } from "./bed-menu";

test("bed overflow rows are Move Shape, Mark planted, and Save layout as", () => {
  const rows = bedOverflowItems({ canEdit: true, plantCount: 2 });
  assert.deepEqual(rows.map((row) => row.label), ["Move Shape", "Mark planted", "Save layout as"]);
  assert.equal(rows.every((row) => !row.disabled), true);
  const empty = bedOverflowItems({ canEdit: true, plantCount: 0 });
  assert.equal(empty.find((row) => row.id === "mark-planted")?.disabled, true);
  assert.equal(empty.find((row) => row.id === "move-shape")?.disabled, false);
  const locked = bedOverflowItems({ canEdit: false, plantCount: 3 });
  assert.equal(locked.every((row) => row.disabled), true);
});

test("the designer toolbar keeps Plants and puts the rest in the overflow menu", () => {
  const source = readFileSync(new URL("../components/BedDesigner.tsx", import.meta.url), "utf8");
  assert.match(source, /aria-label="More options"/);
  assert.match(source, /className="mini-menu"/);
  assert.match(source, /bedOverflowItems\(/);
  assert.match(source, /Plants \(/);
  assert.match(source, /Draw the bed/);
  assert.doesNotMatch(source, /Draw bed shape/);
  assert.doesNotMatch(source, /title="More"/);
});
