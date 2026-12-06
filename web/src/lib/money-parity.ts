/**
 * Cost and sale math, RPC payloads, and exports.
 * App sources (Shae/my-farm-family @ 19ab78ea):
 * CostMath.java, SaleMath.java, MoneySplit.java, MoneyRows.java, MoneyCategory.java,
 * MoneyCustomer.java, MoneyProduct.java, RecurringCost.java, MoneyTarget.java,
 * HarvestUnits.java, ExportCsv.java, Csv.java, IifWriter.java, ReceiptPhotoPaths.java,
 * CostsFragment.java exportCsv (lines 666–789).
 * SQL: save_cost_with_lines / save_sale_with_lines in
 * supabase/migrations/20261130201000_costs_extras.sql and 20261130200000_sales_extras.sql.
 */

export const LEGACY_CATEGORIES = ["feed", "vet", "meds", "supplies", "equipment", "bedding", "grooming", "boarding", "other"] as const;

/** MoneyCategory.BUILTIN — code, name, QuickBooks account, sort. */
export const BUILTIN_CATEGORIES: { code: string; name: string; qb: string; sort: number }[] = [
  ["feed", "Feed", "Feed", 10],
  ["vet", "Vet", "Veterinary, breeding and medicine", 20],
  ["meds", "Medicine", "Veterinary, breeding and medicine", 30],
  ["supplies", "Supplies", "Supplies", 40],
  ["equipment", "Equipment", "Supplies", 50],
  ["bedding", "Bedding", "Supplies", 60],
  ["grooming", "Grooming", "Other expenses", 70],
  ["boarding", "Boarding", "Other expenses", 80],
  ["other", "Other", "Other expenses", 90],
  ["fuel", "Fuel", "Gasoline, fuel and oil", 100],
  ["utilities", "Utilities", "Utilities", 110],
  ["insurance", "Insurance", "Insurance", 120],
  ["labor", "Labor", "Labor hired", 130],
  ["repairs", "Repairs", "Repairs and maintenance", 140],
  ["seed_plants", "Seeds and plants", "Seeds and plants", 150],
  ["fertilizer", "Fertilizer", "Fertilizers and lime", 160],
  ["fees_licenses", "Fees and licenses", "Other expenses", 170],
  ["marketing", "Marketing", "Other expenses", 180],
  ["rent", "Rent", "Rent or lease", 190],
  ["interest", "Interest", "Interest", 200],
  ["taxes", "Taxes", "Taxes", 210],
  ["freight", "Freight", "Freight and trucking", 220],
  ["mileage", "Mileage", "Car and truck expenses", 230],
].map(([code, name, qb, sort]) => ({ code: String(code), name: String(name), qb: String(qb), sort: Number(sort) }));

export const TARGET_KINDS = ["place", "area", "group", "pets", "planting", "plant_type", "seed_lot"] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

export const CADENCES = ["weekly", "biweekly", "monthly", "quarterly", "yearly"] as const;
export type Cadence = (typeof CADENCES)[number];

export const HARVEST_UNITS = ["count", "dozen", "lb", "oz", "kg", "g", "gallon", "quart", "liter", "bunch"] as const;
export const UNIT_CUSTOM = "custom";

export const PAID = "paid";
export const UNPAID = "unpaid";
export const PARTIAL = "partial";
export const TAX_BP_MAX = 5000;

/** Live columns, checked with the anon key (missing column is 42703; these are not). */
export const PET_EXPENSE_COLUMNS = [
  "id", "owner_id", "user_id", "pet_id", "pet_name", "location_id", "area_id", "amount_cents", "currency", "category",
  "vendor", "note", "spent_on", "receipt_photo_path", "deleted_at", "supply_item_id", "supply_qty", "target_kind",
  "target_id", "pet_shares", "category_id", "tax_cents", "subtotal_cents", "farm_cents", "personal_cents", "scope",
  "recurring_id", "recurring_due_on", "updated_at",
] as const;

export const COST_LINE_COLUMNS = [
  "id", "expense_id", "owner_id", "description", "quantity", "unit", "unit_price_cents", "amount_cents", "tax_cents",
  "category_id", "scope", "sort_order", "deleted_at", "updated_at",
] as const;

export const SALE_COLUMNS = [
  "id", "owner_id", "user_id", "kind", "sold_on", "harvest_item_id", "item_name", "quantity", "unit", "pet_id",
  "buyer_name", "location_id", "area_id", "note", "currency", "amount_cents", "customer_id", "paid_status", "paid_cents",
  "paid_on", "due_on", "tax_rate_bp", "receipt_token", "receipt_photo_path", "invoice_no", "subtotal_cents", "tax_cents",
  "refunded_cents", "target_kind", "target_id", "pet_shares", "deleted_at",
] as const;

export const SALE_LINE_COLUMNS = [
  "id", "sale_id", "owner_id", "harvest_item_id", "pet_id", "item_name", "quantity", "unit", "unit_price_cents",
  "amount_cents", "sort_order", "product_id", "taxable", "deleted_at",
] as const;

export const REFUND_COLUMNS = [
  "id", "sale_id", "owner_id", "user_id", "line_id", "amount_cents", "refunded_on", "reason", "deleted_at",
] as const;

export const TRACE_COLUMNS = [
  "id", "owner_id", "sale_id", "sale_line_id", "pet_id", "lot_code", "slaughtered_on", "processor", "packaged_on", "note", "deleted_at",
] as const;

export const CATEGORY_COLUMNS = ["id", "owner_id", "code", "name", "kind", "qb_account", "sort_order", "archived", "created_at", "updated_at"] as const;

export const CUSTOMER_COLUMNS = [
  "id", "owner_id", "user_id", "name", "email", "phone", "address", "note", "tax_exempt", "contact_id", "deleted_at",
] as const;

