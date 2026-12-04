import assert from "node:assert/strict";
import test from "node:test";
import { historyLabel } from "./account-settings";
import { textFactor } from "./device-settings";

test("text size steps match TextScale", () => {
  assert.equal(textFactor(0), 1);
  assert.equal(textFactor(2), 1.125);
  assert.equal(textFactor(6), 1.375);
  assert.equal(textFactor(9), 1.375);
  assert.equal(textFactor(-3), 1);
});

test("cloud history labels match the settings choices", () => {
  assert.equal(historyLabel(60), "60 days");
  assert.equal(historyLabel(180), "6 months");
  assert.equal(historyLabel(365), "1 year");
  assert.equal(historyLabel(3650), "10 years");
  assert.equal(historyLabel(90), "90 days");
});
