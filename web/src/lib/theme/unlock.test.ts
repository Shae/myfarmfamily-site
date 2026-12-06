import assert from "node:assert/strict";
import test from "node:test";
import { lookUnlocked } from "./unlock";

test("free looks and owned looks open, and a locked look stays closed", () => {
  assert.equal(lookUnlocked("jungle", true, { productIds: [], plan: "free" }), true);
  assert.equal(lookUnlocked("harvest", false, { productIds: [], plan: "free" }), false);
  assert.equal(lookUnlocked("harvest", false, { productIds: [], plan: "cloud" }), false);
  assert.equal(lookUnlocked("harvest", false, { productIds: ["theme_harvest"], plan: "free" }), true);
  assert.equal(lookUnlocked("harvest", false, { productIds: [], plan: "plus" }), true);
  assert.equal(lookUnlocked("harvest", false, { productIds: [], plan: "pro" }), true);
  assert.equal(lookUnlocked("crazy_cat_lady", false, { productIds: [], plan: "pro" }), false);
  assert.equal(lookUnlocked("crazy_cat_lady", false, { productIds: ["crazy_cat_lady"], plan: "free" }), true);
  assert.equal(lookUnlocked("custom:abc", false, { productIds: [], plan: "free" }), true);
});
