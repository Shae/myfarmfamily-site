import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CATEGORY_WRITE_COLUMNS,
  COST_LINE_CSV_HEAD,
  COST_LINE_KEYS,
  COST_RPC_KEYS,
  CUSTOMER_WRITE_COLUMNS,
  IIF_HEADER,
  MONEY_CSV_EXTRAS,
  MONEY_CSV_HEAD,
  PRODUCT_WRITE_COLUMNS,
  RECURRING_WRITE_KEYS,
  REFUND_CSV_HEAD,
  SALE_LINE_CSV_HEAD,
  SALE_LINE_KEYS,
  SALE_RPC_KEYS,
  TRACE_CSV_HEAD,
  categoryWrite,
  costPayload,
  costTotals,
  customerWrite,
  exportCostsByLine,
  exportCostsIif,
  exportMoneyCsv,
  exportRefunds,
  exportSalesByLine,
  exportSalesIif,
  exportTrace,
  mergeIif,
  normalizePaid,
  normalizeUnit,
  normalizeUnitOrEmpty,
  productWrite,
  qbForCode,
  receiptPath,
  recurringWrite,
  salePayload,
  saleTaxCents,
  splitCents,
  type CategoryRow,
  type CostDraft,
  type CostLine,
  type ExportCost,
  type ExportRefund,
  type ExportSale,
  type ExportTrace,
  type SaleDraft,
  type SaleLine,
} from "./money-parity";
import { MONEY_READ_COLUMNS } from "./money-reads";

/** Columns that exist on the live project (anon probe: 401 means the column exists, 42703 means it does not). */
const LIVE: Record<string, Set<string>> = {
  pet_expenses: new Set(["id", "owner_id", "user_id", "pet_id", "pet_name", "location_id", "area_id", "amount_cents", "currency", "category", "vendor", "note", "spent_on", "receipt_photo_path", "deleted_at", "supply_item_id", "supply_qty", "target_kind", "target_id", "pet_shares", "category_id", "tax_cents", "subtotal_cents", "farm_cents", "personal_cents", "scope", "recurring_id", "recurring_due_on", "updated_at"]),
  cost_lines: new Set(["id", "expense_id", "owner_id", "description", "quantity", "unit", "unit_price_cents", "amount_cents", "tax_cents", "category_id", "scope", "sort_order", "deleted_at", "updated_at"]),
  sales: new Set(["id", "owner_id", "user_id", "kind", "sold_on", "harvest_item_id", "item_name", "quantity", "unit", "pet_id", "buyer_name", "location_id", "area_id", "note", "currency", "amount_cents", "customer_id", "paid_status", "paid_cents", "paid_on", "due_on", "tax_rate_bp", "receipt_token", "receipt_photo_path", "invoice_no", "subtotal_cents", "tax_cents", "refunded_cents", "target_kind", "target_id", "pet_shares", "deleted_at"]),
  sale_lines: new Set(["id", "sale_id", "owner_id", "harvest_item_id", "pet_id", "item_name", "quantity", "unit", "unit_price_cents", "amount_cents", "sort_order", "product_id", "taxable", "deleted_at"]),
  sale_refunds: new Set(["id", "sale_id", "owner_id", "user_id", "line_id", "amount_cents", "refunded_on", "reason", "created_at", "updated_at", "deleted_at"]),
  sale_line_trace: new Set(["id", "owner_id", "sale_id", "sale_line_id", "pet_id", "lot_code", "slaughtered_on", "processor", "packaged_on", "note", "deleted_at"]),
  money_categories: new Set(["id", "owner_id", "code", "name", "kind", "qb_account", "sort_order", "archived", "created_at", "updated_at"]),
  money_customers: new Set(["id", "owner_id", "user_id", "name", "email", "phone", "address", "note", "tax_exempt", "contact_id", "deleted_at"]),
  money_products: new Set(["id", "owner_id", "user_id", "name", "unit", "unit_price_cents", "harvest_item_id", "is_meat", "taxable", "sort_order", "deleted_at"]),
  recurring_costs: new Set(["id", "owner_id", "user_id", "title", "vendor", "amount_cents", "category_id", "scope", "location_id", "area_id", "pet_id", "target_kind", "target_id", "pet_shares", "cadence", "start_on", "next_due_on", "end_on", "active", "last_posted_on", "deleted_at"]),
  animal_groups: new Set(["group_key", "label"]),
  harvest_items: new Set(["id", "name", "user_id"]),
  plantings: new Set(["id", "user_id", "plant_type_id", "area_id", "label", "started_on", "method", "count_start", "count_now", "unit", "stage", "seed_lot_id", "expected_harvest_start", "expected_harvest_end", "status", "ended_on", "notes", "photo_path", "layout", "archived_at", "created_at", "updated_at", "stock_used", "removed_at", "growing_method", "series_id", "series_index", "target_harvest_on"]),
  plant_types: new Set(["id", "user_id", "name", "category", "icon", "photo_path", "starter_id", "starter_version", "edited_fields", "profile_template_id", "profile_template_version", "profile_fields", "archived_at", "created_at", "updated_at", "starter_synced_at", "variety_slug", "removed_at", "bed_tint", "species_key", "card_name", "card_name_skipped"]),
  seed_lots: new Set(["id", "user_id", "plant_type_id", "source", "year_packed", "quantity", "unit", "germination_pct", "notes", "photo_path", "archived_at", "created_at", "updated_at", "brand", "lot_code", "packet_fullness", "form", "qty_on_hand", "removed_at", "low_warn", "low_at"]),
};

