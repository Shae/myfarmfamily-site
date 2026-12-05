import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { realtimeFilter, STAFF_REALTIME, staffReplyFeedbackId } from "./live-sync";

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
  location_shares: ["owner_id"],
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

test("the read() wrapper and realtime subscriptions name the owner column", () => {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    const source = readFileSync(file, "utf8");
    const pattern = /\bread\(\s*["']([a-z_]+)["']/g;
    for (const match of source.matchAll(pattern)) {
      const table = match[1];
      const columns = OWNERS[table];
      if (!columns || match.index == null) continue;
      const snippet = source.slice(match.index, source.indexOf(";", match.index) + 1);
      const filtered = columns.some((column) => snippet.includes(`.eq("${column}"`) || snippet.includes(`.eq('${column}'`));
      if (!filtered) misses.push(`${file.slice(root.pathname.length)} read(${table})`);
    }
  }
  assert.deepEqual(misses, []);

  const live = readFileSync(new URL("./live-sync.ts", import.meta.url), "utf8");
  assert.match(live, /realtimeFilter\(table, userId\)/);
  assert.match(live, /filter === null\) continue/);
  assert.equal(realtimeFilter("messages", "me"), "recipient_id=eq.me");
  assert.equal(realtimeFilter("profiles", "me"), "id=eq.me");
  assert.equal(realtimeFilter("feedback", "me"), "user_id=eq.me");
  assert.equal(realtimeFilter("feedback_replies", "me"), undefined);
  assert.equal(STAFF_REALTIME.feedback_replies, undefined);
  assert.equal(realtimeFilter("store_wallets", ""), null);
  assert.equal(realtimeFilter("pets", "me"), undefined);
  assert.match(live, /table: "feedback"/);
  assert.match(live, /event: "UPDATE"/);
  assert.doesNotMatch(live, /"feedback_replies"/);
  for (const table of ["messages", "feedback", "store_wallets", "store_entitlements", "profiles"]) {
    assert.ok(STAFF_REALTIME[table]);
  }
  assert.equal(staffReplyFeedbackId({ new: { id: "f1", last_staff_reply_at: "2026-12-05T00:00:00Z" }, old: { last_staff_reply_at: null } }), "f1");
  assert.equal(
    staffReplyFeedbackId({
      new: { id: "f1", last_staff_reply_at: "2026-12-05T00:00:00Z" },
      old: { last_staff_reply_at: "2026-12-05T00:00:00Z" },
    }),
    null,
  );
});

test("sales are filtered by the farm owner, not whoever logged the sale", () => {
  const source = readFileSync(new URL("./farm-records.ts", import.meta.url), "utf8");
  const start = source.indexOf("export async function loadSales");
  const snippet = source.slice(start, source.indexOf("export async function loadKeys"));
  assert.match(snippet, /\.eq\("owner_id", me\)/);
  assert.doesNotMatch(snippet, /\.eq\("user_id"/);
  assert.equal(OWNERS.sales, undefined);
});


test("dashboard sales and costs are filtered by the farm owner", () => {
  const source = readFileSync(new URL("./dashboard-load.ts", import.meta.url), "utf8");
  const sales = source.slice(source.indexOf('from("sales")'), source.indexOf('from("sales")') + 280);
  const costs = source.slice(source.indexOf('from("pet_expenses")'), source.indexOf('from("pet_expenses")') + 280);
  assert.match(sales, /\.eq\("owner_id", userId\)/);
  assert.match(costs, /\.eq\("owner_id", userId\)/);
  assert.doesNotMatch(sales, /\.eq\("user_id"/);
});

test("costs are filtered by the farm owner", () => {
  const source = readFileSync(new URL("./farm-records.ts", import.meta.url), "utf8");
  const start = source.indexOf("export async function loadExpenses");
  const snippet = source.slice(start, source.indexOf("export async function loadSales"));
  assert.match(snippet, /\.eq\("owner_id", me\)/);
  assert.doesNotMatch(snippet, /\.eq\("user_id"/);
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
