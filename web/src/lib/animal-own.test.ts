import assert from "node:assert/strict";
import test from "node:test";
import { sharedWithMe } from "./animal-own";

test("family preset on the family plan counts as your own", () => {
  const family = { role: "viewer", preset: "family" };
  assert.equal(sharedWithMe(family, true), false);
  assert.equal(sharedWithMe(family, false), true);
  assert.equal(sharedWithMe({ role: "sitter", preset: "sitter" }, true), true);
  assert.equal(sharedWithMe({ role: "viewer", preset: "viewer" }, true), true);
  assert.equal(sharedWithMe({ role: "", preset: "family" }, true), false);
  assert.equal(sharedWithMe({ role: "  ", preset: "" }, true), false);
  assert.equal(sharedWithMe(null, true), false);
});
