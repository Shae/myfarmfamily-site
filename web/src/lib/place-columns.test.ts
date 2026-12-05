import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { displayTierName, planTitle } from "./format";
import { planTable, type PlanRow } from "./plan-catalog";
import { storeBannerTitle } from "./store-products";

/** Live public.location_shares columns. There is no role column. */
const SHARE_COLUMNS = new Set([
  "id",
  "location_id",
  "owner_id",
  "shared_with_user_id",
  "invite_id",
  "created_at",
  "revoked_at",
  "revoked_by",
]);

/** Live public.areas columns. */
const AREA_COLUMNS = new Set([
  "id",
  "user_id",
  "location_id",
  "parent_id",
  "type_id",
  "type_version",
  "name",
  "icon",
  "photo_path",
  "sort",
  "profile_fields",
  "archived_at",
  "created_at",
  "updated_at",
  "bed_shape",
]);

test("every location_shares select uses only live columns", () => {
  assert.deepEqual(unknownColumns("location_shares", SHARE_COLUMNS), []);
});

test("every areas select uses only live columns", () => {
  assert.deepEqual(unknownColumns("areas", AREA_COLUMNS), []);
});

test("rendered web copy never shows the Cloud tier as bare Cloud", () => {
  assert.equal(storeBannerTitle("cloud"), "You're on Cloud Backed Account");
  assert.equal(displayTierName("Cloud"), "Cloud Backed Account");
  assert.equal(displayTierName("Cloud Backed Account"), "Cloud Backed Account");
  assert.equal(planTitle("cloud", "Cloud"), "Cloud Backed Account");
  assert.equal(planTitle("plus", "Plus"), "Plus");
  const cloud = {
    plan_id: "cloud",
    display_name: "Cloud",
    sort_order: 1,
    monthly_cents: 199,
    currency: "USD",
    yearly_cents: null,
    yearly_is_proposal: false,
    pet_slots: 3,
    plant_slots: 0,
    storage_bytes: 1,
    history_days: 365,
    included_family_keys: 0,
    included_general_keys: 0,
    identify_monthly: 0,
    includes_unlocks: false,
  } satisfies PlanRow;
  assert.deepEqual(planTable([cloud]).heads, ["Cloud Backed Account"]);
  const store = readFileSync(new URL("../components/StoreView.tsx", import.meta.url), "utf8");
  const account = readFileSync(new URL("../components/AccountView.tsx", import.meta.url), "utf8");
  assert.match(store, /displayTierName\(row\.name\)/);
  assert.equal(bareCloud(storeBannerTitle("cloud")), false);
  assert.equal(bareCloud(displayTierName("Cloud")), false);
  for (const line of store.split("\n").concat(account.split("\n"))) {
    if (line.includes("displayTierName") || line.includes("planTitle") || line.includes("Cloud Backed Account")) continue;
    assert.equal(bareCloud(line), false, line);
  }
});

function bareCloud(text: string): boolean {
  const stripped = text.replaceAll("Cloud Backed Account", "").replaceAll("plan_cloud", "");
  return /\bCloud\b/.test(stripped);
}

function unknownColumns(table: string, allowed: Set<string>): string[] {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    const source = readFileSync(file, "utf8");
    const patterns = [
      new RegExp(`read\\(\\s*"${table}"\\s*,\\s*"([^"]+)"`, "g"),
      new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)[\\s\\S]{0,240}?\\.select\\(\\s*["']([^"']+)["']`, "g"),
    ];
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        const columns = match[1].split(",").map((column) => column.trim()).filter(Boolean);
        if (columns.includes("*")) misses.push(`${file}: *`);
        for (const column of columns) {
          const name = column.split(".").pop() ?? column;
          if (!allowed.has(name)) misses.push(`${file}: ${name}`);
        }
      }
    }
  }
  return misses;
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(path);
    else if (!name.includes(".")) out.push(...walk(path));
  }
  return out;
}
