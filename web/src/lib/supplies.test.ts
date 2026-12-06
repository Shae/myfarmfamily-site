import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { myFarm } from "./key-session";
import {
  activityMatches,
  BARCODE_WEB_COPY,
  countDiffText,
  countError,
  countReasonLabel,
  findMeasure,
  ledgerBy,
  ledgerDelta,
  ledgerWhat,
  logUseError,
  measureDescribe,
  measureFits,
  measureToStock,
  measuresPayload,
  medPayload,
  parseLedgerRow,
  parseMeasures,
  parseMed,
  parseSupplyQty,
  supplyChangeArgs,
  supplyConvert,
  supplyCountArgs,
  supplyMatches,
  supplyNumber,
  supplySetMeasuresArgs,
  supplySetMedArgs,
  supplySetPhotoArgs,
  suppliesUnlocked,
  suppliesWriteAllowed,
  supplyUnitNormalize,
} from "./supplies";

test("supplies unlock from the pack or a plan that includes unlocks", () => {
  assert.equal(suppliesUnlocked({ productIds: [], unlockAll: false }), false);
  assert.equal(suppliesUnlocked({ productIds: ["feature_supplies"], unlockAll: false }), true);
  assert.equal(suppliesUnlocked({ productIds: [], unlockAll: true }), true);
});

test("supply filters match All/Out/Low and kind", () => {
  const feed = { category: "food", amount: 2, lowValue: 5, name: "Layer feed" };
  const out = { category: "medicine", amount: 0, lowValue: 1, name: "Dewormer" };
  assert.equal(supplyMatches(feed, "low", [], ""), true);
  assert.equal(supplyMatches(feed, "out", [], ""), false);
  assert.equal(supplyMatches(out, "out", ["medicine"], ""), true);
  assert.equal(supplyMatches(feed, "all", ["medicine"], ""), false);
  assert.equal(supplyMatches(feed, "all", [], "layer"), true);
});

test("view-only keys cannot write supplies", () => {
  const sitter = { ...myFarm("u", "Alex", "", "u"), contractId: "k1", kind: "sitter" };
  assert.equal(suppliesWriteAllowed({ preview: false, kidRestricted: false, key: sitter }), false);
  assert.equal(suppliesWriteAllowed({ preview: false, kidRestricted: false, key: myFarm("u", "Me", "", "u") }), true);
});

test("quantity parse matches SupplyUnits (fractions, commas, glyphs)", () => {
  assert.equal(parseSupplyQty("1/2"), 0.5);
  assert.equal(parseSupplyQty("1/4"), 0.25);
  assert.equal(parseSupplyQty("0.5"), 0.5);
  assert.equal(parseSupplyQty("1 1/2"), 1.5);
  assert.equal(parseSupplyQty("1,5"), 1.5);
  assert.equal(parseSupplyQty("3"), 3);
  assert.equal(parseSupplyQty("\u00BD"), 0.5);
  assert.ok(Number.isNaN(parseSupplyQty("1/0")));
  assert.ok(Number.isNaN(parseSupplyQty("abc")));
  assert.ok(Number.isNaN(parseSupplyQty("")));
});

test("unit conversion and formatting match SupplyUnits", () => {
  assert.equal(supplyUnitNormalize("LB"), "lbs");
  assert.equal(supplyUnitNormalize("unknown"), "lbs");
  assert.equal(supplyConvert(1.5, "cups", "lbs", 4), 0.375);
  assert.equal(supplyNumber(12), "12");
  assert.equal(supplyNumber(12.5), "12.5");
  assert.equal(supplyNumber(0.25), "0.25");
});

test("log use validation requires a positive amount", () => {
  assert.equal(logUseError(2), null);
  assert.equal(logUseError(0), "Enter an amount.");
  assert.equal(logUseError(-1), "Enter an amount.");
  assert.equal(logUseError(Number.NaN), "Enter an amount.");
});

