import assert from "node:assert/strict";
import test from "node:test";
import { placeSelectMenu } from "./select-menu";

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
