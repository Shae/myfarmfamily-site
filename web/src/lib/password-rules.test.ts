import assert from "node:assert/strict";
import test from "node:test";
import { allPass, hasDigit, hasLower, hasSymbol, hasUpper, longEnough, ruleMet } from "./password-rules";

test("password rules match PasswordRules.java", () => {
  assert.equal(longEnough("short"), false);
  assert.equal(longEnough("12345678"), true);
  assert.equal(hasUpper("abc"), false);
  assert.equal(hasUpper("Abc"), true);
  assert.equal(hasLower("ABC"), false);
  assert.equal(hasLower("ABc"), true);
  assert.equal(hasDigit("abc"), false);
  assert.equal(hasDigit("a1"), true);
  assert.equal(hasSymbol("abc"), false);
  assert.equal(hasSymbol("abc!"), true);
  assert.equal(allPass("Abcdef1!"), true);
  assert.equal(allPass("abcdef1!"), false);
  assert.equal(allPass(null), false);
  assert.equal(ruleMet("symbol", "ok$"), true);
});
