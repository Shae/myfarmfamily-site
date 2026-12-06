import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { EMAIL_LABELS, PHONE_LABELS, WEBSITE_LABELS } from "./contact-channels";
import { canGiveKeys } from "./keys";
import { monthlyPrice, storeBannerTitle } from "./store-products";
import { deleteMyAccount, familyDeleteBlock, type AccountDeleteClient } from "./writes";

const SRC = join(process.cwd(), "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith(".ts") || path.endsWith(".tsx") ? [path] : [];
  });
}

test("delete-account block follows FamilyBlock.parse", () => {
  assert.deepEqual(familyDeleteBlock(null), { members: 0, split: false });
  assert.deepEqual(familyDeleteBlock({ blocked: false, members: 4 }), { members: 0, split: false });
  assert.deepEqual(familyDeleteBlock({ blocked: true, reason: "family_split_needed" }), { members: 0, split: true });
  assert.deepEqual(familyDeleteBlock({ blocked: true, reason: "family_has_members", members: 3 }), { members: 3, split: false });
  assert.deepEqual(familyDeleteBlock({ blocked: true }), { members: 1, split: false });
});

test("keys.give is required only for a kid in a family", () => {
  assert.equal(canGiveKeys(null, "me", true), true);
  assert.equal(canGiveKeys({ in_family: true, people: [{ me: true, powers: {} }] }, "me", false), true);
  assert.equal(canGiveKeys({ in_family: true, people: [{ me: true, powers: {} }] }, "me", true), false);
  assert.equal(canGiveKeys({ in_family: true, people: [{ user_id: "me", powers: { "keys.give": true } }] }, "me", true), true);
});

test("store prices use store_products cents and leave a missing price blank", () => {
  assert.equal(monthlyPrice(199), "$1.99/mo");
  assert.equal(monthlyPrice(0), "$0/mo");
  assert.equal(monthlyPrice(null), "");
  assert.equal(storeBannerTitle("cloud"), "You're on Cloud Backed Account");
  assert.equal(storeBannerTitle("plus"), "You're on Plus");
});

test("delete account posts account-delete with confirm DELETE after family_delete_check", async () => {
  const calls: { name: string; args: unknown }[] = [];
  const client: AccountDeleteClient = {
    async rpc(fn, args) {
      calls.push({ name: fn, args });
      return { data: { blocked: false }, error: null };
    },
    functions: {
      async invoke(name, options) {
        calls.push({ name, args: options });
        return { data: { status: "deleted" }, error: null };
      },
    },
  };
  assert.deepEqual(await deleteMyAccount("delete", client), { ok: false, message: "Type DELETE to confirm." });
  assert.equal(calls.length, 0);
  assert.deepEqual(await deleteMyAccount("DELETE", client), { ok: true });
  assert.deepEqual(calls, [
    { name: "family_delete_check", args: {} },
    { name: "account-delete", args: { body: { confirm: "DELETE" } } },
  ]);
});

test("contact channel labels match the add-contact sets", () => {
  assert.deepEqual([...PHONE_LABELS], ["mobile", "home", "work"]);
  assert.deepEqual([...EMAIL_LABELS], ["home", "work", "other"]);
  assert.deepEqual([...WEBSITE_LABELS], ["homepage", "work", "other"]);
});

test("account hub pages keep the wording rules and do not spend tokens", () => {
  const pages = ["components/AccountView.tsx", "components/KeysScreen.tsx", "components/StoreView.tsx", "components/SettingsView.tsx"]
    .map((name) => readFileSync(join(SRC, name), "utf8"));
  const text = pages.join("\n");
  assert.equal(/Purchases stay in the app|Buying another key stays|Android app|on a phone/i.test(text), false);
  assert.equal(/\brings\b/.test(text), false);
  assert.equal(text.includes("Pet Sitter"), true);
  const store = readFileSync(join(SRC, "components/StoreView.tsx"), "utf8");
  assert.equal(store.includes("plan_catalog"), false);
  assert.equal(/\$\d/.test(store), false);
  assert.equal(text.includes("Backup history"), true);
  for (const source of files(SRC)) {
    if (source.endsWith("account-hub.test.ts")) continue;
    const body = readFileSync(source, "utf8");
    assert.equal(body.includes("store-apply"), false, source);
    assert.equal(body.includes("play-verify"), false, source);
  }
  const prefs = readFileSync(join(SRC, "lib/prefs.ts"), "utf8");
  assert.match(prefs, /user_prefs_dashboard_set/);
  assert.equal(/user_prefs_[a-z]+_set/.test(prefs.replaceAll("user_prefs_dashboard_set", "")), false);
});