const BANNED = {
  sale_refunds: ["sale_line_id", "buyer_name", "invoice_no"],
  money_categories: ["user_id", "deleted_at"],
  animal_groups: ["id", "name", "owner_id"],
  harvest_items: ["owner_id"],
  plantings: ["name"],
  seed_lots: ["name"],
};

test("money selects use only live columns", () => {
  const misses: string[] = [];
  for (const [table, columns] of Object.entries(MONEY_READ_COLUMNS) as [string, readonly string[]][]) {
    const live = LIVE[table];
    for (const column of columns) {
      if (!live?.has(column)) misses.push(`${table}.${column}`);
    }
    for (const banned of BANNED[table as keyof typeof BANNED] ?? []) {
      if ((columns as readonly string[]).includes(banned)) misses.push(`${table} banned ${banned}`);
    }
  }
  const source = readFileSync(new URL("./money-reads.ts", import.meta.url), "utf8");
  for (const match of source.matchAll(/load\(\s*"([^"]+)"\s*,\s*"([^"]+)"/g)) {
    const [, table, list] = match;
    const live = LIVE[table];
    for (const column of list.split(",").map((part) => part.trim()).filter(Boolean)) {
      if (!live?.has(column)) misses.push(`select ${table}.${column}`);
    }
  }
  for (const match of source.matchAll(/\.select\(\s*"([^"]+)"/g)) {
    const table = tableBefore(source, match.index ?? 0);
    const live = LIVE[table];
    for (const column of match[1].split(",").map((part) => part.trim()).filter(Boolean)) {
      if (!live?.has(column)) misses.push(`select ${table}.${column}`);
    }
  }
  assert.deepEqual(misses, []);
});

test("money inserts and RPC payloads use only live write columns", () => {
  const cost = costPayload(sampleCost(), [category()]);
  const sale = salePayload(sampleSale());
  const rows: [string, Record<string, unknown>, readonly string[]][] = [
    ["cost", cost.p_cost, COST_RPC_KEYS],
    ["cost line", cost.p_lines[0], COST_LINE_KEYS],
    ["sale", sale.p_sale, SALE_RPC_KEYS],
    ["sale line", sale.p_lines[0], SALE_LINE_KEYS],
    ["customer", customerWrite({ id: "c1", name: "Ada", email: "a@b.co", phone: "1", address: "Road", note: "n", taxExempt: false, contactId: "" }), CUSTOMER_WRITE_COLUMNS],
    ["product", productWrite({ id: "p1", name: "Eggs", unit: "dozen", unitPriceCents: 400, harvestItemId: "", meat: false, taxable: true, sortOrder: 1 }), PRODUCT_WRITE_COLUMNS],
    ["category", categoryWrite({ id: "cat", ownerId: "owner", name: "Hay", code: "", qbAccount: "Feed", sortOrder: 10, archived: false }), CATEGORY_WRITE_COLUMNS],
    ["recurring", recurringWrite({ id: "r1", title: "Feed", vendor: "Mill", amountCents: 1200, categoryId: "", scope: "farm", locationId: "", areaId: "", petId: "", kind: "place", targetId: "", shares: [], cadence: "monthly", startOn: "2026-01-01", nextDueOn: "2026-02-01", endOn: "", active: true }), RECURRING_WRITE_KEYS],
  ];
  const misses: string[] = [];
  for (const [label, row, allowed] of rows) {
    for (const key of Object.keys(row)) {
      if (!allowed.includes(key)) misses.push(`${label}.${key}`);
    }
  }
  const nested = cost.p_cost.lines as Record<string, unknown>[];
  for (const key of Object.keys(nested[0])) {
    if (!COST_LINE_KEYS.includes(key as (typeof COST_LINE_KEYS)[number])) misses.push(`nested line.${key}`);
  }
  assert.equal(cost.p_cost.owner_id, undefined);
  assert.equal(cost.p_cost.user_id, undefined);
  assert.equal(sale.p_sale.owner_id, undefined);
  assert.equal((cost.p_cost.lines as unknown[]) .length > 0, true);
  assert.deepEqual(misses, []);
});

test("cost tax splits across lines and sale tax uses basis points", () => {
  const lines: CostLine[] = [
    line("a", 100),
    line("b", 200),
  ];
  const totals = costTotals(lines, 10);
  assert.deepEqual(lines.map((row) => row.taxCents), [3, 7]);
  assert.equal(totals.total, 310);
  assert.equal(totals.farm, 100 + 3);
  assert.equal(totals.personal, 200 + 7);
  assert.equal(totals.scope, "mixed");
  assert.deepEqual(splitCents(10, [1, 2]), [3, 7]);
  assert.equal(saleTaxCents(1000, 625), 63);
  assert.equal(saleTaxCents(1000, 9000), Math.round((1000 * 5000) / 10000));
  assert.deepEqual(normalizePaid("partial", 40, 100), { status: "partial", paidCents: 40 });
  assert.deepEqual(normalizePaid("paid", 0, 100), { status: "paid", paidCents: 100 });
  assert.equal(qbForCode("vet"), "Veterinary, breeding and medicine");
  assert.equal(normalizeUnit("gal"), "gallon");
  assert.equal(normalizeUnit(""), "count");
  assert.equal(normalizeUnitOrEmpty(""), "");
  assert.equal(receiptPath("user", "cost", "pdf", false), "user/money/receipts/cost.pdf");
  assert.equal(receiptPath("user", "sale", "jpg", true), "user/money/receipts/sale-sale.jpg");
});

test("exports match the app column lists and IIF merge drops the second header", () => {
  const cost = exportCost();
  const sale = exportSale();
  const csv = exportMoneyCsv([cost], [sale], new Map([["place", "Barn"]]), new Map(), new Map(), new Map([["cust", "Ada"]]), true);
  const header = csv.split("\r\n")[0].replace(/^\uFEFF/, "");
  assert.equal(header, [...MONEY_CSV_HEAD, ...MONEY_CSV_EXTRAS].join(","));
  assert.equal(exportCostsByLine([cost], new Map(), new Map()).split("\r\n")[0].replace(/^\uFEFF/, ""), COST_LINE_CSV_HEAD.join(","));
  assert.equal(exportSalesByLine([sale], new Map(), new Map(), new Map()).split("\r\n")[0].replace(/^\uFEFF/, ""), SALE_LINE_CSV_HEAD.join(","));
  const refund: ExportRefund = { saleId: sale.id, amountCents: 50, refundedOn: "2026-02-02", reason: "Short", buyerName: "Ada", invoiceNo: "12" };
  assert.equal(exportRefunds([refund], new Map([[sale.id, sale]])).split("\r\n")[0].replace(/^\uFEFF/, ""), REFUND_CSV_HEAD.join(","));
  const trace: ExportTrace = { saleId: sale.id, saleLineId: "line", petId: "", lotCode: "L1", slaughteredOn: "", processor: "", packagedOn: "", note: "" };
  assert.equal(exportTrace([trace], new Map([[sale.id, sale]]), new Map()).split("\r\n")[0].replace(/^\uFEFF/, ""), TRACE_CSV_HEAD.join(","));
  const salesIif = exportSalesIif([sale], [refund], new Map());
  const costsIif = exportCostsIif([{ ...cost, lines: [] }], new Map());
  assert.ok(salesIif.startsWith(IIF_HEADER));
  assert.ok(costsIif.includes("Sales Tax Paid"));
  const merged = mergeIif(salesIif, costsIif);
  assert.equal(merged.indexOf(IIF_HEADER), 0);
  assert.equal(merged.indexOf(IIF_HEADER, 1), -1);
  assert.ok(merged.includes("CHECK"));
});

function tableBefore(source: string, index: number): string {
  const prior = source.slice(0, index);
  const match = prior.match(/load\(\s*"([^"]+)"\s*,\s*"[^"]*"\s*\)\s*$/) ?? prior.match(/load\(\s*"([^"]+)"[^]*$/);
  return match?.[1] ?? "";
}