export const PRODUCT_COLUMNS = [
  "id", "owner_id", "user_id", "name", "unit", "unit_price_cents", "harvest_item_id", "is_meat", "taxable", "sort_order", "deleted_at",
] as const;

export const RECURRING_COLUMNS = [
  "id", "owner_id", "user_id", "title", "vendor", "amount_cents", "category_id", "scope", "location_id", "area_id", "pet_id",
  "target_kind", "target_id", "pet_shares", "cadence", "start_on", "next_due_on", "end_on", "active", "last_posted_on", "deleted_at",
] as const;

export const GROUP_COLUMNS = ["group_key", "label"] as const;
export const HARVEST_ITEM_COLUMNS = ["id", "name", "user_id"] as const;

export const COST_LINE_KEYS = [
  "id", "description", "quantity", "unit", "unit_price_cents", "amount_cents", "tax_cents", "category_id", "scope", "sort_order",
] as const;

export const SALE_LINE_KEYS = [
  "id", "harvest_item_id", "pet_id", "item_name", "quantity", "unit", "unit_price_cents", "amount_cents", "sort_order", "product_id", "taxable",
] as const;

/** Keys save_cost_with_lines reads from p_cost. */
export const COST_RPC_KEYS = [
  "id", "pet_id", "location_id", "area_id", "amount_cents", "currency", "category", "vendor", "note", "spent_on",
  "receipt_photo_path", "supply_item_id", "supply_qty", "target_kind", "target_id", "pet_shares", "category_id", "tax_cents", "lines",
] as const;

/** Keys save_sale_with_lines reads from p_sale. */
export const SALE_RPC_KEYS = [
  "id", "sold_on", "kind", "harvest_item_id", "item_name", "quantity", "unit", "pet_id", "buyer_name", "location_id", "note",
  "amount_cents", "currency", "target_kind", "target_id", "pet_shares", "receipt_photo_path", "customer_id", "paid_status",
  "paid_cents", "paid_on", "due_on", "tax_rate_bp", "lines",
] as const;

export const CUSTOMER_WRITE_COLUMNS = ["id", "name", "email", "phone", "address", "note", "tax_exempt", "contact_id"] as const;
export const PRODUCT_WRITE_COLUMNS = ["id", "name", "unit", "unit_price_cents", "harvest_item_id", "is_meat", "taxable", "sort_order"] as const;
export const CATEGORY_WRITE_COLUMNS = ["id", "owner_id", "code", "name", "kind", "qb_account", "sort_order", "archived"] as const;
export const RECURRING_WRITE_KEYS = [
  "id", "title", "vendor", "amount_cents", "category_id", "scope", "location_id", "area_id", "pet_id", "target_kind",
  "target_id", "pet_shares", "cadence", "start_on", "next_due_on", "end_on", "active",
] as const;

export type CostScope = "farm" | "personal" | "mixed";
export type LineScope = "farm" | "personal";

export type Share = { petId: string; weight: number };

export type CostLine = {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  amountCents: number;
  taxCents: number;
  categoryId: string;
  scope: LineScope;
  sortOrder: number;
};

export type SaleLine = {
  id: string;
  harvestItemId: string;
  petId: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  amountCents: number;
  sortOrder: number;
  productId: string;
  taxable: boolean;
};

export function categoryFromRow(row: Record<string, unknown>): CategoryRow | null {
  const id = String(row.id ?? "");
  if (!id) return null;
  return {
    id,
    ownerId: String(row.owner_id ?? ""),
    code: String(row.code ?? ""),
    name: String(row.name ?? ""),
    qbAccount: String(row.qb_account ?? ""),
    sortOrder: Number(row.sort_order ?? 0),
    archived: row.archived === true,
  };
}

export type CategoryRow = {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  qbAccount: string;
  sortOrder: number;
  archived: boolean;
};

export type Named = { id: string; name: string; locationId?: string };

export function clip(value: string, max: number): string {
  const text = value.trim();
  return text.length <= max ? text : text.slice(0, max);
}

export function clipScope(raw: string | null | undefined): CostScope {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "personal" || value === "mixed" || value === "farm") return value;
  return "farm";
}

export function clipLineScope(raw: string | null | undefined): LineScope {
  return clipScope(raw) === "personal" ? "personal" : "farm";
}

export function clipKind(raw: string | null | undefined): TargetKind {
  const value = (raw ?? "").trim().toLowerCase();
  return (TARGET_KINDS as readonly string[]).includes(value) ? (value as TargetKind) : "place";
}

export function clipCadence(raw: string | null | undefined): Cadence {
  const value = (raw ?? "").trim().toLowerCase();
  return (CADENCES as readonly string[]).includes(value) ? (value as Cadence) : "monthly";
}

export function legacyCode(code: string, fallback: string): string {
  const value = code.trim().toLowerCase();
  if ((LEGACY_CATEGORIES as readonly string[]).includes(value)) return value;
  const fb = fallback.trim().toLowerCase();
  return (LEGACY_CATEGORIES as readonly string[]).includes(fb) ? fb : "other";
}

export function qbForCode(code: string): string {
  const value = code.trim().toLowerCase();
  return BUILTIN_CATEGORIES.find((row) => row.code === value)?.qb ?? "Other expenses";
}

export function qbAccount(categoryId: string, legacy: string, categories: Map<string, CategoryRow>): string {
  if (categoryId && categories.has(categoryId)) {
    const row = categories.get(categoryId)!;
    if (row.qbAccount.trim()) return row.qbAccount;
    return qbForCode(row.code);
  }
  return qbForCode(legacy);
}

export function categoryCodeFromName(name: string): string {
  return clip(name.toLowerCase().replace(/[^a-z0-9]+/g, "_"), 80);
}

