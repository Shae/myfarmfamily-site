import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { seasonZoomCss, todayScrollLeft } from "./season-chart";

test("today's marker scrolls clear of the pinned plant names", () => {
  assert.equal(todayScrollLeft(500, 400, 1200, 160), 340);
  assert.equal(todayScrollLeft(80, 400, 1200, 160), 0);
  assert.equal(todayScrollLeft(1100, 400, 1200, 160), 800);
  assert.equal(todayScrollLeft(500, 400, 1200, 0), 500);
  assert.equal(todayScrollLeft(Number.NaN, 400, 1200, 160), 0);
});

test("zoomed chart width keeps the pinned column beside the visible days", () => {
  assert.equal(seasonZoomCss(2), "calc(2 * (100% - var(--mff-season-pin)) + var(--mff-season-pin))");
  assert.equal(seasonZoomCss(0), "calc(1 * (100% - var(--mff-season-pin)) + var(--mff-season-pin))");
});

test("pinned plant names use a solid card background", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const rule = css.match(/\.mff-season-pin\s*\{[^}]+\}/)?.[0] ?? "";
  assert.match(rule, /position:\s*sticky/);
  assert.match(rule, /left:\s*0/);
  assert.match(rule, /z-index:\s*4/);
  assert.match(rule, /background-color:\s*var\(--mff-card\)/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(rule), false);
  const chart = readFileSync(new URL("../components/SeasonChart.tsx", import.meta.url), "utf8");
  assert.equal(chart.includes("mff-season-pin"), true);
  assert.equal(chart.includes("todayScrollLeft"), true);
  assert.equal(chart.includes("seasonZoomCss"), true);
});
