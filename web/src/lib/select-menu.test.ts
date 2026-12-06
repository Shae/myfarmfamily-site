import assert from "node:assert/strict";
import test from "node:test";
import { placeSelectMenu, selectMenuSize } from "./select-menu";

test("a short list opens under the field", () => {
  const box = placeSelectMenu({ fieldTop: 100, fieldBottom: 148, viewportHeight: 800, itemCount: 4 });
  assert.equal(box.placement, "below");
  assert.equal(box.top, 152);
  assert.equal(box.maxHeight, 4 * 40 + 8);
});

test("a long list flips above the field and scrolls inside a max height", () => {
  const box = placeSelectMenu({ fieldTop: 360, fieldBottom: 400, viewportHeight: 420, itemCount: 40 });
  assert.equal(box.placement, "above");
  assert.ok(box.maxHeight < 40 * 40);
  assert.ok(box.maxHeight >= 80);
  assert.ok(box.top >= 8);
  assert.ok(box.top + box.maxHeight <= 360);
});

test("the menu grows to the longest option and caps at 16px viewport margins", () => {
  const areas = selectMenuSize({
    fieldLeft: 24,
    fieldWidth: 193,
    optionWidths: [160, 210, 248],
    viewportWidth: 1440,
  });
  assert.equal(areas.width, 248);
  assert.equal(areas.left, 24);
  assert.equal(areas.capped, false);
  const anchor = selectMenuSize({ fieldLeft: 24, fieldWidth: 193, optionWidths: [80], viewportWidth: 800 });
  assert.equal(anchor.width, 193);
  assert.equal(anchor.capped, false);
  const capped = selectMenuSize({ fieldLeft: 40, fieldWidth: 193, optionWidths: [900], viewportWidth: 400 });
  assert.equal(capped.width, 400 - 32);
  assert.equal(capped.capped, true);
  assert.ok(capped.left >= 16);
  assert.ok(capped.left + capped.width <= 400 - 16);
  const shifted = selectMenuSize({ fieldLeft: 700, fieldWidth: 120, optionWidths: [280], viewportWidth: 800 });
  assert.equal(shifted.width, 280);
  assert.equal(shifted.capped, false);
  assert.ok(shifted.left + shifted.width <= 800 - 16);
});