function category(): CategoryRow {
  return { id: "cat", ownerId: "owner", code: "feed", name: "Feed", qbAccount: "Feed", sortOrder: 1, archived: false };
}

function line(id: string, amount: number, scope: "farm" | "personal" = id === "a" ? "farm" : "personal"): CostLine {
  return { id, description: id, quantity: 1, unit: "count", unitPriceCents: amount, amountCents: amount, taxCents: 0, categoryId: "", scope, sortOrder: 0 };
}

function sampleCost(): CostDraft {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    spentOn: "2026-03-01",
    vendor: "Mill",
    note: "Hay",
    category: "feed",
    categoryId: "cat",
    taxCents: 10,
    amountCents: 300,
    scope: "farm",
    currency: "USD",
    receiptPath: "user/money/receipts/cost.jpg",
    includeReceipt: true,
    lines: [line("a", 100, "farm")],
    kind: "place",
    targetId: "",
    shares: [],
    locationId: "",
    areaId: "",
    petId: "",
  };
}

function sampleSale(): SaleDraft {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    soldOn: "2026-03-02",
    buyerName: "Ada",
    note: "",
    customerId: "",
    currency: "USD",
    taxRateBp: 625,
    paidStatus: "paid",
    paidCents: 0,
    paidOn: "",
    dueOn: "",
    receiptPath: "",
    includeReceipt: false,
    lines: [saleLine()],
    kind: "place",
    targetId: "",
    shares: [],
    locationId: "",
    areaId: "",
    petId: "",
  };
}

