import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { areaDeleteCopy, placeDeleteCopy, propertyMapDeleteCopy, REFUND_ITEM, REFUND_ONE_ITEM, REFUND_REMOVE, REFUND_WHOLE, SUPPLIES_REMOVE } from "./delete-copy";
import { refundCap, saleRefundArgs, saleRefundDeleteArgs } from "./money";

test("sale_refund payload matches CloudMoney.refund with and without a line id", () => {
  assert.deepEqual(saleRefundArgs("sale-1", 1500, "2026-12-06", "Short count", ""), {
    p_sale_id: "sale-1",
    p_amount_cents: 1500,
    p_refunded_on: "2026-12-06",
    p_reason: "Short count",
    p_line_id: null,
  });
  assert.deepEqual(saleRefundArgs("sale-1", 250.4, "  ", "  nicked  ", "line-9"), {
    p_sale_id: "sale-1",
    p_amount_cents: 250,
    p_refunded_on: null,
    p_reason: "nicked",
    p_line_id: "line-9",
  });
  assert.deepEqual(saleRefundDeleteArgs("refund-3"), { p_refund_id: "refund-3" });
  assert.equal(refundCap(4200, 1050), 3150);
  assert.equal(refundCap(4200, 9000), 0);
});

test("place, area, map, refund, and supplies confirms use the app copy", () => {
  assert.deepEqual(placeDeleteCopy("Home"), {
    title: "Delete",
    message: "Delete Home? Pets there will be unassigned.",
  });
  assert.deepEqual(areaDeleteCopy("Barn", false), {
    title: "Delete this Area?",
    message: "Animals in Barn go back to just the Place. Their logs stay.",
  });
  assert.deepEqual(areaDeleteCopy("Barn", true), {
    title: "Delete this Area?",
    message: "Animals in Barn go back to just the Place. Its sub-areas move up one level. Logs stay.",
  });
  assert.deepEqual(propertyMapDeleteCopy(""), {
    title: "Delete this shape?",
    message: "This removes the drawing from the map. The Area stays.",
  });
  assert.deepEqual(propertyMapDeleteCopy("  North bed  "), {
    title: "Delete North bed?",
    message: "This removes the drawing from the map. The Area stays.",
  });
  assert.equal(REFUND_WHOLE, "Whole sale");
  assert.equal(REFUND_ONE_ITEM, "One item");
  assert.equal(REFUND_ITEM, "Item");
  assert.equal(REFUND_REMOVE, "Remove refund");
  assert.equal(SUPPLIES_REMOVE, "Remove");
});

test("the screens wire those confirms and the refund payload", () => {
  const money = readFileSync(new URL("../components/MoneyScreen.tsx", import.meta.url), "utf8");
  const writes = readFileSync(new URL("./writes.ts", import.meta.url), "utf8");
  const places = readFileSync(new URL("../components/PlacesView.tsx", import.meta.url), "utf8");
  const map = readFileSync(new URL("../components/PropertyMap.tsx", import.meta.url), "utf8");
  const supplies = readFileSync(new URL("../components/SuppliesScreen.tsx", import.meta.url), "utf8");

  assert.match(writes, /saleRefundArgs\(saleId, amountCents, moneyToday\(\), reason, lineId\)/);
  assert.match(writes, /rpc\("sale_refund_delete", saleRefundDeleteArgs\(refundId\)\)/);
  assert.match(money, /REFUND_WHOLE/);
  assert.match(money, /REFUND_ONE_ITEM/);
  assert.match(money, /refundSale\(saleId, cents, reason, lineId\)/);
  assert.match(money, /label=\{REFUND_ONE_ITEM\}/);
  assert.match(money, /action=\{REFUND_REMOVE\}/);
  assert.match(money, /ConfirmDelete/);

  assert.match(places, /placeDeleteCopy/);
  assert.match(places, /areaDeleteCopy/);
  assert.match(places, /ConfirmDelete/);
  assert.match(places, /hasSubAreas/);

  const key = map.slice(map.indexOf('event.key === "Delete"'), map.indexOf("const step"));
  assert.match(key, /setDropShapeId\(selectedId\)/);
  assert.doesNotMatch(key, /removeMapShape/);
  assert.match(map, /propertyMapDeleteCopy/);
  assert.match(map, /ConfirmDelete/);

  const trigger = supplies.slice(supplies.indexOf("setAskArchive(true)"), supplies.indexOf("setAskArchive(true)") + 180);
  assert.match(trigger, /SUPPLIES_REMOVE/);
  assert.doesNotMatch(trigger, />\s*Archive\s*</);
  assert.match(supplies, /Remove \$\{name\}\?/);
  assert.match(supplies, /It stops tracking here, and feedings stop using it\. History is kept\./);
});
