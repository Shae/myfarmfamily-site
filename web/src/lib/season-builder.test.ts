import assert from "node:assert/strict";
import test from "node:test";
import { methodBest, rackLines } from "./season-view";
import { emptyFrost, SOURCE_LOOKUP, type GardenArea } from "./garden-calendar";
import { currentAndNext } from "./calendar-span";
import { TIMES_MAX, WEEKS_MIN } from "./planting-series";
import { GROW_GREENHOUSE, GROW_HYDRO, GROW_INDOOR, GROW_RAISED, METHOD_BOUGHT, METHOD_DIRECT, METHOD_START_INDOORS, METHOD_TRANSPLANT } from "./season-dates";
import { applyDate, clampStart, nudgeDate, previewStarts } from "./season-builder-dates";
import { SeasonBuilderDraft } from "./season-builder-draft";
import {
  defaultMethod,
  dotIndex,
  ensureMethod,
  ensureStart,
  hasChoices,
  isFirst,
  isLast,
  methods,
  nextStep,
  pickMethod,
  previousStep,
  setGrowRoom,
  setPlace,
  STEP_BEDS,
  STEP_CALENDAR,
  STEP_COUNT,
  STEP_METHOD,
  STEP_PLANT,
  PLACE_GREENHOUSE,
  PLACE_GROW_ROOM,
  PLACE_OUTSIDE,
} from "./season-builder-flow";
import { fromDraft, groupsByBed, placementIdsFor } from "./season-builder-save";
import {
  flags,
  forDraft,
  inAny,
  inPlan,
  inSpans,
  isProblem,
  isViable,
  NOT_POSSIBLE,
  OUTSIDE_WINDOW,
  outsideCount,
  preferViable,
  firstOutsideIndex,
  REASON_FROST_START,
  viability,
  viableRanges,
  WINDOW_FROST,
  WINDOW_GREENHOUSE,
  WINDOW_INDOOR,
  WINDOW_OUTDOOR,
} from "./season-builder-viability";
import {
  areasForPath,
  areasForPlace,
  CERT_GUIDE,
  CERT_NONE,
  CERT_PACKET,
  CERT_SHEET,
  chartBands,
  computeWindows,
  defaultStart,
  dimNote,
  greenhouseStretchNote,
  GREENHOUSE_SEASON_STRETCH_WEEKS,
  harvestDuplicated,
  LADDER_DATE,
  LADDER_FETCH,
  LADDER_PACKET,
  LADDER_READY,
  methodCards,
  normalizeGrowRoomMethod,
  openYear,
  plantingBarsWithoutWindowHarvest,
  plantingRowCount,
  spots,
  spanFor,
} from "./season-builder-windows";
import { plantingBands } from "./season-plan";

function wrap(v: unknown) {
  return { v, t: 1 };
}

function tomato() {
  return {
    weeks_indoor_before: wrap(6),
    transplant_offset_weeks: wrap(2),
    direct_sow_offset_weeks: wrap(2),
    days_to_maturity_min: wrap(70),
    days_to_maturity_max: wrap(90),
    harvest_period_days: wrap(30),
    frost_tolerance: wrap("tender"),
  };
}

function lettuce() {
  return {
    direct_sow_offset_weeks: wrap(0),
    days_to_maturity_min: wrap(45),
    days_to_maturity_max: wrap(60),
    harvest_period_days: wrap(21),
    frost_tolerance: wrap("half-hardy"),
  };
}

function carrot() {
  return {
    direct_sow_offset_weeks: wrap(0),
    days_to_maturity_min: wrap(70),
    days_to_maturity_max: wrap(80),
    harvest_period_days: wrap(21),
    frost_tolerance: wrap("hardy"),
  };
}

function frost(spring: string, fall: string, frostFree = false) {
  const f = emptyFrost();
  f.lastSpring = spring;
  f.firstFall = fall;
  f.frostFree = frostFree;
  f.source = SOURCE_LOOKUP;
  return f;
}

const FROST = frost("04-15", "10-15");
const FROST_VIABLE = frost("04-15", "10-20");
const TODAY = "2026-03-01";
const DECEMBER = "2026-12-10";

function area(id: string, typeId: string, grow: string): GardenArea {
  return {
    id,
    name: id,
    locationId: "L",
    typeId,
    profile: { growing_method: wrap(grow) },
    bedShape: "",
  };
}

