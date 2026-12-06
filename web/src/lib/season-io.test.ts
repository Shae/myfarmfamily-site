import assert from "node:assert/strict";
import test from "node:test";
import { LABEL_MAX } from "./season-dates";
import { seasonPlantingPayload } from "./season-io";
import type { SavedPlanting } from "./season-builder-save";

test("season planting payload keeps the app label max and seed lot", () => {
  const row: SavedPlanting = {
    id: "p1",
    userId: "u1",
    plantTypeId: "t1",
    areaId: "a1",
    method: "direct_sow",
    growingMethod: "raised_bed",
    startedOn: "2026-05-01",
    harvestStart: "2026-07-01",
    harvestEnd: "2026-07-20",
    targetHarvestOn: "2026-07-01",
    seedLotId: "lot-a",
    seriesId: "s1",
    seriesIndex: 2,
    stage: "Planned",
    status: "active",
    unit: "plants",
    countStart: 4,
    countNow: 4,
    label: "x".repeat(200),
  };
  const payload = seasonPlantingPayload(row, "2026-05-01T00:00:00.000Z");
  assert.equal(String(payload.label).length, LABEL_MAX);
  assert.equal(LABEL_MAX, 160);
  assert.equal(payload.seed_lot_id, "lot-a");
  assert.equal(payload.count_now, 4);
  assert.equal(payload.stock_used, 0);
  assert.equal(payload.series_index, 2);
});
