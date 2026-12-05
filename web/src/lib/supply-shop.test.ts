import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { shopListDenied } from "./farm-records";

test("supply_shopping is never selected; lists go through supply_shop_list", () => {
  const root = new URL("../", import.meta.url);
  const hits: string[] = [];
  for (const file of walk(root.pathname)) {
    if (file.endsWith("supply-shop.test.ts")) continue;
    const source = readFileSync(file, "utf8");
    if (source.includes('.from("supply_shopping")') || source.includes(".from('supply_shopping')")) hits.push(file);
    if (source.includes('read("supply_shopping"') || source.includes("read('supply_shopping'")) hits.push(file);
  }
  assert.deepEqual(hits, []);
});

test("a locked or unseen Place counts as no shopping rows", () => {
  assert.equal(shopListDenied("not allowed"), true);
  assert.equal(shopListDenied("supplies_locked"), true);
  assert.equal(shopListDenied("42501 supplies_locked"), true);
  assert.equal(shopListDenied("Couldn't load the shopping list."), false);
});

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}