test("steps walk forward and back without reset", () => {
  assert.equal(nextStep(STEP_PLANT), STEP_METHOD);
  assert.equal(nextStep(STEP_METHOD), STEP_CALENDAR);
  assert.equal(nextStep(STEP_CALENDAR), STEP_BEDS);
  assert.equal(nextStep(STEP_BEDS), STEP_BEDS);
  assert.equal(previousStep(STEP_BEDS), STEP_CALENDAR);
  assert.equal(previousStep(STEP_CALENDAR), STEP_METHOD);
  assert.equal(previousStep(STEP_METHOD), STEP_PLANT);
  assert.equal(previousStep(STEP_PLANT), STEP_PLANT);
  assert.equal(isFirst(STEP_PLANT), true);
  assert.equal(isLast(STEP_BEDS), true);
  assert.equal(STEP_COUNT, 4);
  assert.equal(dotIndex(STEP_PLANT), 0);
  assert.equal(dotIndex(STEP_BEDS), 3);
});

test("discard only when something is chosen", () => {
  const empty = new SeasonBuilderDraft();
  assert.equal(hasChoices(empty), false);
  empty.plantTypeId = "t1";
  assert.equal(hasChoices(empty), true);
  const room = new SeasonBuilderDraft();
  room.growRoom = true;
  assert.equal(hasChoices(room), true);
});

test("toggle resets method and clears incompatible beds", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.plantName = "Tomato";
  draft.method = METHOD_START_INDOORS;
  draft.startedOn = "2026-03-04";
  draft.generate({}, "");
  draft.setArea(0, "out-bed");
  const outdoor = area("out-bed", "area_garden_bed", GROW_RAISED);
  const indoor = area("in-bed", "area_garden_bed", GROW_INDOOR);
  setGrowRoom(draft, true, [outdoor, indoor]);
  assert.equal(draft.growRoom, true);
  assert.equal(draft.method, METHOD_DIRECT);
  assert.equal(draft.plantTypeId, "t1");
  assert.equal(draft.rows()[0].areaIds.length, 0);
  draft.setArea(0, "in-bed", GROW_INDOOR);
  setGrowRoom(draft, false, [outdoor, indoor]);
  assert.equal(draft.growRoom, false);
  assert.equal(draft.method, METHOD_DIRECT);
  assert.equal(draft.rows()[0].areaIds.length, 0);
  const house = area("gh", "area_greenhouse", GROW_GREENHOUSE);
  draft.method = METHOD_START_INDOORS;
  draft.setArea(0, "out-bed");
  setPlace(draft, PLACE_GREENHOUSE, [outdoor, indoor, house]);
  assert.equal(draft.greenhouse, true);
  assert.equal(draft.growRoom, false);
  assert.equal(draft.method, METHOD_START_INDOORS);
  assert.equal(draft.rows()[0].areaIds.length, 0);
  draft.setArea(0, "gh", GROW_GREENHOUSE);
  setPlace(draft, PLACE_GROW_ROOM, [outdoor, indoor, house]);
  assert.equal(draft.growRoom, true);
  assert.equal(draft.method, METHOD_DIRECT);
  assert.equal(draft.rows()[0].areaIds.length, 0);
});

test("default method skips disabled and keeps user pick", () => {
  const card = (method: string, dimmed: boolean, best: boolean) => ({ method, dimmed, dimReason: dimmed ? "no_sow" : "", best, windows: [] });
  const cards = [card(METHOD_DIRECT, true, false), card(METHOD_START_INDOORS, false, true), card(METHOD_BOUGHT, false, false)];
  assert.equal(defaultMethod(cards), METHOD_START_INDOORS);
  const draft = new SeasonBuilderDraft();
  draft.method = METHOD_DIRECT;
  ensureMethod(draft, cards);
  assert.equal(draft.method, METHOD_START_INDOORS);
  assert.equal(draft.methodUserPicked, false);
  pickMethod(draft, METHOD_BOUGHT);
  ensureMethod(draft, cards);
  assert.equal(draft.method, METHOD_BOUGHT);
  assert.equal(draft.methodUserPicked, true);
  ensureMethod(draft, [card(METHOD_DIRECT, true, false), card(METHOD_START_INDOORS, true, false), card(METHOD_BOUGHT, false, false)]);
  assert.equal(draft.method, METHOD_BOUGHT);
  ensureMethod(draft, [card(METHOD_DIRECT, true, false), card(METHOD_START_INDOORS, true, false)]);
  assert.equal(draft.method, "");
  assert.equal(draft.methodUserPicked, false);
  ensureMethod(draft, [card(METHOD_DIRECT, true, false), card(METHOD_BOUGHT, false, false)]);
  assert.equal(draft.method, METHOD_BOUGHT);
  pickMethod(draft, METHOD_BOUGHT);
  ensureMethod(draft, [card(METHOD_DIRECT, false, false), card(METHOD_START_INDOORS, false, true), card(METHOD_BOUGHT, false, false)]);
  assert.equal(draft.method, METHOD_BOUGHT);
  const toggle = new SeasonBuilderDraft();
  ensureMethod(toggle, cards);
  assert.equal(toggle.method, METHOD_START_INDOORS);
  ensureMethod(toggle, [card(METHOD_DIRECT, false, true), card(METHOD_BOUGHT, false, false)]);
  assert.equal(toggle.method, METHOD_DIRECT);
});