export function lineTotal(quantity: number, unitPriceCents: number): number {
  if (quantity <= 0 || unitPriceCents <= 0) return 0;
  return Math.max(0, Math.round(quantity * unitPriceCents));
}

/** MoneySplit.split: floor each share except the last, which takes the remainder. */
export function splitCents(totalCents: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const w = weights.map((value) => Math.max(1, value));
  const sum = w.reduce((acc, value) => acc + value, 0);
  const out = new Array<number>(w.length).fill(0);
  let acc = 0;
  for (let i = 0; i < w.length - 1; i++) {
    out[i] = Math.floor((totalCents * w[i]) / sum);
    acc += out[i];
  }
  out[w.length - 1] = totalCents - acc;
  return out;
}

export function clampWeight(weight: number): number {
  if (!Number.isFinite(weight)) return 1;
  return Math.max(1, Math.min(99, Math.round(weight)));
}

export type CostTotals = {
  subtotal: number;
  tax: number;
  farm: number;
  personal: number;
  total: number;
  scope: CostScope;
};

export function costTotals(lines: CostLine[], taxCents: number): CostTotals {
  const tax = Math.max(0, taxCents);
  const live = lines.filter(Boolean);
  const weights = live.map((line) => Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, line.amountCents)));
  const subtotal = weights.reduce((sum, value) => sum + value, 0);
  const shares = splitCents(tax, weights);
  let farm = 0;
  let personal = 0;
  live.forEach((line, index) => {
    const taxShare = Math.max(0, shares[index] ?? 0);
    line.taxCents = taxShare;
    const part = Math.max(0, line.amountCents) + taxShare;
    if (clipLineScope(line.scope) === "personal") personal += part;
    else farm += part;
  });
  let scope: CostScope = "farm";
  if (farm > 0 && personal > 0) scope = "mixed";
  else if (personal > 0) scope = "personal";
  return { subtotal, tax, farm, personal, total: subtotal + tax, scope };
}

export function noLineTotals(amountCents: number, taxCents: number, headerScope: string): CostTotals {
  const total = Math.max(0, amountCents);
  const tax = Math.max(0, taxCents);
  const subtotal = Math.max(0, total - tax);
  if (clipScope(headerScope) === "personal") {
    return { subtotal, tax, farm: 0, personal: total, total, scope: "personal" };
  }
  return { subtotal, tax, farm: total, personal: 0, total, scope: "farm" };
}

export function farmCents(amountCents: number, farm: number, personal: number, scope: string): number {
  const sc = clipScope(scope);
  if (sc === "personal") return 0;
  if (farm === 0 && personal === 0 && (scope.trim() === "" || sc === "farm")) return Math.max(0, amountCents);
  return Math.max(0, farm);
}

export function personalCents(amountCents: number, farm: number, personal: number, scope: string): number {
  const sc = clipScope(scope);
  if (sc === "farm" && farm === 0 && personal === 0 && scope.trim() === "") return 0;
  if (sc === "personal" && personal === 0) return Math.max(0, amountCents);
  return Math.max(0, personal);
}

export function clipTaxBp(bp: number): number {
  if (!Number.isFinite(bp) || bp < 0) return 0;
  return Math.min(TAX_BP_MAX, Math.round(bp));
}

export function bpFromPercent(raw: string): number {
  const text = raw.trim().replace("%", "").replace(",", ".").trim();
  if (!text) return 0;
  const pct = Number(text);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return clipTaxBp(Math.round(pct * 100));
}

export function percentFromBp(bp: number): string {
  const value = clipTaxBp(bp);
  if (value <= 0) return "";
  if (value % 100 === 0) return String(value / 100);
  if (value % 10 === 0) return (value / 100).toFixed(1);
  return (value / 100).toFixed(2);
}

export function saleTaxCents(taxableSubtotal: number, taxRateBp: number): number {
  if (taxableSubtotal <= 0) return 0;
  const bp = clipTaxBp(taxRateBp);
  if (bp <= 0) return 0;
  return Math.round(taxableSubtotal * (bp / 10000));
}

export function saleTotals(lines: SaleLine[], taxRateBp: number): { subtotal: number; taxable: number; tax: number; total: number } {
  let subtotal = 0;
  let taxable = 0;
  for (const line of lines) {
    const amt = Math.max(0, line.amountCents);
    subtotal += amt;
    if (line.taxable) taxable += amt;
  }
  const tax = saleTaxCents(taxable, taxRateBp);
  return { subtotal, taxable, tax, total: subtotal + tax };
}

export function clipStatus(status: string | null | undefined): "paid" | "unpaid" | "partial" {
  const value = (status ?? "").trim().toLowerCase();
  if (value === UNPAID || value === PARTIAL || value === PAID) return value;
  return PAID;
}

export function normalizePaid(status: string, paidCents: number, amountCents: number): { status: "paid" | "unpaid" | "partial"; paidCents: number } {
  const st = (status ?? PAID).trim().toLowerCase();
  const paid = Math.max(0, paidCents);
  const amount = Math.max(0, amountCents);
  if (st === UNPAID) {
    if (paid >= amount && amount > 0) return { status: PAID, paidCents: amount };
    return { status: UNPAID, paidCents: 0 };
  }
  if (st === PARTIAL) {
    if (paid >= amount) return { status: PAID, paidCents: amount };
    if (paid <= 0) return { status: UNPAID, paidCents: 0 };
    return { status: PARTIAL, paidCents: paid };
  }
  if (st === PAID) return { status: PAID, paidCents: amount };
  if (paid >= amount && amount > 0) return { status: PAID, paidCents: amount };
  if (paid > 0) return { status: PARTIAL, paidCents: Math.min(paid, amount) };
  return { status: UNPAID, paidCents: 0 };
}

