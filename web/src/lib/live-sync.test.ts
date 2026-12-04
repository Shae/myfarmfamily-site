import assert from "node:assert/strict";
import test from "node:test";
import { LIVE_TABLES } from "./live-sync";

test("live updates cover the tables the phone listens to", () => {
  for (const table of ["pets", "care_plans", "pet_logs", "pet_health_records", "contacts", "plantings", "notes"]) {
    assert.equal(LIVE_TABLES.includes(table as (typeof LIVE_TABLES)[number]), true);
  }
});