test("methods match path", () => {
  assert.equal(methods(false).length, 3);
  assert.equal(methods(true).length, 2);
  assert.equal(methods(true)[0], METHOD_DIRECT);
  assert.equal(methods(true)[1], METHOD_BOUGHT);
});

test("default bar uses window and December opens next year", () => {
  const snap = computeWindows(tomato(), FROST, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, DECEMBER);
  const draft = new SeasonBuilderDraft();
  const start = ensureStart(draft, snap, DECEMBER);
  assert.ok(start);
  assert.equal(start.slice(0, 4), "2027");
  draft.generate(tomato(), "");
  assert.equal(draft.rows().length, 1);
  assert.equal(draft.rows()[0].startedOn, start);
  const room = computeWindows(tomato(), FROST, METHOD_DIRECT, "vegetable", 0, false, true, false, false, "2026-06-01");
  const grow = new SeasonBuilderDraft();
  grow.growRoom = true;
  assert.equal(ensureStart(grow, room, "2026-06-01"), "2026-06-01");
});

test("stair-step dates series and seed lot", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.plantName = "Tomato";
  draft.method = METHOD_START_INDOORS;
  draft.startedOn = "2026-03-04";
  draft.stairStep = true;
  draft.everyWeeks = 2;
  draft.times = 3;
  draft.seedLotId = "lot-a";
  const rows = draft.generate(tomato(), "Bed 1");
  assert.equal(rows.length, 3);
  assert.equal(rows[0].startedOn, "2026-03-04");
  assert.equal(rows[1].startedOn, "2026-03-18");
  assert.equal(rows[2].startedOn, "2026-04-01");
  assert.equal(rows[0].seriesIndex, 0);
  assert.equal(rows[1].seriesIndex, 1);
  assert.equal(rows[0].seriesId, rows[1].seriesId);
  assert.ok(rows[0].seriesId);
  assert.equal(rows[1].seedLotId, "lot-a");
  assert.equal(rows[0].moveOutOn, "2026-04-15");
  assert.equal(rows[0].harvestStart, "2026-05-13");
});

test("per-planting bed kept and same as above is explicit", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.plantName = "Lettuce";
  draft.method = METHOD_DIRECT;
  draft.startedOn = "2026-04-01";
  draft.stairStep = true;
  draft.everyWeeks = 2;
  draft.times = 3;
  draft.generate({}, "");
  draft.setArea(0, "bed-a");
  draft.setArea(1, "bed-b");
  draft.generate({}, "");
  assert.equal(draft.rows()[0].areaId, "bed-a");
  assert.equal(draft.rows()[1].areaId, "bed-b");
  assert.equal(draft.rows()[2].areaId, "");
  draft.sameAsAbove(2);
  assert.equal(draft.rows()[2].areaId, "bed-b");
});

test("clamps weeks and times", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.startedOn = "2026-04-01";
  draft.stairStep = true;
  draft.everyWeeks = 0;
  draft.times = 99;
  draft.generate({}, "");
  assert.equal(draft.everyWeeks, WEEKS_MIN);
  assert.equal(draft.times, TIMES_MAX);
  assert.equal(draft.rows().length, TIMES_MAX);
});

test("without stair-step one planting no series", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.startedOn = "2026-05-01";
  draft.stairStep = false;
  draft.times = 4;
  draft.generate({}, "");
  assert.equal(draft.rows().length, 1);
  assert.equal(draft.rows()[0].seriesId, "");
});

test("grow room keeps growing method and drops indoor move", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.startedOn = "2026-01-06";
  draft.growRoom = true;
  draft.growingMethod = GROW_HYDRO;
  draft.generate({}, "");
  assert.equal(draft.rows()[0].growingMethod, GROW_HYDRO);
  draft.plantName = "Basil";
  draft.method = METHOD_START_INDOORS;
  draft.stairStep = true;
  draft.everyWeeks = 3;
  draft.times = 4;
  const rows = draft.generate({ days_to_maturity_min: wrap(28), days_to_maturity_max: wrap(28) }, "");
  assert.equal(draft.method, METHOD_DIRECT);
  assert.equal(rows.length, 4);
  assert.equal(rows[0].startedOn, "2026-01-06");
  assert.equal(rows[1].startedOn, "2026-01-27");
  assert.equal(rows[0].moveOutOn, "");
  assert.equal(rows[0].harvestStart, "2026-02-03");
  assert.equal(rows[0].growingMethod, GROW_HYDRO);
});

