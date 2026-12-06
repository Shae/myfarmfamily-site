import assert from "node:assert/strict";
import test from "node:test";
import { collectAlerts, overdueAlertLines } from "./alert-build";

test("alerts group each source and drop a hidden kind", () => {
  const lines = collectAlerts(
    {
      overdue: [{ text: "Clover's hay is overdue", count: 2, icon: "feed", kind: "care_overdue" }],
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
    ["access_ending", "unread", "transfer", "care_overdue", "harvest_due", "breeding_due", "slots_plan", "gift_invite", "support_reply", "garden_stock"],
  );
  assert.equal(lines.some((line) => line.text.startsWith("Storage")), false);
  assert.equal(lines.find((line) => line.text === "Transfers")?.kind, "transfer");
  assert.equal(lines.find((line) => line.text === "Transfers")?.count, 2);
  assert.equal(lines.some((line) => line.text === "Out of animal slots"), true);
  assert.equal(lines.some((line) => line.text === "Harvest due"), false);
});

test("overdue lines come from care and meds on the server board, grouped per pet", () => {
  const lines = overdueAlertLines([
    { status: "overdue", dialKey: "care", kind: "feed", name: "Morning hay", petId: "clover", petName: "Clover" },
    { status: "overdue", dialKey: "meds", kind: "med", name: "Dewormer", petId: "clover", petName: "Clover" },
    { status: "overdue", dialKey: "care", kind: "water", name: "Water", petId: "pip", petName: "Pip" },
    { status: "due", dialKey: "care", kind: "feed", name: "Evening hay", petId: "pip", petName: "Pip" },
    { status: "overdue", dialKey: "garden", kind: "water", name: "Beds", petId: null, petName: "" },
    { status: "overdue", dialKey: "care", kind: "harvest", name: "Pick beans", petId: "beds", petName: "Beans" },
  ]);
  assert.deepEqual(
    lines.map((line) => line.text),
    ["Clover: 2 alerts", "Pip's Water is overdue"],
  );
});
