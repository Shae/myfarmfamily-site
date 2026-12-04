import assert from "node:assert/strict";
import test from "node:test";
import { insideOutline, outlineJson, parseBedOutline, rectOutline } from "./bed-designer";

test("a rectangle bed is 96 by 48 inches unless the outline says otherwise", () => {
  const outline = parseBedOutline({ v: 1, kind: "rect", w: 120, h: 36, points: [] });
  assert.equal(outline?.w, 120);
  assert.equal(outline?.h, 36);
  assert.equal(outline?.points.length, 4);
  assert.equal(insideOutline(outline!, 10, 10), true);
  assert.equal(insideOutline(outline!, 200, 10), false);
});

test("a new rectangle serializes as BedShape v1", () => {
  const json = outlineJson(rectOutline(96, 48));
  assert.equal(json.v, 1);
  assert.equal(json.kind, "rect");
  assert.equal(json.w, 96);
  assert.deepEqual((json.points as number[][])[2], [96, 48]);
});