test("greenhouse keeps indoor move and greenhouse method", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.plantName = "Tomato";
  draft.greenhouse = true;
  draft.method = METHOD_START_INDOORS;
  draft.startedOn = "2026-02-01";
  const rows = draft.generate({ weeks_indoor_before: wrap(6), days_to_maturity_min: wrap(70) }, "House");
  assert.equal(draft.method, METHOD_START_INDOORS);
  assert.equal(rows[0].moveOutOn, "2026-03-15");
  assert.equal(rows[0].growingMethod, GROW_GREENHOUSE);
});

test("series ids differ across regenerates", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.startedOn = "2026-04-01";
  draft.stairStep = true;
  draft.times = 2;
  draft.generate({}, "");
  const first = draft.rows()[0].seriesId;
  draft.generate({}, "");
  assert.notEqual(draft.rows()[0].seriesId, first);
});

test("clamp to today always", () => {
  const span = currentAndNext(TODAY);
  assert.equal(clampStart("2026-02-01", TODAY, span), TODAY);
  assert.equal(clampStart("2026-06-01", TODAY, span), "2026-06-01");
});

test("picker nudge drag share apply", () => {
  const span = currentAndNext(TODAY);
  const pick = "2026-04-10";
  const draft = baseDraft();
  assert.equal(applyDate(draft, 0, pick, TODAY, {}, span, null).applied, pick);
  assert.equal(draft.startedOn, pick);
  const nudgeDraft = baseDraft();
  nudgeDraft.startedOn = "2026-04-09";
  assert.equal(nudgeDate(nudgeDraft, 0, 1, TODAY, {}, span, null).applied, pick);
  const dragDraft = baseDraft();
  dragDraft.startedOn = "2026-04-07";
  assert.equal(applyDate(dragDraft, 0, "2026-04-10", TODAY, {}, span, null).applied, pick);
});

test("nudge across month and year and today", () => {
  const span = currentAndNext(TODAY);
  const draft = baseDraft();
  draft.startedOn = "2026-12-31";
  assert.equal(nudgeDate(draft, 0, 1, TODAY, {}, span, null).applied, "2027-01-01");
  draft.startedOn = TODAY;
  assert.equal(nudgeDate(draft, 0, -1, TODAY, {}, span, null).applied, TODAY);
});

test("later planting keeps own date until planting one moves", () => {
  const span = currentAndNext(TODAY);
  const draft = baseDraft();
  draft.stairStep = true;
  draft.everyWeeks = 2;
  draft.times = 3;
  draft.generate({}, "");
  const own = add(draft.rows()[1].startedOn, 3);
  applyDate(draft, 1, own, TODAY, {}, span, null);
  assert.equal(draft.rows()[1].startedOn, own);
  assert.equal(draft.rows()[1].datePinned, true);
  const live = previewStarts(draft, 0, 7, TODAY, span);
  assert.equal(live[0], add(draft.startedOn, 7));
  assert.equal(live[1], own);
  const moved = add(draft.startedOn, 7);
  applyDate(draft, 0, moved, TODAY, {}, span, null);
  assert.equal(draft.startedOn, moved);
  assert.equal(draft.rows()[1].datePinned, false);
  assert.equal(draft.rows()[1].startedOn, add(moved, 14));
});

test("past dates clamp to today on apply", () => {
  const span = currentAndNext(TODAY);
  const draft = baseDraft();
  draft.startedOn = "2026-02-01";
  draft.stairStep = true;
  draft.everyWeeks = 2;
  draft.times = 3;
  applyDate(draft, 0, "2026-02-01", TODAY, {}, span, null);
  assert.equal(draft.startedOn, TODAY);
  assert.equal(draft.rows()[1].startedOn, add(TODAY, 14));
});

test("save builds one batch and undo set", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "type-1";
  draft.plantName = "Tomato";
  draft.method = METHOD_START_INDOORS;
  draft.startedOn = "2026-03-04";
  draft.stairStep = true;
  draft.everyWeeks = 2;
  draft.times = 3;
  draft.seedLotId = "lot-a";
  draft.generate(tomato(), "Bed 1");
  draft.setArea(0, "bed-a");
  draft.setArea(1, "bed-b");
  const batch = fromDraft(draft, tomato(), "user-1", "2026-02-01");
  assert.equal(batch.plantings.length, 3);
  assert.equal(batch.undoIds.length, 3);
  assert.equal(batch.placementIds.length, 0);
  assert.equal(new Set(batch.undoIds).size, 3);
  const first = batch.plantings[0];
  assert.equal(first.plantTypeId, "type-1");
  assert.equal(first.userId, "user-1");
  assert.equal(first.method, METHOD_START_INDOORS);
  assert.equal(first.startedOn, "2026-03-04");
  assert.equal(first.seedLotId, "lot-a");
  assert.equal(first.areaId, "bed-a");
  assert.equal(batch.plantings[1].areaId, "bed-b");
  assert.equal(batch.plantings[2].areaId, "");
  assert.equal(first.seriesId, batch.plantings[1].seriesId);
  assert.equal(first.seriesIndex, 0);
  assert.equal(first.stage, "Planned");
  assert.ok(first.harvestStart);
});

