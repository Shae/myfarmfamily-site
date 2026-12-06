import assert from "node:assert/strict";
import test from "node:test";
import { SeasonBuilderDraft, type DraftRow } from "./season-builder-draft";
import { STEP_BEDS } from "./season-builder-flow";
import { MODE_STOCK } from "./season-need";
import { forgetWizard, recallWizard, rememberWizard } from "./season-builder-session";

const row: DraftRow = {
  index: 0,
  startedOn: "2026-03-01",
  moveOutOn: "",
  harvestStart: "",
  harvestEnd: "",
  areaId: "bed-1",
  areaIds: ["bed-1"],
  seedLotId: "lot-1",
  seriesId: "",
  seriesIndex: 0,
  growingMethod: "",
  label: "Tomato",
  datePinned: false,
};

test("Build my season keeps the step, picks, beds, and stock across a remount", () => {
  forgetWizard();
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "type-1";
  draft.plantName = "Tomato";
  draft.method = "start_indoors";
  draft.plantCount = 6;
  draft.stockMode = MODE_STOCK;
  draft.seedLotId = "lot-1";
  draft.restoreRows([row]);
  rememberWizard(STEP_BEDS, draft);

  const again = recallWizard();
  assert.ok(again);
  assert.equal(again.step, STEP_BEDS);
  assert.equal(again.draft.plantName, "Tomato");
  assert.equal(again.draft.plantTypeId, "type-1");
  assert.equal(again.draft.method, "start_indoors");
  assert.equal(again.draft.plantCount, 6);
  assert.equal(again.draft.stockMode, MODE_STOCK);
  assert.equal(again.draft.seedLotId, "lot-1");
  assert.equal(again.draft.rows()[0]?.areaId, "bed-1");

  again.draft.setArea(0, "bed-2");
  const third = recallWizard();
  assert.equal(third?.draft.rows()[0]?.areaId, "bed-1");
  forgetWizard();
  assert.equal(recallWizard(), null);
});
