import assert from "node:assert/strict";
import test from "node:test";
import { excluded, composeNames, suggestions, body, core, custom } from "./bulk-log-kinds";
import {
  ADD,
  SHOW_HIDDEN,
  TILE,
  catalogChoices,
  hidden,
  hiddenCsv,
  hide,
  merge,
  moveRows,
  orderCsv,
  parse,
  rows,
  show,
} from "./bulk-tile-layout";

test("hidden tiles persist after reload", () => {
  const saved = hide(parse("feed,water,clean", ""), "water");
  const order = orderCsv(saved);
  const hiddenKeys = hiddenCsv(saved);
  const loaded = parse(order, hiddenKeys);
  assert.equal(hidden(loaded, "water"), true);
  assert.equal(hidden(loaded, "feed"), false);
  assert.equal(orderCsv(loaded), "feed,water,clean");
  assert.equal(hiddenCsv(loaded), "water");
  const list = rows(choices(), loaded, false);
  assert.equal(list[0].type, TILE);
  assert.equal(list[0].choice?.kind, "feed");
  assert.equal(list[1].type, TILE);
  assert.equal(list[1].choice?.kind, "clean");
  assert.equal(list[2].type, SHOW_HIDDEN);
  assert.equal(list[3].type, ADD);
});

test("edit mode lists hidden tiles and move persists", () => {
  const hiddenSnap = hide(parse("feed,water,clean", ""), "clean");
  const editing = rows(choices(), hiddenSnap, true);
  assert.equal(editing.length, 4);
  assert.equal(editing[2].choice?.kind, "clean");
  const moved = moveRows(hiddenSnap, choices(), true, 0, 1);
  assert.equal(orderCsv(moved), "water,feed,clean");
});

test("show brings a hidden tile back", () => {
  const hiddenSnap = hide(parse("feed,water", ""), "feed");
  const shown = show(hiddenSnap, "feed");
  assert.equal(hidden(shown, "feed"), false);
  const list = rows(choices(), shown, false);
  assert.equal(list[0].choice?.kind, "feed");
  assert.equal(list[list.length - 1].type, ADD);
  assert.equal(list.length, 4);
});

test("harvest and weights stay out", () => {
  assert.equal(excluded("med"), false);
  assert.equal(excluded("harvest"), true);
  assert.equal(excluded("body weight"), true);
  assert.equal(excluded("feed"), false);
  assert.equal(excluded("walk"), false);
  assert.equal(core("water"), true);
  assert.equal(core("walk"), false);
  assert.equal(custom("Hay", { starter: false }), true);
  assert.equal(custom("walk", { starter: true }), false);
  assert.equal(custom("feed", null), false);
});

test("whatGrid is basics then presets without dupes", () => {
  const names = composeNames(["walk", "feed", "water", "groom", "play"], ["groom", "feed"], []);
  assert.deepEqual(names, ["walk", "feed", "water", "groom"]);
});

test("missing basics stay out and presets still appear", () => {
  const names = composeNames(["feed", "bath"], ["bath"], []);
  assert.deepEqual(names, ["feed", "bath"]);
});

test("suggestions skip existing kinds", () => {
  const ideas = suggestions(["brush", "Walk", "Trim nails"]);
  assert.equal(ideas.includes("Brush"), false);
  assert.equal(ideas.includes("Trim nails"), false);
  assert.equal(ideas.includes("Clean cage"), true);
  assert.equal(ideas.includes("Give treat"), true);
});

test("note appends to the label", () => {
  assert.equal(body("Fed", "  "), "Fed");
  assert.equal(body("Fed", " extra hay "), "Fed — extra hay");
});

test("catalog keeps builtin labels and adds custom kinds from storage", () => {
  const stored = merge(parse("hay,feed", "water"), [
    { kind: "feed", label: "Feed" },
    { kind: "water", label: "Water" },
    { kind: "hay", label: "Hay" },
  ]);
  const list = catalogChoices(
    [
      { kind: "feed", label: "Feed" },
      { kind: "water", label: "Water" },
    ],
    stored,
  );
  assert.deepEqual(
    list.map((row) => row.kind),
    ["feed", "water", "hay"],
  );
});

function choices() {
  return [
    { kind: "feed", label: "Fed" },
    { kind: "water", label: "Watered" },
    { kind: "clean", label: "Cleaned" },
  ];
}