test("empty draft yields empty batch", () => {
  const batch = fromDraft(new SeasonBuilderDraft(), {}, "u", "2026-01-01");
  assert.equal(batch.plantings.length, 0);
});

test("grow room batch undo set and bed groups", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t1";
  draft.plantName = "Basil";
  draft.growRoom = true;
  draft.method = METHOD_BOUGHT;
  draft.startedOn = "2026-01-06";
  draft.stairStep = true;
  draft.everyWeeks = 3;
  draft.times = 2;
  draft.generate({ days_to_maturity_min: wrap(28) }, "");
  draft.setArea(0, "shelf", GROW_INDOOR);
  draft.setArea(1, "shelf", GROW_INDOOR);
  const batch = fromDraft(draft, { days_to_maturity_min: wrap(28) }, "u", "2026-01-06");
  assert.equal(batch.plantings.length, 2);
  assert.equal(batch.plantings[0].method, METHOD_BOUGHT);
  assert.equal(batch.plantings[0].growingMethod, GROW_INDOOR);
  const groups = groupsByBed(batch.plantings);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].areaId, "shelf");
  assert.equal(groups[0].plantingIds.length, 2);
  const found = placementIdsFor(batch.undoIds, [{ id: "p1", plantingId: batch.plantings[0].id, live: true }]);
  assert.deepEqual(found, ["p1"]);
});

test("multi-bed same day shares series id and index", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t";
  draft.plantName = "Lettuce";
  draft.method = METHOD_DIRECT;
  draft.startedOn = "2026-05-01";
  draft.seedLotId = "lot-b";
  draft.generate({}, "");
  draft.setAreas(0, ["bed-a", "bed-c"], "");
  const batch = fromDraft(draft, {}, "u", "2026-05-01");
  assert.equal(batch.plantings.length, 2);
  assert.equal(batch.plantings[0].seriesId, batch.plantings[1].seriesId);
  assert.ok(batch.plantings[0].seriesId);
  assert.equal(batch.plantings[0].seriesIndex, 0);
  assert.equal(batch.plantings[1].seriesIndex, 0);
});

test("builder always saves planned and clamps past to today", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t";
  draft.plantName = "Lettuce";
  draft.method = METHOD_DIRECT;
  draft.startedOn = "2026-04-20";
  draft.stairStep = true;
  draft.everyWeeks = 2;
  draft.times = 3;
  draft.generate({}, "");
  const batch = fromDraft(draft, {}, "u", "2026-05-01");
  assert.equal(batch.plantings[0].startedOn, "2026-05-01");
  assert.equal(batch.plantings[0].stage, "Planned");
  assert.equal(batch.plantings[1].startedOn, "2026-05-04");
});

test("single planting has no series", () => {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t";
  draft.plantName = "Basil";
  draft.method = METHOD_DIRECT;
  draft.startedOn = "2026-05-01";
  draft.generate({}, "");
  const batch = fromDraft(draft, {}, "u", "2026-05-01");
  assert.equal(batch.plantings.length, 1);
  assert.equal(batch.plantings[0].seriesId, "");
});

test("december opens next year on two-year span", () => {
  const span = spanFor(DECEMBER);
  assert.equal(span.start, "2026-01-01");
  assert.equal(span.end, "2027-12-31");
  assert.equal(openYear(DECEMBER), 2027);
  assert.equal(openYear("2026-11-30"), 2026);
});