export function dollarsToCents(raw: string): number | null {
  const text = raw.trim().replace(/\$/g, "").replace(/,/g, "");
  if (!text) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

export function centsToDollars(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return "";
  const dollars = Math.floor(cents / 100);
  const frac = cents % 100;
  return frac === 0 ? String(dollars) : `${dollars}.${String(frac).padStart(2, "0")}`;
}

export function parseQty(raw: string): number {
  const text = raw.trim().replace(",", ".");
  if (!text) return 0;
  const value = Number(text);
  return value > 0 && Number.isFinite(value) ? value : 0;
}

export function trimQty(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value === Math.round(value)) return String(Math.round(value));
  return String(value);
}

export function normalizeUnit(raw: string): string {
  const value = raw.trim();
  if (!value) return "count";
  const lower = value.toLowerCase();
  if (lower === "each" || lower === "ea") return "count";
  if (lower === "gal" || lower === "gallons") return "gallon";
  if (lower === "qt" || lower === "quarts") return "quart";
  if (lower === "litre" || lower === "litres" || lower === "l") return "liter";
  if (lower === "lbs" || lower === "pound" || lower === "pounds") return "lb";
  if (lower === "ounce" || lower === "ounces") return "oz";
  if (lower === "kilogram" || lower === "kilograms") return "kg";
  if (lower === "gram" || lower === "grams") return "g";
  return clip(value, 40);
}

export function normalizeUnitOrEmpty(raw: string): string {
  return raw.trim() ? normalizeUnit(raw) : "";
}

export function unitChoices(current: string): string[] {
  const out: string[] = [...HARVEST_UNITS];
  const extra = current.trim() ? normalizeUnit(current) : "";
  if (extra && !(HARVEST_UNITS as readonly string[]).includes(extra)) out.push(extra);
  out.push(UNIT_CUSTOM);
  return out;
}

export function sharesJson(shares: Share[]): { pet_id: string; weight: number }[] {
  return shares
    .filter((share) => share.petId.trim())
    .map((share) => ({ pet_id: share.petId.trim(), weight: clampWeight(share.weight) }));
}

export function readShares(raw: unknown): Share[] {
  if (!Array.isArray(raw)) return [];
  const out: Share[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const petId = String(row.pet_id ?? "").trim();
    if (!petId) continue;
    out.push({ petId, weight: clampWeight(Number(row.weight ?? 1)) });
  }
  return out;
}

export type CostDraft = {
  id: string;
  spentOn: string;
  vendor: string;
  note: string;
  category: string;
  categoryId: string;
  taxCents: number;
  amountCents: number;
  scope: CostScope;
  currency: string;
  receiptPath: string;
  includeReceipt: boolean;
  lines: CostLine[];
  kind: TargetKind;
  targetId: string;
  shares: Share[];
  locationId: string;
  areaId: string;
  petId: string;
};

export function costPayload(draft: CostDraft, categories: CategoryRow[]): { p_cost: Record<string, unknown>; p_lines: Record<string, unknown>[] } {
  const lines = draft.lines.map((line, index) => ({ ...line, sortOrder: index, scope: clipLineScope(line.scope) }));
  const totals = lines.length ? costTotals(lines, draft.taxCents) : noLineTotals(draft.amountCents, draft.taxCents, draft.scope);
  const cat = categories.find((row) => row.id === draft.categoryId);
  const category = legacyCode(cat?.code ?? "", draft.category);
  const target = targetPayload(draft.kind, draft.targetId, draft.shares);
  const p_cost: Record<string, unknown> = {
    id: draft.id || undefined,
    pet_id: draft.petId || null,
    location_id: draft.locationId || null,
    area_id: draft.areaId || null,
    amount_cents: Math.max(0, totals.total),
    currency: draft.currency.trim() || "USD",
    category,
    vendor: clip(draft.vendor, 200),
    note: clip(draft.note, 2000),
    spent_on: draft.spentOn,
    supply_item_id: null,
    supply_qty: null,
    target_kind: target.target_kind,
    target_id: target.target_id,
    pet_shares: target.pet_shares,
    category_id: draft.categoryId || null,
    tax_cents: Math.max(0, totals.tax),
    lines: lines.map(costLineJson),
  };
  if (draft.includeReceipt) p_cost.receipt_photo_path = draft.receiptPath;
  if (!draft.id) delete p_cost.id;
  return { p_cost, p_lines: lines.map(costLineJson) };
}

function costLineJson(line: CostLine): Record<string, unknown> {
  const row: Record<string, unknown> = {
    description: clip(line.description, 200),
    quantity: line.quantity > 0 ? line.quantity : 1,
    unit: clip(line.unit, 40),
    unit_price_cents: Math.max(0, line.unitPriceCents),
    amount_cents: Math.max(0, line.amountCents),
    tax_cents: Math.max(0, line.taxCents),
    category_id: line.categoryId || null,
    scope: clipLineScope(line.scope),
    sort_order: line.sortOrder,
  };
  if (line.id) row.id = line.id;
  return row;
}

export type SaleDraft = {
  id: string;
  soldOn: string;
  buyerName: string;
  note: string;
  customerId: string;
  taxRateBp: number;
  paidStatus: string;
  paidCents: number;
  paidOn: string;
  dueOn: string;
  currency: string;
  receiptPath: string;
  includeReceipt: boolean;
  lines: SaleLine[];
  kind: TargetKind;
  targetId: string;
  shares: Share[];
  locationId: string;
  areaId: string;
  petId: string;
};

