import assert from "node:assert/strict";
import test from "node:test";
import { applySep, cellX, cellY, clampSep, defaultGrid, isGrouped, reform, rowPitch, stamp } from "./bed-groups";
import { dropSpot, reflow, rotateBy, rotateTo } from "./bed-group-grid";
import { BedHistory, HISTORY_OK, checkHistory, redoApply, undoApply } from "./bed-history";
import { copyPlacement, emptyPlacement, STATUS_PLAN, STATUS_PLANTED } from "./bed-placement";
import { expectedCount, remaining, unplacedList, type UnplacedPlanting } from "./bed-unplaced";
import { CROWD_LIGHT, CROWD_WARN, RuleHash, crowd, fullRecheck, glowFor, recheckInto, recheckMany, spacingRadius, avoidRadius, type RulePlant } from "./bed-rules";
import { containsPt, parseBedShape, rectShape, shapeToJson } from "./bed-shape";
import { warningCount, warningPanel } from "./bed-warnings";

test("a rectangle bed is 96 by 48 inches unless the outline says otherwise", () => {
  const outline = parseBedShape({ v: 1, kind: "rect", w: 120, h: 36, points: [] });
  assert.equal(outline?.w, 120);
  assert.equal(outline?.h, 36);
  assert.equal(outline?.points.length, 4);
  assert.equal(containsPt(outline!, 10, 10), true);
  assert.equal(containsPt(outline!, 200, 10), false);
});

test("a new rectangle serializes as BedShape v1", () => {
  const json = shapeToJson(rectShape(96, 48));
  assert.equal(json.v, 1);
  assert.equal(json.kind, "rect");
  assert.equal(json.w, 96);
  assert.deepEqual((json.points as number[][])[2], [96, 48]);
});

test("spacing radius falls back", () => {
  assert.equal(spacingRadius(null, null, null), 6);
  assert.equal(spacingRadius(10, 20, 30), 5);
  assert.equal(spacingRadius(null, 8, 30), 4);
  assert.equal(spacingRadius(null, null, 18), 9);
  assert.equal(avoidRadius(10), 36);
  assert.equal(avoidRadius(20), 40);
});

test("crowding bands", () => {
  assert.equal(crowd(20, 10), "OK");
  assert.equal(crowd(10, 10), "OK");
  assert.equal(crowd(9, 10), "LIGHT");
  assert.equal(crowd(7, 10), "WARN");
  assert.equal(crowd(5, 10), "BAD");
  assert.equal(CROWD_LIGHT, 0.85);
  assert.equal(CROWD_WARN, 0.6);
});

test("avoid pair and companion glow", () => {
  const bed = rectShape(120, 120);
  const plants = [plant("a", "Tomato", "tomato", 20, 20, 6, "fennel", null), plant("b", "Fennel", "fennel", 24, 20, 6, null, "tomato")];
  const r = fullRecheck(plants, bed, true);
  assert.ok(r.avoidCount >= 1);
  assert.equal(glowFor(r, "a").error, true);
  assert.equal(glowFor(r, "b").error, true);

  const friends = [plant("c", "Basil", "basil", 40, 40, 6, null, null), plant("d", "Tomato", "tomato", 60, 40, 6, null, null)];
  friends[0].companionKeys.push("tomato");
  friends[1].companionKeys.push("basil");
  const g = fullRecheck(friends, bed, true);
  assert.equal(glowFor(g, "c").success, true);
  assert.equal(glowFor(g, "c").error, false);
});

test("no warnings when unscaled", () => {
  const bed = rectShape(40, 40);
  bed.scale = "none";
  const plants = [plant("a", "A", "a", 10, 10, 8, null, null), plant("b", "B", "b", 11, 10, 8, null, null)];
  const r = fullRecheck(plants, bed, false);
  assert.equal(r.warnCount, 0);
});

test("avoid text and worst first", () => {
  const bed = rectShape(200, 200);
  const plants = [
    plant("t", "Tomato", "tomato", 20, 20, 6, null, "fennel"),
    plant("f", "Fennel", "fennel", 24, 20, 6, "tomato", null),
    plant("c1", "Carrot", "carrot", 80, 80, 6, null, null),
    plant("c2", "Carrot", "carrot", 84, 80, 6, null, null),
    plant("p", "Pepper", "pepper", 2, 2, 10, null, null),
  ];
  const lines = warningPanel(fullRecheck(plants, bed, true));
  assert.ok(lines.length >= 2);
  assert.equal(lines[0].message, "Tomato and Fennel: keep apart");
  assert.ok(lines.some((line) => line.message.startsWith("Carrot crowded") && line.message.includes("%")));
  assert.ok(lines.some((line) => line.message === "Pepper over the edge"));
  assert.equal(lines.every((line) => line.kind !== "COMPANION"), true);
  assert.equal(warningCount(lines), lines.length);
});