test("each method gets windows from sheet", () => {
  const sow = computeWindows(tomato(), FROST, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const indoor = computeWindows(tomato(), FROST, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, TODAY);
  const bought = computeWindows(tomato(), FROST, METHOD_BOUGHT, "vegetable", 0, false, false, false, false, TODAY);
  assert.equal(sow.certainty, CERT_SHEET);
  assert.ok(sow.windows.length);
  assert.equal(sow.windows[0].kind, "direct_sow");
  assert.equal(indoor.windows[0].kind, "start_indoors");
  assert.equal(bought.windows[0].kind, "transplant");
  assert.equal(sow.span.yearCount, 2);
  assert.ok(sow.frost.length);
  assert.ok(sow.outdoor.length);
  assert.ok(sow.harvest.length);
  assert.equal(sow.dimmed, false);
});

test("frost missing asks for dates", () => {
  const snap = computeWindows(tomato(), emptyFrost(), METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  assert.equal(snap.needsFrost, true);
  assert.equal(snap.windows.length, 0);
  assert.equal(snap.frost.length, 0);
});

test("frost-free is year-round from days to harvest", () => {
  const snap = computeWindows(tomato(), frost("04-15", "10-15", true), METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  assert.equal(snap.needsFrost, false);
  assert.equal(snap.frostFree, true);
  assert.equal(snap.frost.length, 0);
  assert.equal(snap.outdoor[0].start, "2026-01-01");
  assert.equal(snap.outdoor[0].end, "2026-12-31");
  assert.ok(snap.windows.length);
});

test("sheet missing uses ladder", () => {
  const fetch = computeWindows({}, FROST, METHOD_DIRECT, "vegetable", 0, true, false, false, false, TODAY);
  assert.equal(fetch.ladder, LADDER_FETCH);
  assert.equal(fetch.certainty, CERT_GUIDE);
  assert.ok(fetch.windows.length);
  const guide = computeWindows({}, FROST, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  assert.equal(guide.certainty, CERT_GUIDE);
  assert.equal(guide.ladder, LADDER_PACKET);
  const packet = computeWindows({}, FROST, METHOD_DIRECT, "vegetable", 80, false, false, false, false, TODAY);
  assert.equal(packet.certainty, CERT_PACKET);
  assert.equal(packet.ladder, LADDER_READY);
  const none = computeWindows({}, FROST, METHOD_DIRECT, "houseplant", 0, false, false, false, true, TODAY);
  assert.equal(none.certainty, CERT_NONE);
  assert.equal(none.ladder, LADDER_DATE);
});

test("grow room drops frost and seasons", () => {
  const snap = computeWindows(tomato(), FROST, METHOD_START_INDOORS, "vegetable", 0, false, true, false, false, TODAY);
  assert.equal(snap.growRoom, true);
  assert.equal(snap.needsFrost, false);
  assert.equal(snap.frost.length, 0);
  assert.equal(snap.windows.length, 0);
  assert.equal(snap.dimmed, false);
  assert.equal(defaultStart(snap, "2026-06-01"), "2026-06-01");
});

test("method cards never hide a choice", () => {
  const cards = methodCards(tomato(), FROST, "vegetable", 0, false, false, false, false, TODAY);
  assert.equal(cards.length, 3);
  assert.equal(cards[0].method, METHOD_DIRECT);
  assert.equal(cards[1].method, METHOD_START_INDOORS);
  assert.equal(cards[2].method, METHOD_BOUGHT);
  assert.equal(cards.filter((card) => card.best).length, 1);
});

test("grow room methods are seed and start only", () => {
  const cards = methodCards(tomato(), FROST, "vegetable", 0, false, true, false, false, TODAY);
  assert.equal(cards.length, 2);
  assert.equal(normalizeGrowRoomMethod(METHOD_START_INDOORS), METHOD_DIRECT);
  assert.equal(normalizeGrowRoomMethod(METHOD_TRANSPLANT), METHOD_BOUGHT);
});

test("default start in December uses next year window", () => {
  const snap = computeWindows(tomato(), FROST, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, DECEMBER);
  const start = defaultStart(snap, DECEMBER);
  assert.equal(start.slice(0, 4), "2027");
  assert.equal(snap.openYear, 2027);
});

test("default start never past unless already planted", () => {
  const snap = computeWindows(tomato(), FROST, METHOD_DIRECT, "vegetable", 0, false, false, false, false, "2026-08-01");
  const start = defaultStart(snap, "2026-08-01");
  assert.ok(start >= "2026-08-01");
});

test("areas for path splits grow room and outside", () => {
  const outdoor = area("out", "area_garden_bed", GROW_RAISED);
  const indoor = area("in", "area_garden_bed", GROW_INDOOR);
  const hydro = area("hy", "area_planter", GROW_HYDRO);
  const all = [outdoor, indoor, hydro];
  const room = areasForPath(all, true);
  assert.equal(room.length, 2);
  assert.equal(room[0].id, "in");
  assert.equal(room[1].id, "hy");
  const yard = areasForPath(all, false);
  assert.equal(yard.length, 1);
  assert.equal(yard[0].id, "out");
});

test("spots from bed size and spacing", () => {
  const found = spots(48, 96, 4, 24);
  assert.ok(found);
  assert.equal(found?.total, 8);
  assert.equal(found?.open, 4);
  assert.equal(spots(0, 0, 0, 24), null);
});

test("chart bands stay empty", () => {
  const indoor = computeWindows(tomato(), FROST, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, TODAY);
  const bands = chartBands(indoor);
  assert.equal(bands.length, 0);
  const preview = plantingBarsWithoutWindowHarvest(
    plantingBands({
      id: "p",
      label: "",
      typeId: "",
      areaId: "",
      startedOn: defaultStart(indoor, TODAY),
      method: METHOD_START_INDOORS,
      harvestStart: "",
      harvestEnd: "",
      stage: "Planned",
      status: "active",
      seriesId: "",
      seriesIndex: 0,
      archived: false,
      removed: false,
    }, null, tomato()),
    bands,
  );
  assert.equal(harvestDuplicated(bands, [preview]), false);
  assert.equal(plantingRowCount([preview]), 1);
});

test("greenhouse stretches outdoor windows about three weeks", () => {
  const out = computeWindows(tomato(), FROST, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const gh = computeWindows(tomato(), FROST, METHOD_DIRECT, "vegetable", 0, false, false, true, false, TODAY);
  assert.equal(GREENHOUSE_SEASON_STRETCH_WEEKS, 3);
  assert.match(greenhouseStretchNote(), /about/);
  assert.equal(gh.greenhouse, true);
  assert.equal(add(out.outdoor[0].start, -21), gh.outdoor[0].start);
  assert.equal(add(out.outdoor[0].end, 21), gh.outdoor[0].end);
  const cards = methodCards(tomato(), FROST, "vegetable", 0, false, false, true, false, TODAY);
  assert.equal(cards.length, 3);
  const sowOnly = { direct_sow_offset_weeks: wrap(0), days_to_maturity_min: wrap(45) };
  const noIndoor = methodCards(sowOnly, FROST, "vegetable", 0, false, false, true, false, TODAY);
  assert.equal(noIndoor.length, 2);
  const outdoor = area("out", "area_garden_bed", GROW_RAISED);
  const house = area("gh", "area_greenhouse", GROW_GREENHOUSE);
  const indoor = area("in", "area_garden_bed", GROW_INDOOR);
  assert.equal(areasForPlace([outdoor, house, indoor], PLACE_GREENHOUSE)[0].id, "gh");
  assert.equal(areasForPlace([outdoor, house, indoor], PLACE_OUTSIDE)[0].id, "out");
});

test("carrot sheet recommends direct sow", () => {
  const cards = methodCards({ direct_sow_offset_weeks: wrap(0), days_to_maturity_min: wrap(70) }, FROST, "vegetable", 0, false, false, false, false, TODAY);
  const indoor = cards.find((card) => card.method === METHOD_START_INDOORS);
  assert.equal(indoor?.dimmed, true);
  assert.equal(indoor?.best, false);
  const best = cards.find((card) => card.best);
  assert.equal(best?.method, METHOD_DIRECT);
});

test("grow room always viable", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, true, false, false, TODAY);
  const r = viability("2026-01-02", METHOD_DIRECT, PLACE_GROW_ROOM, snap);
  assert.equal(isViable(r), true);
  assert.equal(viableRanges(METHOD_DIRECT, PLACE_GROW_ROOM, snap).length, 0);
});

test("missing sheet data is viable", () => {
  const snap = computeWindows({}, FROST_VIABLE, METHOD_DIRECT, "bogus", 0, false, false, false, false, TODAY);
  assert.equal(snap.windows.length, 0);
  assert.equal(isViable(viability("2026-07-01", METHOD_DIRECT, PLACE_OUTSIDE, snap)), true);
});

test("direct seed edges inclusive", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const w = snap.windows[0];
  assert.equal(isViable(viability(w.start, METHOD_DIRECT, PLACE_OUTSIDE, snap)), true);
  assert.equal(isViable(viability(w.end, METHOD_DIRECT, PLACE_OUTSIDE, snap)), true);
  const before = viability(add(w.start, -1), METHOD_DIRECT, PLACE_OUTSIDE, snap);
  assert.equal(isViable(before), false);
  assert.equal(before.window, WINDOW_OUTDOOR);
});

test("transplant and bought start use outdoor window", () => {
  for (const method of [METHOD_TRANSPLANT, METHOD_BOUGHT]) {
    const snap = computeWindows(tomato(), FROST_VIABLE, method, "vegetable", 0, false, false, false, false, TODAY);
    const w = snap.windows[0];
    if (method === METHOD_BOUGHT) assert.equal(w.kind, "transplant");
    assert.equal(isViable(viability(w.start, method, PLACE_OUTSIDE, snap)), true);
    assert.equal(isViable(viability(add(w.end, 1), method, PLACE_OUTSIDE, snap)), false);
  }
});

test("frost conflicts are red", () => {
  const sow = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const frostSow = viability("2026-01-10", METHOD_DIRECT, PLACE_OUTSIDE, sow);
  assert.equal(isProblem(frostSow), true);
  assert.equal(frostSow.status, NOT_POSSIBLE);
  assert.equal(frostSow.reason, REASON_FROST_START);
});

test("prefer viable picks in-zone date", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, TODAY);
  const picked = preferViable("2026-01-05", METHOD_START_INDOORS, PLACE_OUTSIDE, snap, TODAY);
  assert.ok(picked && picked >= TODAY);
  assert.equal(inSpans(viableRanges(METHOD_START_INDOORS, PLACE_OUTSIDE, snap), picked), true);
});

