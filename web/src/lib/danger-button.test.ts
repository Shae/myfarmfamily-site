import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/** Selectors that are exactly `.btn.danger`, not a scoped descendant. */
function unscopedDangerBodies(css: string): string[] {
  const bodies: string[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].split(",").map((selector) => selector.trim());
    if (selectors.includes(".btn.danger")) bodies.push(match[2]);
  }
  return bodies;
}

test(".btn.danger is outlined once, so a later global fill cannot restyle Delete", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const bodies = unscopedDangerBodies(css);
  assert.equal(bodies.length, 1);
  const body = bodies[0];
  assert.match(body, /background:\s*transparent\s*;/);
  assert.match(body, /color:\s*var\(--mff-danger\)\s*!important\s*;/);
  assert.match(body, /border:\s*1px solid var\(--mff-danger\)\s*;/);
  assert.equal(/background:\s*var\(--mff-danger\)/.test(body), false);
  assert.equal(/var\(--mff-fab-icon\)/.test(body), false);
});
