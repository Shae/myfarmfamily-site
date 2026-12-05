import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/** Tables whose select policy is `owner = me OR is_staff()`. A read must name the owner column. */
const OWNERS: Record<string, string[]> = {
  messages: ["recipient_id"],
  store_wallets: ["user_id"],
  store_entitlements: ["user_id"],
  store_ledger: ["user_id"],
  profiles: ["id"],
  storage_usage: ["user_id"],
  feedback: ["user_id"],
  content_reports: ["user_id"],
  gallery_photo_reports: ["user_id"],
};

test("staff-widened tables filter every select by the owner column", () => {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    const source = readFileSync(file, "utf8");
    const pattern = /\.from\(\s*["']([a-z_]+)["']\s*\)/g;
    for (const match of source.matchAll(pattern)) {
      const table = match[1];
      const columns = OWNERS[table];
      if (!columns || match.index == null) continue;
      const snippet = source.slice(match.index, source.indexOf(";", match.index) + 1);
      if (!snippet.includes(".select(")) continue;
      const filtered = columns.some((column) => snippet.includes(`.eq("${column}"`) || snippet.includes(`.eq('${column}'`) || snippet.includes(`.in("${column}"`) || snippet.includes(`.in('${column}'`));
      if (!filtered) misses.push(`${file.slice(root.pathname.length)} ${table}`);
    }
  }
  assert.deepEqual(misses, []);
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