test("december opens next year season", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, DECEMBER);
  assert.equal(snap.openYear, 2027);
  const zone = viableRanges(METHOD_START_INDOORS, PLACE_OUTSIDE, snap);
  assert.ok(zone.some((span) => span.start.startsWith("2027")));
});

test("greenhouse stretch is viable where outdoor is not", () => {
  const out = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const gh = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, true, false, TODAY);
  const early = add(out.windows[0].start, -1);
  assert.equal(isViable(viability(early, METHOD_DIRECT, PLACE_OUTSIDE, out)), false);
  if (inAny(gh.windows, early)) {
    const ghEarly = viability(early, METHOD_DIRECT, PLACE_GREENHOUSE, gh);
    assert.ok(isViable(ghEarly) || isProblem(ghEarly));
  }
  const winter = viability("2026-01-05", METHOD_DIRECT, PLACE_GREENHOUSE, gh);
  if (!inAny(gh.windows, "2026-01-05")) {
    assert.equal(isViable(winter), false);
    assert.ok(winter.window === WINDOW_FROST || winter.window === WINDOW_GREENHOUSE);
  }
});

test("stair-step each planting judged on its date", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const draft = new SeasonBuilderDraft();
  draft.method = METHOD_DIRECT;
  draft.startedOn = snap.windows[0].start;
  draft.stairStep = true;
  draft.everyWeeks = 8;
  draft.times = 3;
  draft.generate(tomato(), "");
  const rows = forDraft(draft, snap);
  assert.equal(rows.length, 3);
  assert.equal(isViable(rows[0]), true);
  assert.ok(outsideCount(rows) >= 1);
  assert.ok(firstOutsideIndex(rows) > 0);
  assert.equal(flags(rows).length, 3);
  assert.equal(flags(rows)[0], false);
});