test("same type cluster uses count", () => {
  const bed = rectShape(400, 400);
  const plants = [
    plant("a", "Carrot", "c", 40, 40, 8, null, null),
    plant("b", "Carrot", "c", 42, 40, 8, null, null),
    plant("c", "Carrot", "c", 44, 40, 8, null, null),
  ];
  const lines = warningPanel(fullRecheck(plants, bed, true));
  assert.equal(lines.length, 1);
  assert.ok(lines[0].message.startsWith("Carrot x3 crowded"));
  assert.ok(lines[0].ids.length >= 3);
});

test("companions are not panel rows", () => {
  const bed = rectShape(120, 120);
  const plants = [plant("c", "Basil", "basil", 40, 40, 6, "tomato", null), plant("d", "Tomato", "tomato", 60, 40, 6, "basil", null)];
  plants[0].companionKeys.push("tomato");
  plants[1].companionKeys.push("basil");
  plants[0].avoidKeys = [];
  plants[1].avoidKeys = [];
  const r = fullRecheck(plants, bed, true);
  assert.equal(glowFor(r, "c").success, true);
  assert.equal(warningPanel(r).length, 0);
});

test("reform uses the common origin when members disagree", () => {
  const members = [];
  for (let r = 0; r < 3; r += 1) {
    const row = emptyPlacement();
    row.id = `m${r}`;
    stamp(row, "g1", r, 0, 3, 1, r === 0 ? 10 : 40, 5, 0, 0);
    members.push(row);
  }
  reform(members, 12, 12);
  for (const row of members) {
    assert.equal(row.groupOriginXIn, 40);
    assert.equal(row.xIn, 40);
  }
  assert.equal(members[2].yIn, 5 + 24);
});

test("group defaults and pitch", () => {
  assert.deepEqual(defaultGrid(4), [1, 10]);
  assert.deepEqual(defaultGrid(6), [2, 3]);
  assert.equal(rowPitch(18, 10), 18);
  assert.equal(rowPitch(null, 10), 10);
  assert.equal(applySep(10, 50), 15);
  assert.equal(applySep(10, -50), 5);
  assert.equal(applySep(10, 100), 20);
  assert.equal(applySep(10, -80), 5);
  assert.equal(clampSep(-80), -50);
  assert.equal(cellX(10, 20, 0, 0, 0, 8, 12), 10);
  assert.equal(cellY(10, 20, 0, 0, 1, 8, 12), 20);
  assert.equal(cellX(10, 20, 0, 0, 1, 8, 12), 18);
  assert.equal(cellY(10, 20, 0, 1, 0, 8, 12), 32);
});

test("reflow grows and shrinks a group grid", () => {
  const members = grid(1, 2, false);
  const grown = reflow(members, 2, 2, 10, 10, "n");
  assert.equal(grown.keep.length, 2);
  assert.equal(grown.add.length, 2);
  assert.equal(grown.drop.length, 0);
  assert.equal(grown.keep[0].groupRows, 2);
  assert.equal(grown.add[0].groupRow, 1);

  const shrink = [];
  shrink.push(cell("a", 0, 0, false));
  const planted = cell("b", 0, 1, true);
  planted.xIn = 40;
  planted.yIn = 8;
  shrink.push(planted);
  shrink.push(cell("c", 1, 0, false));
  shrink.push(cell("d", 1, 1, false));
  const out = reflow(shrink, 1, 1, 10, 10, "n");
  assert.equal(out.keep.length, 2);
  assert.equal(out.keep[0].id, "a");
  assert.equal(out.keep[1].id, "b");
  assert.equal(out.drop.length, 2);
  assert.equal(planted.xIn, 40);
  assert.equal(planted.yIn, 8);
  assert.equal(isGrouped(planted), false);
});

test("rotate moves plan around origin and leaves planted", () => {
  const plan = cell("a", 0, 1, false);
  plan.xIn = 10;
  plan.yIn = 0;
  const planted = cell("b", 1, 0, true);
  planted.xIn = 3;
  planted.yIn = 9;
  const members = [plan, planted];
  rotateTo(members, 90, 10, 10);
  assert.equal(plan.groupAngleDeg, 90);
  assert.equal(Math.round(plan.xIn), 0);
  assert.equal(Math.round(plan.yIn), 10);
  assert.equal(planted.xIn, 3);
  assert.equal(planted.yIn, 9);
  rotateBy(members, 90, 10, 10);
  assert.equal(plan.groupAngleDeg, 180);
  assert.equal(Math.round(plan.xIn), -10);
  assert.equal(Math.round(plan.yIn), 0);
});

