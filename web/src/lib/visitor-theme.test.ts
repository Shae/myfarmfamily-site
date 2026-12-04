import assert from "node:assert/strict";
import test from "node:test";
import { visitorThemeBootScript, visitorThemeId } from "./visitor-theme";

test("only the ten free looks are kept for a visitor", () => {
  assert.equal(visitorThemeId("clean_lake"), "clean_lake");
  assert.equal(visitorThemeId(" harvest "), null);
  assert.equal(visitorThemeId("custom:11111111-1111-4111-8111-111111111111"), null);
});

test("the boot script paints from the cookie and localStorage before the page", () => {
  const script = visitorThemeBootScript();
  assert.match(script, /mff_look/);
  assert.match(script, /mff\.look/);
  assert.match(script, /clean_lake/);
  assert.match(script, /--mff-page/);
});
