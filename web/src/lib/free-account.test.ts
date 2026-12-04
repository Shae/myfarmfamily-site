import assert from "node:assert/strict";
import test from "node:test";
import { cloudSyncPrice, storageView, walletView } from "./free-account";
import type { PlanRow } from "./plan-catalog";

test("storage and wallet reads keep the server numbers", () => {
  const storage = storageView({
    usage: { bytes_used: 12 * 1024 * 1024, capacity_bytes: 50 * 1024 * 1024 },
    counts: { pets: 4 },
  });
  assert.equal(storage?.used, "12 MB");
  assert.equal(storage?.cap, "50 MB");
  assert.equal(storage?.pets, 4);
  const wallet = walletView({ wallet: { token_balance: 30 }, product_ids: ["theme_jungle"] });
  assert.equal(wallet?.tokens, 30);
  assert.deepEqual(wallet?.unlocks, ["theme_jungle"]);
});

test("Cloud's monthly price comes from the catalog row", () => {
  const cloud = { plan_id: "cloud", display_name: "Cloud", sort_order: 1, monthly_cents: 199, currency: "USD", yearly_cents: null, yearly_is_proposal: false, pet_slots: 3, plant_slots: 0, storage_bytes: 1, history_days: 365, included_family_keys: 0, included_general_keys: 0, identify_monthly: 0, includes_unlocks: false } satisfies PlanRow;
  assert.equal(cloudSyncPrice([cloud]), "$1.99/mo");
  assert.equal(cloudSyncPrice(null), "");
});
