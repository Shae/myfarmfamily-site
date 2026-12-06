import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("harvest reminder writes upsert care_plans with CloudCarePlans columns", () => {
  const source = readFileSync(new URL("./writes.ts", import.meta.url), "utf8");
  assert.match(source, /export async function saveHarvestCarePlans/);
  assert.match(source, /export async function deleteHarvestCarePlan/);
  assert.match(source, /\.from\("care_plans"\)\.upsert/);
  assert.match(source, /\.from\("care_plans"\)\.delete/);
  assert.doesNotMatch(source, /from\("medications"\)/);
});

test("HarvestScreen harvest windows empty state is on the web", () => {
  const screen = readFileSync(new URL("../components/HarvestScreen.tsx", import.meta.url), "utf8");
  const form = readFileSync(new URL("../components/HarvestReminderForm.tsx", import.meta.url), "utf8");
  assert.match(screen, /HARVEST_REMINDER_COPY\.empty/);
  assert.match(screen, /HARVEST_REMINDER_COPY\.add/);
  assert.match(screen, /HarvestReminderForm/);
  assert.doesNotMatch(screen, /Not on the web yet/);
  assert.doesNotMatch(screen, /on a phone/);
  assert.doesNotMatch(screen, /Android app/);
  assert.doesNotMatch(form, /<select/);
  assert.doesNotMatch(form, /className="chip"/);
  assert.doesNotMatch(form, /on a phone/);
  assert.doesNotMatch(form, /Android app/);
  assert.match(form, /listenEscape=\{!stacked\}/);
  assert.match(form, /className="btn danger/);
  assert.match(form, /HARVEST_REMINDER_COPY\.cancel/);
  assert.doesNotMatch(screen, /useEffect\([\s\S]*saveHarvestCarePlans/);
});
