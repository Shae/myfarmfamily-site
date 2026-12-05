import assert from "node:assert/strict";
import test from "node:test";
import { factCacheKey, parseRandomFact, readCachedFact, writeCachedFact, type FactCacheStore } from "./fact-cache";
import { readStoreWallet } from "./store-wallet";

test("the fact cache is one row per person, local day, and All facts", () => {
  const store = memory();
  const own = factCacheKey("user-1", "2026-12-05", false);
  const all = factCacheKey("user-1", "2026-12-05", true);
  assert.equal(own, "mff-fact:user-1:2026-12-05:own");
  assert.notEqual(own, all);
  assert.notEqual(own, factCacheKey("user-2", "2026-12-05", false));
  writeCachedFact(store, own, { text: "Goats have rectangular pupils.", typeId: "goat", group: "mammal", locked: false });
  assert.equal(readCachedFact(store, own)?.text, "Goats have rectangular pupils.");
  assert.equal(readCachedFact(store, all), null);
  writeCachedFact(store, all, { text: "", typeId: null, group: null, locked: true });
  assert.equal(readCachedFact(store, all)?.locked, true);
});

test("get_random_fact reads text, and a null payload is the locked fact", () => {
  const parsed = parseRandomFact({ fact_id: "1", text: "Horses sleep standing up.", type_id: "horse", group_key: "mammal", source: "app" });
  assert.equal(parsed?.text, "Horses sleep standing up.");
  assert.equal(parsed?.typeId, "horse");
  assert.equal(parsed?.group, "mammal");
  assert.equal(parsed?.locked, false);
  assert.equal(parseRandomFact({ fact: "Older key" })?.text, "Older key");
  assert.equal(parseRandomFact(null)?.locked, true);
  assert.equal(parseRandomFact({ text: "" }), null);
  assert.equal(parseRandomFact({ fact_id: "1" }), null);
});

test("a wallet balance of 0 stays 0, and product ids come from the same payload", () => {
  assert.deepEqual(readStoreWallet({ wallet: { token_balance: 0 }, product_ids: ["feature_garden"] }), {
    balance: 0,
    productIds: ["feature_garden"],
  });
  assert.equal(readStoreWallet({ token_balance: 7 }).balance, 7);
  assert.equal(readStoreWallet(null).balance, null);
});

function memory(): FactCacheStore {
  const rows = new Map<string, string>();
  return {
    getItem: (key) => rows.get(key) ?? null,
    setItem: (key, value) => {
      rows.set(key, value);
    },
  };
}