export function salePayload(draft: SaleDraft): { p_sale: Record<string, unknown>; p_lines: Record<string, unknown>[] } {
  const lines = draft.lines.map((line, index) => ({ ...line, sortOrder: index }));
  const totals = saleTotals(lines, draft.taxRateBp);
  const paid = normalizePaid(draft.paidStatus, draft.paidCents, totals.total);
  const sameUnit = lines.every((line) => line.unit === lines[0]?.unit);
  const quantity = sameUnit ? lines.reduce((sum, line) => sum + Math.max(0, line.quantity), 0) : lines[0]?.quantity ?? 0;
  const first = lines[0];
  const target = targetPayload(draft.kind, draft.targetId, draft.shares);
  const p_sale: Record<string, unknown> = {
    sold_on: draft.soldOn,
    kind: "product",
    harvest_item_id: first?.harvestItemId || null,
    item_name: clip(first?.itemName ?? "", 200),
    quantity: Math.max(0, quantity),
    unit: clip(first?.unit ?? "", 40),
    pet_id: draft.petId || first?.petId || null,
    buyer_name: clip(draft.buyerName, 200),
    location_id: draft.locationId || null,
    note: clip(draft.note, 2000),
    amount_cents: Math.max(0, totals.total),
    currency: draft.currency.trim() || "USD",
    target_kind: target.target_kind,
    target_id: target.target_id,
    pet_shares: target.pet_shares,
    customer_id: draft.customerId || null,
    paid_status: paid.status,
    paid_cents: paid.paidCents,
    paid_on: draft.paidOn || null,
    due_on: draft.dueOn || null,
    tax_rate_bp: clipTaxBp(draft.taxRateBp),
    lines: lines.map(saleLineJson),
  };
  if (draft.id) p_sale.id = draft.id;
  if (draft.includeReceipt) p_sale.receipt_photo_path = draft.receiptPath;
  return { p_sale, p_lines: lines.map(saleLineJson) };
}

function saleLineJson(line: SaleLine): Record<string, unknown> {
  const row: Record<string, unknown> = {
    harvest_item_id: line.harvestItemId || null,
    pet_id: line.petId || null,
    item_name: clip(line.itemName, 200),
    quantity: Math.max(0, line.quantity),
    unit: clip(line.unit, 40),
    unit_price_cents: Math.max(0, line.unitPriceCents),
    amount_cents: Math.max(0, line.amountCents),
    sort_order: line.sortOrder,
    product_id: line.productId || null,
    taxable: line.taxable,
  };
  if (line.id) row.id = line.id;
  return row;
}

function targetPayload(kind: TargetKind, targetId: string, shares: Share[]): { target_kind: TargetKind; target_id: string | null; pet_shares: { pet_id: string; weight: number }[] } {
  const k = clipKind(kind);
  if (k === "pets") return { target_kind: "pets", target_id: null, pet_shares: sharesJson(shares) };
  return { target_kind: k, target_id: targetId || null, pet_shares: [] };
}

export function customerWrite(input: { id: string; name: string; email: string; phone: string; address: string; note: string; taxExempt: boolean; contactId: string }): Record<string, unknown> {
  return {
    id: input.id,
    name: clip(input.name, 200),
    email: clip(input.email, 200),
    phone: clip(input.phone, 60),
    address: clip(input.address, 500),
    note: clip(input.note, 2000),
    tax_exempt: input.taxExempt,
    contact_id: input.contactId || null,
  };
}

export function productWrite(input: {
  id: string;
  name: string;
  unit: string;
  unitPriceCents: number;
  harvestItemId: string;
  meat: boolean;
  taxable: boolean;
  sortOrder: number;
}): Record<string, unknown> {
  return {
    id: input.id,
    name: clip(input.name, 200),
    unit: clip(normalizeUnitOrEmpty(input.unit), 40),
    unit_price_cents: Math.max(0, input.unitPriceCents),
    harvest_item_id: input.harvestItemId || null,
    is_meat: input.meat,
    taxable: input.taxable,
    sort_order: input.sortOrder,
  };
}

export function categoryWrite(input: { id: string; ownerId: string; name: string; code: string; qbAccount: string; sortOrder: number; archived: boolean }): Record<string, unknown> {
  const name = clip(input.name, 80);
  return {
    id: input.id,
    owner_id: input.ownerId,
    code: clip(input.code || categoryCodeFromName(name), 80),
    name,
    kind: "cost",
    qb_account: clip(input.qbAccount, 100),
    sort_order: input.sortOrder,
    archived: input.archived,
  };
}

export function recurringWrite(input: {
  id: string;
  title: string;
  vendor: string;
  amountCents: number;
  categoryId: string;
  scope: string;
  locationId: string;
  areaId: string;
  petId: string;
  kind: TargetKind;
  targetId: string;
  shares: Share[];
  cadence: string;
  startOn: string;
  nextDueOn: string;
  endOn: string;
  active: boolean;
}): Record<string, unknown> {
  const target = targetPayload(input.kind, input.targetId, input.shares);
  return {
    id: input.id,
    title: clip(input.title, 200),
    vendor: clip(input.vendor, 200),
    amount_cents: Math.max(0, input.amountCents),
    category_id: input.categoryId || null,
    scope: clipLineScope(input.scope),
    location_id: input.locationId || null,
    area_id: input.areaId || null,
    pet_id: input.petId || null,
    target_kind: target.target_kind,
    target_id: target.target_id,
    pet_shares: target.pet_shares,
    cadence: clipCadence(input.cadence),
    start_on: input.startOn,
    next_due_on: input.nextDueOn || input.startOn,
    end_on: input.endOn || null,
    active: input.active,
  };
}

