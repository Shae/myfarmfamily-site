import assert from "node:assert/strict";
import test from "node:test";
import { capToStock, defaultMode, MODE_FREE, MODE_STOCK } from "./season-need";

test("use what I have caps to stock", () => {
  const lots = [{ form: "seeds", qtyOnHand: 4 }];
  assert.equal(defaultMode(lots, "direct_sow"), MODE_STOCK);
  assert.equal(capToStock(10, lots, "direct_sow"), 4);
  assert.equal(capToStock(2, lots, "direct_sow"), 2);
});

test("no stock defaults to plan freely", () => {
  assert.equal(defaultMode([], "direct_sow"), MODE_FREE);
  assert.equal(capToStock(5, [], "direct_sow"), 0);
});

test("untracked stock does not cap", () => {
  const lots = [{ form: "seeds", qtyOnHand: null }];
  assert.equal(defaultMode(lots, "direct_sow"), MODE_STOCK);
  assert.equal(capToStock(8, lots, "direct_sow"), 8);
});

test("starts use start lots", () => {
  const lots = [{ form: "starts", qtyOnHand: 1 }];
  assert.equal(capToStock(4, lots, "bought_start"), 1);
});
