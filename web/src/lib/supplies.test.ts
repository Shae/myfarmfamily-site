import assert from "node:assert/strict";
import test from "node:test";
import { myFarm } from "./key-session";
import { suppliesUnlocked, suppliesWriteAllowed, supplyMatches } from "./supplies";

test("supplies unlock from the pack or a plan that includes unlocks", () => {
  assert.equal(suppliesUnlocked({ productIds: [], unlockAll: false }), false);
  assert.equal(suppliesUnlocked({ productIds: ["feature_supplies"], unlockAll: false }), true);
  assert.equal(suppliesUnlocked({ productIds: [], unlockAll: true }), true);
});

test("supply filters match All/Out/Low and kind", () => {
  const feed = { category: "food", amount: 2, lowValue: 5, name: "Layer feed" };
  const out = { category: "medicine", amount: 0, lowValue: 1, name: "Dewormer" };
  assert.equal(supplyMatches(feed, "low", [], ""), true);
  assert.equal(supplyMatches(feed, "out", [], ""), false);
  assert.equal(supplyMatches(out, "out", ["medicine"], ""), true);
  assert.equal(supplyMatches(feed, "all", ["medicine"], ""), false);
  assert.equal(supplyMatches(feed, "all", [], "layer"), true);
});

test("view-only keys cannot write supplies", () => {
  const sitter = { ...myFarm("u", "Alex", "", "u"), contractId: "k1", kind: "sitter" };
  assert.equal(suppliesWriteAllowed({ preview: false, kidRestricted: false, key: sitter }), false);
  assert.equal(suppliesWriteAllowed({ preview: false, kidRestricted: false, key: myFarm("u", "Me", "", "u") }), true);
});
