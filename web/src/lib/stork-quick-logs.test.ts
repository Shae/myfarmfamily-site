import assert from "node:assert/strict";
import test from "node:test";
import {
  addQuickLog,
  careToken,
  containsQuickLog,
  formatQuickLogs,
  kindOf,
  moveQuickLog,
  parseQuickLogs,
  quickLogCareKinds,
  removeQuickLog,
} from "./stork-quick-logs";
import { isMedicationKind } from "./today-board";
import { parseReadingValue } from "./stork-reading";

test("nothing saved gives defaults", () => {
  assert.deepEqual(parseQuickLogs(null, ["feed", "water"]), ["check", "temp", "prog", "care:feed", "care:water"]);
});

test("empty line means no buttons", () => {
  assert.deepEqual(parseQuickLogs("", ["feed"]), []);
});

test("round trip keeps order and drops junk and duplicates", () => {
  const line = formatQuickLogs(["care:Water", "check", "care:water", "prog"]);
  assert.equal(line, "care:Water,check,prog");
  assert.deepEqual(parseQuickLogs(`${line},bogus,care:`, []), ["care:Water", "check", "prog"]);
});

test("move remove add", () => {
  const t = ["check", "temp", "care:feed"];
  assert.deepEqual(moveQuickLog(t, 1, -1), ["temp", "check", "care:feed"]);
  assert.deepEqual(moveQuickLog(t, 0, -1), t);
  assert.deepEqual(moveQuickLog(t, 2, 1), t);
  assert.deepEqual(removeQuickLog(t, 1), ["check", "care:feed"]);
  assert.deepEqual(addQuickLog(t, careToken("med")), ["check", "temp", "care:feed", "care:med"]);
  assert.deepEqual(addQuickLog(t, "care:FEED"), t);
  assert.equal(containsQuickLog(t, "care:Feed"), true);
  assert.equal(containsQuickLog(t, "prog"), false);
  assert.equal(kindOf("care:feed"), "feed");
  assert.equal(kindOf("check"), "");
});

test("medication drops off Quick logs and the five tiles remain", () => {
  const kinds = quickLogCareKinds(["medication", "Feed", "Water", "temperature", "progesterone"], isMedicationKind);
  assert.deepEqual(kinds, ["feed", "water"]);
  assert.deepEqual(parseQuickLogs(null, kinds), ["check", "temp", "prog", "care:feed", "care:water"]);
});

test("reading validation matches the app", () => {
  assert.equal(parseReadingValue(""), null);
  assert.equal(parseReadingValue("0"), null);
  assert.equal(parseReadingValue("-1"), null);
  assert.equal(parseReadingValue("10001"), null);
  assert.equal(parseReadingValue("101.5"), 101.5);
  assert.equal(parseReadingValue("38,2"), 38.2);
});
