import assert from "node:assert/strict";
import test from "node:test";
import { bedTintIndex, colorAt, parseCssColor, swatches, toHex } from "./bed-tint";

const LEAF = 0x2e7d32;
const CARD = 0xfbf8f0;
const MARK = "#134636";

test("bed_tint is a palette index, not a packed colour", () => {
  assert.equal(bedTintIndex(3), 3);
  assert.equal(bedTintIndex("3"), 3);
  assert.equal(bedTintIndex(0), 0);
  assert.equal(bedTintIndex(63), 63);
  assert.equal(bedTintIndex(-1), null);
  assert.equal(bedTintIndex(64), null);
  assert.equal(bedTintIndex(3.5), null);
  assert.equal(bedTintIndex("#000003"), null);
  assert.equal(bedTintIndex(null), null);
  const packed = `#${(3 >>> 0 & 0xffffff).toString(16).padStart(6, "0")}`;
  assert.equal(packed, "#000003");
  const palette = swatches(LEAF, CARD);
  assert.equal(palette.length, 64);
  const icon = colorAt(palette, 3, MARK);
  assert.notEqual(icon, "#000003");
  assert.equal(icon, palette[3]);
  assert.match(icon, /^#[0-9a-f]{6}$/);
  assert.equal(colorAt(palette, null, MARK), MARK);
  assert.equal(colorAt(palette, 64, MARK), MARK);
  assert.equal(colorAt(palette, -1, MARK), MARK);
});

test("swatches follow the leaf hue and stay off black", () => {
  const palette = swatches(parseCssColor("#2e7d32") ?? 0, parseCssColor("#fbf8f0") ?? 0);
  assert.equal(toHex(LEAF), "#2e7d32");
  assert.notEqual(palette[0], palette[3]);
  for (const hex of palette) assert.notEqual(hex, "#000000");
});
