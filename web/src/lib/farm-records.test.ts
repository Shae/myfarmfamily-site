import assert from "node:assert/strict";
import test from "node:test";
import { breedingDueLine } from "./farm-records";

test("a breeding row is the female's due start, with days left", () => {
  const today = new Date(2025, 11, 4);
  assert.equal(breedingDueLine("2026-02-12", today), "Due Feb 12 · 70d");
  assert.equal(breedingDueLine("2025-12-04", today), "Due Dec 4 · now");
  assert.equal(breedingDueLine("2025-12-01", today), "Overdue 3d");
  assert.equal(breedingDueLine("", today), "Due date not set");
});
