import assert from "node:assert/strict";
import test from "node:test";
import { bedFit, panBed } from "./bed-camera";

test("a zoomed bed pans 1:1 until an image edge", () => {
  const viewW = 400;
  const viewH = 300;
  const fit = bedFit(viewW, viewH, 96, 48);
  const scale = fit.scale * 4;
  const start = { x: -20, y: -10 };
  const moved = panBed(12, -8, viewW, viewH, 96, 48, scale, start.x, start.y);
  assert.equal(moved.x, start.x + 12);
  assert.equal(moved.y, start.y - 8);
  const past = panBed(5000, 0, viewW, viewH, 96, 48, scale, start.x, start.y);
  assert.equal(past.x, 0);
  const bedW = 96 * scale;
  const left = panBed(-5000, 0, viewW, viewH, 96, 48, scale, start.x, start.y);
  assert.equal(left.x, viewW - bedW);
});

test("fit zoom still allows a little pan", () => {
  const fit = bedFit(400, 300, 96, 48);
  const nudged = panBed(20, 0, 400, 300, 96, 48, fit.scale, fit.x, fit.y);
  assert.equal(nudged.x, fit.x + 20);
});
