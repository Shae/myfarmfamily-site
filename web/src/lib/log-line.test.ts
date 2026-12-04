import assert from "node:assert/strict";
import test from "node:test";
import { careLogDetail, careLogMeta, careLogStatus, careLogTitle } from "./log-line";

test("a finished feed log says Done and Completed", () => {
  const at = "2026-12-04T14:10:00.000Z";
  assert.equal(careLogTitle("feed", "Hay"), "Hay");
  assert.equal(careLogStatus("feed", "given", at), "Done");
  assert.match(careLogMeta("given", at), /^Completed /);
  assert.match(careLogDetail({ pet: "Clover", kind: "feed", action: "given", at }), /^Clover · Done · Completed /);
});

test("a skipped dose says Skipped and a plain note says Unknown", () => {
  assert.equal(careLogStatus("med", "skipped", "2026-12-04T14:10:00.000Z"), "Skipped");
  assert.equal(careLogStatus("feed", "", "2026-12-04T14:10:00.000Z"), "Unknown");
  assert.match(careLogMeta("", "2026-12-04T14:10:00.000Z"), /^Entered /);
  assert.equal(careLogTitle("walk", "walk"), "Walk");
});
