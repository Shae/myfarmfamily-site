import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dialAddLabel, kidSessionRestricted, showDialAdd, showLogMany } from "./dial-sheet";

test("care shows log-many and add, and the other dials follow canCreate", () => {
  assert.equal(showLogMany("care", false), true);
  assert.equal(showLogMany("meds", false), false);
  assert.equal(showLogMany("events", false), false);
  assert.equal(showLogMany("garden", false), false);
  assert.equal(showDialAdd("care", false), true);
  assert.equal(showDialAdd("meds", false), true);
  assert.equal(showDialAdd("events", false), true);
  assert.equal(showDialAdd("garden", false), false);
  assert.equal(dialAddLabel("care"), "Add care for Today");
  assert.equal(dialAddLabel("meds"), "Add medication");
  assert.equal(dialAddLabel("events"), "Add appointment");
});

test("a restricted kid keeps log-many and add hidden", () => {
  const kid = { is_child: true, is_staff: false };
  assert.equal(kidSessionRestricted(kid, { can_manage: false }), true);
  assert.equal(kidSessionRestricted({ is_child: false }, { can_manage: false }), false);
  assert.equal(kidSessionRestricted(kid, { can_manage: true }), false);
  assert.equal(kidSessionRestricted({ is_child: true, is_staff: true }, { can_manage: false }), false);
  assert.equal(showLogMany("care", true), false);
  assert.equal(showDialAdd("care", true), false);
  assert.equal(showDialAdd("meds", true), false);
  assert.equal(showDialAdd("events", true), false);
});

test("the popup scrim fades on its own layer, and the sheet stays opaque", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const backdrop = css.slice(css.indexOf(".mff-sheet-backdrop,"), css.indexOf(".mff-sheet-scrim"));
  assert.equal(backdrop.includes("opacity"), false);
  assert.match(css, /--mff-scrim:\s*color-mix\(in srgb, var\(--mff-ink\)/);
  assert.match(css, /\.mff-sheet-scrim[\s\S]*background:\s*var\(--mff-scrim\)/);
  assert.match(css, /background:\s*var\(--mff-sheet\);/);
  assert.match(css, /width:\s*min\(560px, calc\(100vw - 48px\)\);/);
});
