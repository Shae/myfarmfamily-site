import assert from "node:assert/strict";
import test from "node:test";
import { collectAlerts } from "./alert-build";

test("alerts group each source and drop a hidden kind", () => {
  const lines = collectAlerts(
    {
      overdue: [{ text: "Clover's hay is overdue", count: 2, icon: "feed" }],
      accessEnding: 1,
      unread: 0,
      transfers: 2,
      gifts: 0,
      invites: 0,
      support: 0,
      storagePct: 96,
      outOfSlots: true,
      planEndsDays: 3,
      breedingDue: 1,
      harvestDue: 0,
      seedLow: 4,
    },
    ["cloud"],
  );
  assert.equal(lines.some((line) => line.text.startsWith("Storage")), false);
  assert.equal(lines.find((line) => line.text === "Transfers")?.count, 2);
  assert.equal(lines.some((line) => line.text === "Out of animal slots"), true);
  assert.equal(lines.some((line) => line.text === "Harvest due"), false);
});