/** ReceiptPhotoPaths.money / sale. Bucket is pet-photos. */
export function receiptPath(userId: string, id: string, extension: string, sale: boolean): string {
  const user = userId.trim();
  const row = id.trim();
  if (!user || !row) return "";
  const ext = extension.trim().toLowerCase().replace(/^\./, "").split("/").pop()?.split(".").pop() ?? "";
  const file = ext === "pdf" ? "pdf" : "jpg";
  return sale ? `${user}/money/receipts/sale-${row}.${file}` : `${user}/money/receipts/${row}.${file}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

export type ExportCost = {
  id: string;
  spentOn: string;
  category: string;
  categoryId: string;
  amountCents: number;
  currency: string;
  petId: string;
  petName: string;
  locationId: string;
  vendor: string;
  note: string;
  supplyQty: number;
  subtotalCents: number;
  taxCents: number;
  farmCents: number;
  personalCents: number;
  scope: string;
  lines: CostLine[];
};

export type ExportSale = {
  id: string;
  soldOn: string;
  itemName: string;
  quantity: number;
  unit: string;
  harvestItemId: string;
  buyerName: string;
  locationId: string;
  note: string;
  currency: string;
  amountCents: number;
  customerId: string;
  invoiceNo: string;
  subtotalCents: number;
  taxCents: number;
  paidStatus: string;
  paidCents: number;
  refundedCents: number;
  lines: SaleLine[];
};

export type ExportRefund = { saleId: string; amountCents: number; refundedOn: string; reason: string; buyerName: string; invoiceNo: string };
export type ExportTrace = {
  saleId: string;
  saleLineId: string;
  petId: string;
  lotCode: string;
  slaughteredOn: string;
  processor: string;
  packagedOn: string;
  note: string;
};

function csvCell(raw: string): string {
  let value = raw ?? "";
  if (value && risky(value[0]) && !/^[-+]?\d+(\.\d+)?$/.test(value)) value = `'${value}`;
  const quote = value.includes(",") || value.includes('"') || value.includes("\n") || value.includes("\r") || (value && (value.startsWith(" ") || value.endsWith(" ")));
  if (!quote) return value;
  return `"${value.replaceAll('"', '""')}"`;
}

function risky(char: string): boolean {
  return char === "=" || char === "+" || char === "-" || char === "@" || char === "\t" || char === "\r";
}

function csvRow(cells: string[]): string {
  return `${cells.map(csvCell).join(",")}\r\n`;
}