test("supply_change args match CloudSupplies.change (use is a positive amount)", () => {
  assert.deepEqual(supplyChangeArgs("item-1", "use", 1.5, "feeder"), {
    p_id: "item-1",
    p_mode: "use",
    p_amount: 1.5,
    p_note: "feeder",
  });
});

test("count validation, reasons, and supply_count args match CloudSupplies.count", () => {
  assert.equal(countError(4, 4, "", ""), null);
  assert.equal(countError(3, 4, "", ""), "Pick a reason for the difference.");
  assert.equal(countError(3, 4, "other", ""), "Add a short note for Other.");
  assert.equal(countError(3, 4, "waste", ""), null);
  assert.equal(countError(-1, 4, "waste", ""), "Enter an amount.");
  assert.equal(countReasonLabel("unlogged_use"), "Used but not logged");
  assert.equal(countDiffText(4, 4, "lbs"), "Matches what was expected.");
  assert.equal(countDiffText(5, 4, "lbs"), "Difference: +1 lbs");
  assert.equal(countDiffText(3, 4, "lbs"), "Difference: \u22121 lbs");
  assert.deepEqual(supplyCountArgs("item-1", 4, 4, "waste", "n"), {
    p_id: "item-1",
    p_actual: 4,
    p_reason: "",
    p_note: "",
  });
  assert.deepEqual(supplyCountArgs("item-1", 3, 4, "other", "spilled a bit"), {
    p_id: "item-1",
    p_actual: 3,
    p_reason: "other",
    p_note: "spilled a bit",
  });
  const long = "x".repeat(400);
  assert.equal(supplyCountArgs("i", 1, 2, "other", long).p_note.length, 300);
});

test("measures parse, convert, and set_measures args match SupplyMeasure / CloudSupplies.setMeasures", () => {
  const scoop = { name: "scoop", qty: 0.4, unit: "lbs" as const };
  assert.equal(measureToStock(scoop, 2, "lbs", 4), 0.8);
  assert.equal(measureToStock(scoop, 2, "oz", 4), 12.8);
  const half = { name: "half cup", qty: 0.5, unit: "cups" as const };
  assert.equal(measureToStock(half, 3, "lbs", 4), 0.375);
  const tab = { name: "dose", qty: 2, unit: "tablets" as const };
  assert.equal(measureToStock(tab, 3, "tablets", 4), 6);
  assert.ok(Number.isNaN(measureToStock(tab, 1, "lbs", 4)));
  assert.equal(measureFits(tab, "lbs", 4), false);
  assert.equal(measureFits(tab, "tablets", 4), true);
  assert.equal(measureDescribe(scoop, "lbs"), "1 scoop = 0.4 lbs");
  const payload = measuresPayload([
    { name: "Scoop", qty: 0.4, unit: "lbs" },
    { name: "", qty: 1, unit: "lbs" },
    { name: "cup", qty: 0, unit: "cups" },
    { name: "scoop", qty: 0.5, unit: "lbs" },
  ]);
  assert.equal(payload.length, 1);
  assert.equal(payload[0].qty, 0.5);
  assert.equal(findMeasure(parseMeasures(JSON.stringify(payload)), "SCOOP")?.qty, 0.5);
  assert.equal(parseMeasures("not json").length, 0);
  assert.deepEqual(supplySetMeasuresArgs("item-1", [{ name: "scoop", qty: 0.4, unit: "lbs" }]), {
    p_id: "item-1",
    p_measures: [{ name: "scoop", qty: 0.4, unit: "lbs" }],
  });
});