test("drop spot without a shape is 6, 6", () => {
  assert.deepEqual(dropSpot(null, null), [6, 6]);
});

test("history undo redo and max 50", () => {
  const history = new BedHistory();
  const a = emptyPlacement();
  a.id = "1";
  a.xIn = 1;
  const b = copyPlacement(a);
  b.xIn = 2;
  assert.equal(history.push([a], [b], null, null, false), true);
  const step = history.takeUndo();
  assert.ok(step);
  assert.equal(checkHistory(step, [b], null, true), HISTORY_OK);
  const apply = undoApply(step!);
  assert.equal(apply.save[0].xIn, 1);
  history.takeRedo();
  const redone = redoApply(step!);
  assert.equal(redone.save[0].xIn, 2);
  for (let i = 0; i < 60; i += 1) history.push([a], [b], null, null, false);
  assert.equal(history.undoSize(), 50);
});

test("unplaced tray counts planted spots only", () => {
  const carrot: UnplacedPlanting = planting("c1", "direct", "Sown", 0);
  assert.equal(expectedCount(carrot), 0);
  const tomato: UnplacedPlanting = planting("t1", "existing", "Established", 0);
  assert.equal(expectedCount(tomato), 1);
  tomato.countNow = 4;
  assert.equal(expectedCount(tomato), 4);
  tomato.countNow = 3;
  const places = [planted("s1", "t1", ""), planted("s2", "t1", "")];
  assert.equal(remaining(tomato, "", places), 1);
  const plan = planted("s1", "t1", "");
  plan.status = STATUS_PLAN;
  tomato.countNow = 1;
  assert.equal(remaining(tomato, "", [plan]), 1);
  const draft = planted("s1", "t1", "draft");
  assert.equal(remaining(tomato, "", [draft]), 1);
  assert.equal(remaining(tomato, "draft", [draft]), 0);
  const other = planting("t1", "existing", "Established", 1);
  other.areaId = "other";
  assert.equal(unplacedList("a1", "", [other], [], new Map()).length, 0);
});

test("recheck many stays bounded", () => {
  const bed = rectShape(400, 400);
  const plants: RulePlant[] = [];
  for (let i = 0; i < 80; i += 1) {
    plants.push(plant(`p${i}`, `P${i}`, "crop", 20 + (i % 20) * 18, 20 + Math.floor(i / 20) * 18, 6, null, null));
  }
  const hash = new RuleHash();
  hash.rebuild(plants);
  const r = recheckMany(hash, plants.map((_, i) => i), bed, true);
  assert.ok(r.warnCount >= 0);
  const live = emptyRule();
  recheckInto(hash, 0, bed, true, live);
  assert.ok(live.warnCount >= 0);
});

function emptyRule() {
  return { issues: [], glows: new Map(), warnCount: 0, avoidCount: 0, crowdCount: 0, edgeCount: 0 };
}

function plant(id: string, name: string, starter: string, x: number, y: number, r: number, companion: string | null, avoid: string | null): RulePlant {
  return {
    id,
    typeId: starter,
    name,
    commonName: name,
    starterId: starter,
    x,
    y,
    spacingR: r,
    companionKeys: companion ? [companion] : [],
    avoidKeys: avoid ? [avoid] : [],
  };
}

function cell(id: string, row: number, col: number, planted: boolean) {
  const out = emptyPlacement();
  out.id = id;
  out.status = planted ? STATUS_PLANTED : STATUS_PLAN;
  stamp(out, "g1", row, col, 2, 2, 0, 0, 0, 0);
  out.xIn = cellX(0, 0, 0, row, col, 10, 10);
  out.yIn = cellY(0, 0, 0, row, col, 10, 10);
  return out;
}

function grid(rows: number, cols: number, planted: boolean) {
  const out = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) out.push(cell(`${r}-${c}`, r, c, planted));
  }
  return out;
}

function planting(id: string, method: string, stage: string, count: number): UnplacedPlanting {
  return {
    id,
    areaId: "a1",
    plantTypeId: "type-1",
    label: "Tomato",
    status: "active",
    method,
    stage,
    countNow: count,
    countStart: count,
    startedOn: "",
  };
}

function planted(id: string, plantingId: string, layoutId: string) {
  const row = emptyPlacement();
  row.id = id;
  row.areaId = "a1";
  row.plantingId = plantingId;
  row.layoutId = layoutId;
  row.status = STATUS_PLANTED;
  return row;
}
