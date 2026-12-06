import assert from "node:assert/strict";
import test from "node:test";
import { harvestPeriodStart } from "./harvest";
import { inMoneyPeriod, matchesScope, refundCents, saleUnpaid } from "./money";
import { zonedTimeToUtc } from "./time";

test("money scope and unpaid filters", () => {
  assert.equal(matchesScope("farm", "all"), true);
  assert.equal(matchesScope("personal", "farm"), false);
  assert.equal(matchesScope("mixed", "mixed"), true);
  assert.equal(saleUnpaid("unpaid"), true);
  assert.equal(saleUnpaid("paid"), false);
});

const PACIFIC = "America/Los_Angeles";

test("a Dec 1 date-only cost stays inside a Pacific month and a week that starts Dec 1", () => {
  const monthStart = harvestPeriodStart(new Date("2026-12-15T20:00:00Z"), "month", PACIFIC);
  const weekStart = zonedTimeToUtc(2026, 12, 1, 0, 0, PACIFIC);
  assert.ok(new Date("2026-12-01") < weekStart);
  assert.equal(inMoneyPeriod("2026-12-01", monthStart, PACIFIC), true);
  assert.equal(inMoneyPeriod("2026-12-01", weekStart, PACIFIC), true);
  assert.equal(inMoneyPeriod("2026-11-30", weekStart, PACIFIC), false);
  assert.equal(inMoneyPeriod("2026-11-30", monthStart, PACIFIC), false);
});

test("the local day before a period start is out and the last instant of the start day is in", () => {
  const start = zonedTimeToUtc(2026, 12, 1, 0, 0, PACIFIC);
  const next = zonedTimeToUtc(2026, 12, 2, 0, 0, PACIFIC);
  assert.equal(inMoneyPeriod("2026-12-01T23:59:59-08:00", start, PACIFIC), true);
  assert.equal(inMoneyPeriod("2026-12-01", next, PACIFIC), false);
  assert.equal(inMoneyPeriod("2026-12-02", next, PACIFIC), true);
  assert.equal(inMoneyPeriod("2026-12-31", start, PACIFIC), true);
});

test("a partial refund is capped at the sale amount", () => {
  assert.equal(refundCents("10.50", 4200), 1050);
  assert.equal(refundCents("99", 4200), 4200);
  assert.equal(refundCents("0", 4200), null);
  assert.equal(refundCents("", 4200), null);
});
