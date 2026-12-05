import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("FormPopup is the shared Sheet popup", () => {
  const source = readFileSync(new URL("../components/FormPopup.tsx", import.meta.url), "utf8");
  const sheet = readFileSync(new URL("../components/Sheet.tsx", import.meta.url), "utf8");
  assert.match(source, /<Sheet/);
  assert.match(source, /onClose/);
  assert.match(sheet, /MOTION_MS = 250/);
  assert.match(sheet, /prefers-reduced-motion/);
  assert.doesNotMatch(source, /className="chip"/);
  assert.doesNotMatch(source, /<select/);
});
