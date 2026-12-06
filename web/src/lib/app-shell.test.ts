import assert from "node:assert/strict";
import test from "node:test";
import { holdAppShell } from "./app-shell";

test("the signed-in shell stays mounted when the window crosses the phone width", () => {
  assert.equal(holdAppShell(false, null, "loading"), false);
  assert.equal(holdAppShell(false, true, "loading"), false);
  const desktop = holdAppShell(false, false, "ready");
  assert.equal(desktop, true);
  assert.equal(holdAppShell(desktop, true, "ready"), true);
  assert.equal(holdAppShell(desktop, false, "ready"), true);
  assert.equal(holdAppShell(false, false, "free"), true);
});