test("lettuce and carrot direct sow around last frost", () => {
  for (const plant of [lettuce(), carrot()]) {
    const snap = computeWindows(plant, FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
    const w = snap.windows[0];
    const atStart = viability(w.start, METHOD_DIRECT, PLACE_OUTSIDE, snap);
    assert.ok(isViable(atStart) || isProblem(atStart));
    assert.equal(isViable(viability(add(w.start, -1), METHOD_DIRECT, PLACE_OUTSIDE, snap)), false);
  }
});

test("indoor start winter is not viable", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_START_INDOORS, "vegetable", 0, false, false, false, false, TODAY);
  const winter = viability("2026-01-05", METHOD_START_INDOORS, PLACE_OUTSIDE, snap);
  assert.equal(isViable(winter), false);
  assert.ok(winter.window === WINDOW_FROST || winter.window === WINDOW_INDOOR);
  assert.equal(inAny(snap.windows, "2026-01-05"), false);
});

test("zone matches viability day by day for tomato sow", () => {
  const snap = computeWindows(tomato(), FROST_VIABLE, METHOD_DIRECT, "vegetable", 0, false, false, false, false, TODAY);
  const zone = viableRanges(METHOD_DIRECT, PLACE_OUTSIDE, snap);
  let day = snap.span.start;
  while (day <= snap.span.end) {
    const inZone = inSpans(zone, day);
    const r = viability(day, METHOD_DIRECT, PLACE_OUTSIDE, snap);
    if (zone.length === 0) assert.ok(isViable(r) || isProblem(r));
    else if (inZone) assert.notEqual(r.status, OUTSIDE_WINDOW);
    else assert.ok(isProblem(r) || r.status === OUTSIDE_WINDOW);
    day = add(day, 1);
  }
});

test("dim reasons use the app sentences", () => {
  assert.equal(dimNote("short"), "Not great here: too short a season.");
  assert.equal(dimNote("no_indoor"), "No indoor-start window on this plant.");
  assert.equal(dimNote("no_sow"), "No outdoor sow window in your area.");
  assert.equal(dimNote("mystery"), "");
  assert.equal(methodBest("Tomato"), "Best for Tomato in your area");
});

test("seed rack subtitles only when names collide", () => {
  const alone = rackLines([{ name: "Tomato", variety: "Cherokee", cardName: "", createdAt: "" }]);
  assert.equal(alone[0].subtitle, "");
  const shared = rackLines([
    { name: "Tomato", variety: "Cherokee", cardName: "", createdAt: "" },
    { name: "Tomato", variety: "", cardName: "Tomato", createdAt: "2026-03-02T00:00:00Z" },
  ]);
  assert.equal(shared[0].subtitle, "Cherokee");
  assert.equal(shared[1].subtitle, "Added Mar 2");
});

function baseDraft() {
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = "t";
  draft.plantName = "Lettuce";
  draft.method = METHOD_DIRECT;
  draft.startedOn = TODAY;
  return draft;
}

function add(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