export function csvMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function csvNum(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (value === Math.round(value) && Math.abs(value) < 1e15) return String(Math.round(value));
  return value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

function nz(value: string | undefined): string {
  return value?.trim() ?? "";
}

function paidStatusCsv(sale: ExportSale): string {
  if (sale.refundedCents > 0) return "Refunded";
  if (sale.paidStatus === UNPAID) return "Not paid yet";
  if (sale.paidStatus === PARTIAL) return "Part paid";
  return "Paid";
}

function saleTitle(sale: ExportSale): string {
  const names = sale.lines.map((line) => line.itemName.trim()).filter(Boolean);
  if (names.length === 0) return sale.itemName;
  if (names.length === 1) return names[0];
  return `${names[0]} + ${names.length - 1} more`;
}

/** ExportCsv.money — CostsFragment passes extras true once money extras are on. */
export function exportMoneyCsv(
  costs: ExportCost[],
  sales: ExportSale[],
  places: Map<string, string>,
  pets: Map<string, string>,
  items: Map<string, string>,
  customers: Map<string, string> | null,
  extras: boolean,
): string {
  const head = ["Type", "Date", "Category or product", "Amount", "Currency", "Pet or group", "Place", "Quantity", "Unit", "Buyer or seller", "Note"];
  if (extras) head.push("Customer", "Invoice", "Subtotal", "Tax", "Total", "Paid status", "Paid", "Refunded", "Net", "QB account", "Scope", "Farm", "Personal");
  const rows: string[][] = [];
  for (const cost of costs) {
    const pet = cost.petId ? (pets.get(cost.petId) ?? cost.petName) : cost.petName ? `${cost.petName} (removed)` : "";
    const row = ["Cost", cost.spentOn, cost.category, csvMoney(cost.amountCents), cost.currency, pet, nz(places.get(cost.locationId)), cost.supplyQty > 0 ? csvNum(cost.supplyQty) : "", "", cost.vendor, cost.note];
    if (extras) {
      row.push(
        "", "", csvMoney(cost.subtotalCents), csvMoney(cost.taxCents), csvMoney(cost.amountCents), "", "", "", "",
        qbForCode(cost.category), clipScope(cost.scope),
        csvMoney(farmCents(cost.amountCents, cost.farmCents, cost.personalCents, cost.scope)),
        csvMoney(personalCents(cost.amountCents, cost.farmCents, cost.personalCents, cost.scope)),
      );
    }
    rows.push(row);
  }
  for (const sale of sales) {
    const lines = sale.lines.length ? sale.lines : [];
    if (lines.length === 0) rows.push(saleCsvRow(sale, items.get(sale.harvestItemId) ?? sale.itemName, sale.amountCents, sale.quantity, sale.unit, places, customers, extras));
    else {
      for (const line of lines) {
        const product = line.harvestItemId ? (items.get(line.harvestItemId) ?? line.itemName) : line.itemName;
        rows.push(saleCsvRow(sale, product, line.amountCents, line.quantity, line.unit, places, customers, extras));
      }
    }
  }
  rows.sort((a, b) => a[1].localeCompare(b[1]));
  return `\uFEFF${csvRow(head)}${rows.map(csvRow).join("")}`;
}

function saleCsvRow(
  sale: ExportSale,
  product: string,
  amount: number,
  qty: number,
  unit: string,
  places: Map<string, string>,
  customers: Map<string, string> | null,
  extras: boolean,
): string[] {
  const row = ["Sale", sale.soldOn, product, csvMoney(amount), sale.currency, "", nz(places.get(sale.locationId)), csvNum(qty), unit, sale.buyerName, sale.note];
  if (extras) {
    let customer = customers ? nz(customers.get(sale.customerId)) : "";
    if (!customer) customer = sale.buyerName;
    const net = Math.max(0, sale.amountCents - Math.max(0, sale.refundedCents));
    row.push(customer, nz(sale.invoiceNo), csvMoney(sale.subtotalCents), csvMoney(sale.taxCents), csvMoney(sale.amountCents), paidStatusCsv(sale), csvMoney(sale.paidCents), csvMoney(sale.refundedCents), csvMoney(net), "", "", "", "");
  }
  return row;
}

export function exportCostsByLine(costs: ExportCost[], places: Map<string, string>, categories: Map<string, CategoryRow>): string {
  const head = ["Date", "Vendor", "Item", "Quantity", "Unit", "Amount", "Tax", "Category", "QB account", "Scope", "Place", "Note"];
  let body = "";
  for (const cost of costs) {
    if (cost.lines.length === 0) {
      body += csvRow([
        cost.spentOn, cost.vendor, cost.note, "", "", csvMoney(cost.amountCents), csvMoney(cost.taxCents), cost.category,
        qbAccount(cost.categoryId, cost.category, categories), clipScope(cost.scope), nz(places.get(cost.locationId)), cost.note,
      ]);
      continue;
    }
    for (const line of cost.lines) {
      let cat = line.categoryId;
      let code = cost.category;
      const qb = qbAccount(line.categoryId, cost.category, categories);
      const known = categories.get(line.categoryId);
      if (known) {
        code = known.code;
        cat = known.name;
      }
      body += csvRow([
        cost.spentOn, cost.vendor, line.description, csvNum(line.quantity), line.unit, csvMoney(line.amountCents), csvMoney(line.taxCents),
        cat || code, qb, clipLineScope(line.scope), nz(places.get(cost.locationId)), cost.note,
      ]);
    }
  }
  return `\uFEFF${csvRow(head)}${body}`;
}

export function exportSalesByLine(sales: ExportSale[], places: Map<string, string>, items: Map<string, string>, customers: Map<string, string>): string {
  const head = ["Date", "Invoice", "Customer", "Item", "Quantity", "Unit", "Unit price", "Line total", "Taxable", "Place", "Note"];
  let body = "";
  for (const sale of sales) {
    let customer = nz(customers.get(sale.customerId));
    if (!customer) customer = sale.buyerName;
    for (const line of sale.lines) {
      const product = line.harvestItemId ? (items.get(line.harvestItemId) ?? line.itemName) : line.itemName;
      body += csvRow([
        sale.soldOn, nz(sale.invoiceNo), customer, product, csvNum(line.quantity), line.unit, csvMoney(line.unitPriceCents),
        csvMoney(line.amountCents), line.taxable ? "Yes" : "No", nz(places.get(sale.locationId)), sale.note,
      ]);
    }
  }
  return `\uFEFF${csvRow(head)}${body}`;
}

export function exportRefunds(refunds: ExportRefund[], sales: Map<string, ExportSale>): string {
  const head = ["Date", "Sale", "Invoice", "Amount", "Reason"];
  let body = "";
  for (const refund of refunds) {
    const sale = sales.get(refund.saleId);
    body += csvRow([refund.refundedOn, sale ? saleTitle(sale) : refund.saleId, sale ? nz(sale.invoiceNo) : "", csvMoney(refund.amountCents), nz(refund.reason)]);
  }
  return `\uFEFF${csvRow(head)}${body}`;
}

export function exportTrace(traces: ExportTrace[], sales: Map<string, ExportSale>, pets: Map<string, string>): string {
  const head = ["Date", "Sale", "Item", "Animal", "Lot", "Slaughter date", "Processor", "Packaged date", "Note"];
  let body = "";
  for (const trace of traces) {
    const sale = sales.get(trace.saleId);
    const item = sale?.lines.find((line) => line.id === trace.saleLineId)?.itemName ?? "";
    body += csvRow([
      sale?.soldOn ?? "", sale ? saleTitle(sale) : trace.saleId, item, nz(pets.get(trace.petId)), nz(trace.lotCode),
      nz(trace.slaughteredOn), nz(trace.processor), nz(trace.packagedOn), nz(trace.note),
    ]);
  }
  return `\uFEFF${csvRow(head)}${body}`;
}

export const IIF_HEADER = "!TRNS\tTRNSID\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tDOCNUM\tMEMO\r\n!SPL\tSPLID\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tDOCNUM\tMEMO\r\n!ENDTRNS\r\n";
const ACC_UNDEPOSITED = "Undeposited Funds";
const ACC_AR = "Accounts Receivable";
const ACC_SALES = "Farm sales";
const ACC_TAX = "Sales Tax Payable";
const ACC_TAX_PAID = "Sales Tax Paid";
const ACC_EXPENSE = "Farm expenses";
const ACC_CHECKING = "Checking";

function iifSanitize(raw: string): string {
  return raw.replace(/[\t\n\r]/g, " ").trim();
}

function iifDate(ymd: string): string {
  const text = ymd.trim();
  if (text.length >= 10 && text[4] === "-" && text[7] === "-") return `${text.slice(5, 7)}/${text.slice(8, 10)}/${text.slice(0, 4)}`;
  return iifSanitize(text);
}

function iifMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

type IifSplit = { account: string; amountCents: number; memo: string };
type IifTx = { type: string; date: string; account: string; name: string; memo: string; docnum: string; amountCents: number; splits: IifSplit[] };

function renderIif(txs: IifTx[]): string {
  let out = IIF_HEADER;
  for (const tx of txs) {
    out += `TRNS\t\t${iifSanitize(tx.type)}\t${tx.date}\t${iifSanitize(tx.account)}\t${iifSanitize(tx.name)}\t${iifMoney(tx.amountCents)}\t${iifSanitize(tx.docnum)}\t${iifSanitize(tx.memo)}\r\n`;
    for (const split of tx.splits) {
      out += `SPL\t\t${iifSanitize(tx.type)}\t${tx.date}\t${iifSanitize(split.account)}\t\t${iifMoney(split.amountCents)}\t${iifSanitize(tx.docnum)}\t${iifSanitize(split.memo)}\r\n`;
    }
    out += "ENDTRNS\r\n";
  }
  return out;
}

export function exportSalesIif(sales: ExportSale[], refunds: ExportRefund[], customers: Map<string, string>): string {
  const txs: IifTx[] = [];
  for (const sale of sales) {
    let name = sale.buyerName;
    if (sale.customerId) {
      const customer = customers.get(sale.customerId);
      if (customer) name = customer;
    }
    const splits: IifSplit[] = [];
    const lines = sale.lines.length ? sale.lines : [];
    for (const line of lines) splits.push({ account: ACC_SALES, amountCents: -Math.max(0, line.amountCents), memo: line.itemName });
    if (sale.taxCents > 0) splits.push({ account: ACC_TAX, amountCents: -sale.taxCents, memo: "Sales tax" });
    if (splits.length === 0) splits.push({ account: ACC_SALES, amountCents: -sale.amountCents, memo: sale.itemName });
    const invoice = sale.paidStatus === UNPAID || sale.paidStatus === PARTIAL;
    txs.push({
      type: invoice ? "INVOICE" : "CASH SALE",
      date: iifDate(sale.soldOn),
      account: invoice ? ACC_AR : ACC_UNDEPOSITED,
      name: iifSanitize(name),
      memo: iifSanitize(sale.itemName),
      docnum: iifSanitize(sale.invoiceNo),
      amountCents: sale.amountCents,
      splits,
    });
  }
  for (const refund of refunds) {
    if (refund.amountCents <= 0) continue;
    const amt = refund.amountCents;
    txs.push({
      type: "CREDIT MEMO",
      date: iifDate(refund.refundedOn),
      account: ACC_AR,
      name: iifSanitize(refund.buyerName),
      memo: iifSanitize(refund.reason),
      docnum: iifSanitize(refund.invoiceNo),
      amountCents: -amt,
      splits: [{ account: ACC_SALES, amountCents: amt, memo: refund.reason }],
    });
  }
  return renderIif(txs);
}

/** Farm costs only. Personal lines are left out. Tax is its own split. */
export function exportCostsIif(costs: ExportCost[], categories: Map<string, CategoryRow>): string {
  const txs: IifTx[] = [];
  for (const cost of costs) {
    const farm = farmCents(cost.amountCents, cost.farmCents, cost.personalCents, cost.scope);
    if (farm <= 0) continue;
    const splits: IifSplit[] = [];
    let farmTax = 0;
    if (cost.lines.length) {
      for (const line of cost.lines) {
        if (clipLineScope(line.scope) === "personal") continue;
        splits.push({ account: qbAccount(line.categoryId, cost.category, categories), amountCents: Math.max(0, line.amountCents), memo: line.description });
        farmTax += Math.max(0, line.taxCents);
      }
    } else if (clipScope(cost.scope) === "personal") {
      continue;
    } else {
      const lineAmt = cost.subtotalCents > 0 ? cost.subtotalCents : Math.max(0, farm - Math.max(0, cost.taxCents));
      splits.push({ account: qbAccount(cost.categoryId, cost.category, categories), amountCents: lineAmt, memo: cost.vendor || cost.note });
      farmTax = Math.max(0, Math.min(cost.taxCents, farm));
    }
    if (farmTax > 0) splits.push({ account: ACC_TAX_PAID, amountCents: farmTax, memo: "Tax" });
    if (splits.length === 0) splits.push({ account: ACC_EXPENSE, amountCents: farm, memo: cost.vendor });
    const splitFarm = splits.reduce((sum, split) => sum + split.amountCents, 0);
    txs.push({
      type: "CHECK",
      date: iifDate(cost.spentOn),
      account: ACC_CHECKING,
      name: iifSanitize(cost.vendor),
      memo: iifSanitize(cost.note || cost.vendor),
      docnum: iifSanitize(cost.id.length > 8 ? cost.id.slice(0, 8) : cost.id),
      amountCents: -splitFarm,
      splits,
    });
  }
  return renderIif(txs);
}

/** CostsFragment merges sales IIF with the cost transactions, dropping the second header. */
export function mergeIif(salesIif: string, costsIif: string): string {
  if (!salesIif) return costsIif;
  if (costsIif.length > IIF_HEADER.length) return salesIif + costsIif.slice(IIF_HEADER.length);
  return salesIif;
}

export function cadenceLabel(cadence: string): string {
  switch (clipCadence(cadence)) {
    case "weekly":
      return "Repeats every week";
    case "biweekly":
      return "Repeats every 2 weeks";
    case "quarterly":
      return "Repeats every 3 months";
    case "yearly":
      return "Repeats every year";
    default:
      return "Repeats monthly";
  }
}

export const MONEY_CSV_HEAD = ["Type", "Date", "Category or product", "Amount", "Currency", "Pet or group", "Place", "Quantity", "Unit", "Buyer or seller", "Note"];
export const MONEY_CSV_EXTRAS = ["Customer", "Invoice", "Subtotal", "Tax", "Total", "Paid status", "Paid", "Refunded", "Net", "QB account", "Scope", "Farm", "Personal"];
export const COST_LINE_CSV_HEAD = ["Date", "Vendor", "Item", "Quantity", "Unit", "Amount", "Tax", "Category", "QB account", "Scope", "Place", "Note"];
export const SALE_LINE_CSV_HEAD = ["Date", "Invoice", "Customer", "Item", "Quantity", "Unit", "Unit price", "Line total", "Taxable", "Place", "Note"];
export const REFUND_CSV_HEAD = ["Date", "Sale", "Invoice", "Amount", "Reason"];
export const TRACE_CSV_HEAD = ["Date", "Sale", "Item", "Animal", "Lot", "Slaughter date", "Processor", "Packaged date", "Note"];