function saleLine(): SaleLine {
  return { id: "line", harvestItemId: "", petId: "", itemName: "Eggs", quantity: 1, unit: "dozen", unitPriceCents: 400, amountCents: 400, sortOrder: 0, productId: "", taxable: true };
}

function exportCost(): ExportCost {
  return {
    id: "cost",
    spentOn: "2026-03-01",
    category: "feed",
    categoryId: "",
    amountCents: 110,
    currency: "USD",
    petId: "",
    petName: "",
    locationId: "place",
    vendor: "Mill",
    note: "Hay",
    supplyQty: 0,
    subtotalCents: 100,
    taxCents: 10,
    farmCents: 110,
    personalCents: 0,
    scope: "farm",
    lines: [line("a", 100, "farm")],
  };
}

function exportSale(): ExportSale {
  return {
    id: "sale",
    soldOn: "2026-03-02",
    itemName: "Eggs",
    quantity: 1,
    unit: "dozen",
    harvestItemId: "",
    buyerName: "Ada",
    locationId: "",
    note: "",
    currency: "USD",
    amountCents: 425,
    customerId: "cust",
    invoiceNo: "12",
    subtotalCents: 400,
    taxCents: 25,
    paidStatus: "paid",
    paidCents: 425,
    refundedCents: 0,
    lines: [saleLine()],
  };
}