test("ledger row labels match SupplyDialogs.historyRow", () => {
  const fill = parseLedgerRow({ kind: "fill", delta: 50, note: "", cost: 24.99, is_me: true, actor: "" });
  assert.equal(ledgerWhat(fill), "Bought more · paid $24.99");
  const start = parseLedgerRow({ kind: "fill", note: "Starting amount", delta: 10 });
  assert.equal(ledgerWhat(start), "Starting amount");
  const logged = parseLedgerRow({ kind: "use", manual: true, note: "feeder", delta: -1 });
  assert.equal(ledgerWhat(logged), "Logged use — feeder");
  const fed = parseLedgerRow({ kind: "use", pet: "Bessie", delta: -0.4 });
  assert.equal(ledgerWhat(fed), "Fed Bessie");
  const undo = parseLedgerRow({ kind: "use", delta: 0.4 });
  assert.equal(ledgerWhat(undo), "Feeding undone");
  const counted = parseLedgerRow({ kind: "count", reason: "waste", delta: -1 });
  assert.equal(ledgerWhat(counted), "Counted · Spilled or wasted");
  const other = parseLedgerRow({ kind: "count", reason: "other", note: "mice", delta: -1 });
  assert.equal(ledgerWhat(other), "Counted · Other — mice");
  assert.equal(ledgerDelta(-1.5, "lbs"), "\u22121.5 lbs");
  const now = Date.parse("2026-12-06T18:00:00Z");
  const by = ledgerBy(parseLedgerRow({ kind: "use", is_me: true, created_at: "2026-12-06T17:50:00Z" }), now);
  assert.equal(by, "You · 10 min. ago");
  assert.equal(activityMatches("use", "use"), true);
  assert.equal(activityMatches("fill", "use"), false);
  assert.equal(activityMatches("count", "count"), true);
  assert.equal(activityMatches("count", "adjust"), true);
  assert.equal(activityMatches("count", "fill"), false);
});

test("med-link arg shape matches CloudSupplies.setItemMed", () => {
  assert.deepEqual(supplySetMedArgs("item-1", parseMed(""), 1), { p_id: "item-1", p_med: {} });
  const facts = parseMed({
    values: { strength: "200 mg", label_url: "http://example.com", lot: "A1" },
    sources: { strength: "label" },
    confirmed_at: 99,
  });
  const args = supplySetMedArgs("item-1", facts, 123);
  assert.equal(args.p_id, "item-1");
  const med = args.p_med as { values: Record<string, string>; sources: Record<string, string>; confirmed_at: number };
  assert.equal(med.values.strength, "200 mg");
  assert.equal(med.values.lot, "A1");
  assert.equal(med.values.label_url, undefined);
  assert.equal(med.sources.strength, "label");
  assert.equal(med.confirmed_at, 99);
  const built = medPayload({ values: { label_url: "https://dailymed.nlm.nih.gov/x" }, sources: {}, confirmedAt: 0 }, 50);
  assert.equal((built as { values: Record<string, string> }).values.label_url, "https://dailymed.nlm.nih.gov/x");
  assert.equal((built as { confirmed_at: number }).confirmed_at, 50);
});

test("photo RPC args match CloudSupplies.setItemPhoto", () => {
  assert.deepEqual(supplySetPhotoArgs("item-1", "user/item-1-1.jpg"), { p_id: "item-1", p_path: "user/item-1-1.jpg" });
});

test("barcode copy is the web stand-in, and no write runs on load", () => {
  assert.equal(BARCODE_WEB_COPY, "Not on the web yet. Use the My Farm Family mobile app for now.");
  const here = dirname(fileURLToPath(import.meta.url));
  const source = readFileSync(join(here, "../components/SuppliesScreen.tsx"), "utf8");
  assert.equal(source.includes("Android app"), false);
  assert.equal(source.includes("on a phone"), false);
  const effect = source.match(/useEffect\(\(\) => \{[\s\S]*?\}, \[me\.data, keys\.data\]\);/);
  assert.ok(effect);
  assert.equal(/changeSupply|countSupply|setSupplyMeasures|setSupplyMed|setSupplyPhoto|archiveSupplyItem|restockSupply|saveSupplyItem/.test(effect![0]), false);
});
