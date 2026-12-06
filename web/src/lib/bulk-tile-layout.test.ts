import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { excluded, composeNames, suggestions, body, core, custom } from "./bulk-log-kinds";
import {
  ADD,
  SHOW_HIDDEN,
  TILE,
  catalogChoices,
  customName,
  dropIndex,
  hidden,
  hiddenCsv,
  hide,
  merge,
  moveRows,
  orderCsv,
  parse,
  rememberCustom,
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
  assert.equal(editing.some((row) => row.type === SHOW_HIDDEN), false);
  const moved = moveRows(hiddenSnap, choices(), true, 0, 1);
  assert.equal(orderCsv(moved), "water,feed,clean");
});

test("show-hidden is only when not editing and any tile is hidden", () => {
  const stored = hide(parse("feed,water,clean", ""), "water");
  const idle = rows(choices(), stored, false);
  assert.equal(idle.map((row) => row.type).join(","), `${TILE},${TILE},${SHOW_HIDDEN},${ADD}`);
  assert.equal(idle[0].choice?.kind, "feed");
  assert.equal(idle[1].choice?.kind, "clean");
  const editing = rows(choices(), stored, true);
  assert.equal(editing.map((row) => row.type).join(","), `${TILE},${TILE},${TILE},${ADD}`);
  assert.equal(editing[1].choice?.kind, "water");
  const noneHidden = rows(choices(), parse("feed,water,clean", ""), false);
  assert.equal(noneHidden.some((row) => row.type === SHOW_HIDDEN), false);
  assert.equal(noneHidden.at(-1)?.type, ADD);
});

test("moveRows skips add and show-hidden drop targets", () => {
  const stored = hide(parse("feed,water,clean", ""), "water");
  const idle = rows(choices(), stored, false);
  assert.equal(idle[2].type, SHOW_HIDDEN);
  assert.equal(idle[3].type, ADD);
  assert.equal(orderCsv(moveRows(stored, choices(), false, 0, 2)), orderCsv(stored));
  assert.equal(orderCsv(moveRows(stored, choices(), false, 0, 3)), orderCsv(stored));
  const editing = rows(choices(), stored, true);
  assert.equal(editing.at(-1)?.type, ADD);
  assert.equal(orderCsv(moveRows(stored, choices(), true, 0, editing.length - 1)), orderCsv(stored));
});

test("custom names stay trimmed without title-case", () => {
  assert.equal(customName("  Smoke custom "), "Smoke custom");
  const stored = rememberCustom(parse("feed", ""), "  Smoke custom ");
  assert.equal(orderCsv(stored), "feed,Smoke custom");
  const loaded = parse(orderCsv(stored), "");
  const list = catalogChoices([{ kind: "feed", label: "Feed" }], loaded);
  const custom = list.find((row) => row.kind === "smoke custom");
  assert.equal(custom?.label, "Smoke custom");
  assert.equal(custom?.kind, "smoke custom");
  assert.equal(list.some((row) => row.label === "Smoke Custom"), false);
});

test("dropIndex picks the nearest tile and skips add and show-hidden", () => {
  const slots = [
    { index: 0, type: TILE, x: 0, y: 0, w: 92, h: 76 },
    { index: 1, type: TILE, x: 100, y: 0, w: 92, h: 76 },
    { index: 2, type: SHOW_HIDDEN, x: 0, y: 90, w: 200, h: 44 },
    { index: 3, type: ADD, x: 0, y: 140, w: 92, h: 76 },
  ];
  assert.equal(dropIndex(slots, 20, 30), 0);
  assert.equal(dropIndex(slots, 140, 30), 1);
  assert.equal(dropIndex(slots, 40, 160, 0), 1);
  assert.equal(dropIndex(slots, 40, 160, 1), 0);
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

test("log-many tiles use pointer capture, named hide, and sentence-case custom names", () => {
  const screen = readFileSync(new URL("../components/LogManyScreen.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(screen, /setPointerCapture/);
  assert.match(screen, /onPointerDown/);
  assert.match(screen, /pointermove/);
  assert.match(screen, /pointerup/);
  assert.match(screen, /pointercancel/);
  assert.doesNotMatch(screen, /draggable/);
  assert.match(screen, /autoFocus/);
  assert.match(screen, /autoCapitalize="sentences"/);
  assert.match(screen, /`Hide \$\{label\}`/);
  assert.match(screen, /`Show \$\{label\}`/);
  assert.match(screen, /listenEscape=\{!customOpen\}/);
  assert.match(screen, /Show hidden/);
  assert.match(screen, /setEditing\(true\)/);
  assert.match(screen, /rememberCustom/);
  assert.doesNotMatch(screen, /titleCase/);
  assert.doesNotMatch(screen, /Android app/);
  assert.doesNotMatch(screen, /on a phone/);
  assert.match(css, /min-width: 28px/);
  assert.match(css, /log-action-drop/);
  assert.match(css, /transform 250ms ease-out/);
  assert.match(css, /\.log-action-shift \{\s*transition: none/);
  const edit = css.match(/\.log-action-tile\.is-edit \{[^}]*\}/);
  assert.ok(edit);
  assert.doesNotMatch(edit[0], /120px/);
});

function choices() {
  return [
    { kind: "feed", label: "Fed" },
    { kind: "water", label: "Watered" },
    { kind: "clean", label: "Cleaned" },
  ];
}
