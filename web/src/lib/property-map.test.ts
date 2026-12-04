import assert from "node:assert/strict";
import test from "node:test";
import { parseMapPoints, shapeKind } from "./property-map";

test("map points stay in the 0 to 1 image space", () => {
  const points = parseMapPoints([
    [0.2, 0.3],
    [-1, 2],
    ["nope", 0.5],
  ]);
  assert.deepEqual(points, [
    { x: 0.2, y: 0.3 },
    { x: 0, y: 1 },
  ]);
  assert.equal(shapeKind("building"), "building");
  assert.equal(shapeKind("road"), "property");
});
