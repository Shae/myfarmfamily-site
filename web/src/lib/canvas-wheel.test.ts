import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { bindWheelZoom } from "./canvas-wheel";

test("wheel zoom uses a non-passive listener and cancels the page scroll", () => {
  const added: { type: string; opts: AddEventListenerOptions | boolean | undefined; fn: ((event: WheelEvent) => void) | null } = {
    type: "",
    opts: undefined,
    fn: null,
  };
  let removed = false;
  const node = {
    addEventListener(type: string, fn: (event: WheelEvent) => void, opts?: AddEventListenerOptions | boolean) {
      added.type = type;
      added.opts = opts;
      added.fn = fn;
    },
    removeEventListener() {
      removed = true;
    },
  };
  const off = bindWheelZoom(node as unknown as Element, () => {});
  assert.equal(added.type, "wheel");
  assert.deepEqual(added.opts, { passive: false });
  let prevented = false;
  added.fn?.({ preventDefault() { prevented = true; } } as WheelEvent);
  assert.equal(prevented, true);
  off();
  assert.equal(removed, true);
});

test("bed designer and property map attach the native wheel listener", () => {
  const wheel = readFileSync(new URL("./canvas-wheel.ts", import.meta.url), "utf8");
  const bed = readFileSync(new URL("../components/BedDesigner.tsx", import.meta.url), "utf8");
  const map = readFileSync(new URL("../components/PropertyMap.tsx", import.meta.url), "utf8");
  assert.match(wheel, /passive:\s*false/);
  assert.match(wheel, /preventDefault\(\)/);
  assert.match(wheel, /removeEventListener\("wheel"/);
  assert.match(bed, /bindWheelZoom\(/);
  assert.match(map, /bindWheelZoom\(/);
  assert.doesNotMatch(bed, /onWheel=/);
  assert.doesNotMatch(map, /onWheel=/);
});
