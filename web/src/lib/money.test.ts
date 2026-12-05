import assert from "node:assert/strict";
import test from "node:test";
import { matchesScope, saleUnpaid } from "./money";

test("money scope and unpaid filters", () => {
  assert.equal(matchesScope("farm", "all"), true);
  assert.equal(matchesScope("personal", "farm"), false);
  assert.equal(matchesScope("mixed", "mixed"), true);
  assert.equal(saleUnpaid("unpaid"), true);
  assert.equal(saleUnpaid("paid"), false);
});
