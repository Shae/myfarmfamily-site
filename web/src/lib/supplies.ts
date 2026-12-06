import { isMyFarm, type KeyOption } from "./key-session";

export const SUPPLY_KINDS = [
  { value: "food", label: "Food" },
  { value: "breeding", label: "Breeding" },
  { value: "medicine", label: "Medicine cabinet" },
  { value: "other", label: "Other" },
] as const;

export const SUPPLY_STATUSES = [
  { value: "all", label: "All" },
  { value: "out", label: "Out" },
  { value: "low", label: "Running low" },
] as const;

/** SupplyUnits.ALL — stock units for Supplies (mirrors private.supply_convert). */
export const SUPPLY_UNITS = ["lbs", "kg", "oz", "cups", "cans", "bags", "tablets", "ml", "doses", "items"] as const;
export type SupplyUnit = (typeof SUPPLY_UNITS)[number];
export const DEFAULT_CUPS_PER_LB = 4;

const UNIT_LABELS: Record<SupplyUnit, string> = {
  lbs: "lbs",
  kg: "kg",
  oz: "oz",
  cups: "cups",
  cans: "cans",
  bags: "bags",
  tablets: "tablets",
  ml: "mL",
  doses: "doses",
  items: "items",
};

export const SUPPLY_UNIT_OPTIONS = SUPPLY_UNITS.map((value) => ({ value, label: UNIT_LABELS[value] }));

export const COUNT_REASONS = ["miscount", "waste", "lost", "expired", "damaged", "unlogged_use", "other"] as const;
export type CountReason = (typeof COUNT_REASONS)[number];

const REASON_LABELS: Record<CountReason, string> = {
  miscount: "Miscount",
  waste: "Spilled or wasted",
  lost: "Lost",
  expired: "Expired",
  damaged: "Damaged",
  unlogged_use: "Used but not logged",
  other: "Other",
};

export const COUNT_REASON_OPTIONS = COUNT_REASONS.map((value) => ({ value, label: REASON_LABELS[value] }));

export const ACTIVITY_FILTERS = [
  { value: "all", label: "All" },
  { value: "use", label: "Uses" },
  { value: "fill", label: "Restocks" },
  { value: "count", label: "Counts" },
] as const;

export const MEASURE_MAX = 12;
export const MEASURE_NAME_MAX = 24;
export const COUNT_NOTE_MAX = 300;

/** MedFields keys on a supply (Medicine details). */
export const SUPPLY_MED_FIELDS = [
  { key: "strength", label: "Strength (optional)" },
  { key: "form", label: "Form, like tablet or liquid (optional)" },
  { key: "active_ingredient", label: "Active ingredient (optional)" },
  { key: "lot", label: "Lot (optional)" },
  { key: "expiry", label: "Expiry (optional)", hint: "Like 2027-06" },
  { key: "withdrawal_meat_days", label: "Meat withdrawal, days (optional)" },
  { key: "withdrawal_milk_hours", label: "Milk withdrawal, hours (optional)" },
  { key: "withdrawal_eggs_days", label: "Egg withdrawal, days (optional)" },
  { key: "label_url", label: "Label link (optional)" },
] as const;

const MED_PARSE_KEYS = [
  "active_ingredient",
  "strength",
  "dose_text",
  "withdrawal_meat_days",
  "withdrawal_milk_hours",
  "withdrawal_eggs_days",
  "lot",
  "expiry",
  "label_url",
  "form",
] as const;

export function suppliesUnlocked(input: { productIds: string[]; unlockAll: boolean }): boolean {
  if (input.unlockAll) return true;
  return input.productIds.includes("feature_supplies") || input.productIds.includes("supplies");
}

export function suppliesWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  return input.key.kind.trim().toLowerCase() === "family";
}

export function supplyKind(category: string): string {
  const key = category.trim().toLowerCase();
  if (!key || key === "food") return "food";
  if (key === "meds" || key === "medicine") return "medicine";
  if (key === "breeding") return "breeding";
  return "other";
}

export function supplyIsOut(amount: number | null): boolean {
  return amount != null && Number.isFinite(amount) && amount <= 0;
}

export function supplyIsLow(amount: number | null, lowValue: number | null): boolean {
  if (amount == null || lowValue == null || !Number.isFinite(amount) || !Number.isFinite(lowValue)) return false;
  return amount > 0 && amount <= lowValue;
}

export function supplyMatches(
  item: { category: string; amount: number | null; lowValue: number | null; name: string },
  status: string,
  kinds: string[],
  search: string,
): boolean {
  if (status === "out" && !supplyIsOut(item.amount)) return false;
  if (status === "low" && !supplyIsLow(item.amount, item.lowValue)) return false;
  if (kinds.length && !kinds.includes(supplyKind(item.category))) return false;
  const q = search.trim().toLowerCase();
  if (q && !item.name.toLowerCase().includes(q)) return false;
  return true;
}

export function supplyUnitNormalize(unit: string | null | undefined): SupplyUnit {
  const u = (unit ?? "").trim().toLowerCase();
  return (SUPPLY_UNITS as readonly string[]).includes(u) ? (u as SupplyUnit) : "lbs";
}

export function supplyUnitLabel(unit: string | null | undefined): string {
  return UNIT_LABELS[supplyUnitNormalize(unit)];
}

export function supplyConvertible(unit: string | null | undefined): boolean {
  const u = supplyUnitNormalize(unit);
  return u === "lbs" || u === "kg" || u === "oz" || u === "cups";
}

function lbsPer(unit: SupplyUnit, cupsPerLb: number): number {
  if (unit === "lbs") return 1;
  if (unit === "kg") return 2.2046226218;
  if (unit === "oz") return 0.0625;
  if (unit === "cups") return cupsPerLb > 0 ? 1 / cupsPerLb : Number.NaN;
  return Number.NaN;
}

/** qty in `from` expressed in `to`; NaN when they cannot convert. */
export function supplyConvert(qty: number, from: string | null | undefined, to: string | null | undefined, cupsPerLb: number): number {
  const f = supplyUnitNormalize(from);
  const t = supplyUnitNormalize(to);
  if (f === t) return qty;
  const a = lbsPer(f, cupsPerLb);
  const b = lbsPer(t, cupsPerLb);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return Number.NaN;
  return (qty * a) / b;
}

/** "12", "12.5", "0.25". Never scientific. */
export function supplyNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const abs = Math.abs(value);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  const out = new Intl.NumberFormat("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(value);
  return out === "-0" ? "0" : out;
}

export function supplyAmount(value: number, unit: string | null | undefined): string {
  return `${supplyNumber(value)} ${supplyUnitLabel(unit)}`;
}

function fraction(raw: string): number {
  try {
    const parts = raw.trim().split(/\s+/);
    let whole = 0;
    const frac = parts[parts.length - 1] ?? "";
    if (parts.length === 2) whole = Number(parts[0].replace(",", "."));
    else if (parts.length > 2) return Number.NaN;
    const nd = frac.split("/");
    if (nd.length !== 2) return Number.NaN;
    const n = Number(nd[0].trim());
    const d = Number(nd[1].trim());
    if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return Number.NaN;
    const value = whole + n / d;
    return Number.isFinite(value) ? value : Number.NaN;
  } catch {
    return Number.NaN;
  }
}

/**
 * Parses user input; NaN when empty or invalid. Accepts "0.5", "1,5", "1/2",
 * "1 1/2" and the ½ ¼ ¾ ⅓ ⅔ glyphs (SupplyUnits.parse).
 */
export function parseSupplyQty(text: string | null | undefined): number {
  let raw = (text ?? "").toString().trim();
  raw = raw
    .replace("\u00BD", " 1/2")
    .replace("\u00BC", " 1/4")
    .replace("\u00BE", " 3/4")
    .replace("\u2153", " 1/3")
    .replace("\u2154", " 2/3")
    .trim();
  if (!raw) return Number.NaN;
  if (raw.includes("/")) return fraction(raw);
  raw = raw.replace(",", ".");
  const value = Number(raw);
  return Number.isFinite(value) ? value : Number.NaN;
}

export function logUseError(qty: number): string | null {
  if (!Number.isFinite(qty) || qty <= 0) return "Enter an amount.";
  return null;
}

export function countReasonLabel(reason: string | null | undefined): string {
  const key = (reason ?? "").trim();
  return key in REASON_LABELS ? REASON_LABELS[key as CountReason] : "";
}

export function countDiffText(actual: number, expected: number, unit: string): string {
  const d = actual - expected;
  if (Math.abs(d) < 1e-9) return "Matches what was expected.";
  const sign = d > 0 ? "+" : "\u2212";
  return `Difference: ${sign}${supplyAmount(Math.abs(d), unit)}`;
}

export function countError(qty: number, expected: number, reason: string, note: string): string | null {
  if (!Number.isFinite(qty) || qty < 0) return "Enter an amount.";
  const same = Math.abs(qty - expected) < 1e-9;
  if (!same && !reason.trim()) return "Pick a reason for the difference.";
  if (!same && reason === "other" && !note.trim()) return "Add a short note for Other.";
  return null;
}

/** CloudSupplies.change → supply_change. mode fill | use | adjust. Log use sends a positive amount. */
export function supplyChangeArgs(id: string, mode: "fill" | "use" | "adjust", amount: number, note: string) {
  return { p_id: id, p_mode: mode, p_amount: amount, p_note: note };
}

/** CloudSupplies.count → supply_count. */
export function supplyCountArgs(id: string, actual: number, expected: number, reason: string, note: string) {
  const same = Math.abs(actual - expected) < 1e-9;
  const why = same ? "" : reason;
  const extra = why === "other" ? note.trim().slice(0, COUNT_NOTE_MAX) : "";
  return { p_id: id, p_actual: actual, p_reason: why, p_note: extra };
}

export type SupplyMeasure = { name: string; qty: number; unit: SupplyUnit };

export function measureValid(m: { name: string; qty: number; unit: string }): boolean {
  const n = m.name.trim();
  return Boolean(n) && n.length <= MEASURE_NAME_MAX && m.qty > 0 && m.qty <= 100000 && Number.isFinite(m.qty);
}

export function measureToStock(m: SupplyMeasure, count: number, stockUnit: string | null | undefined, cupsPerLb: number): number {
  return supplyConvert(count * m.qty, m.unit, stockUnit, cupsPerLb);
}

export function measureFits(m: SupplyMeasure, stockUnit: string | null | undefined, cupsPerLb: number): boolean {
  return Number.isFinite(measureToStock(m, 1, stockUnit, cupsPerLb));
}

export function measureDescribe(m: SupplyMeasure, unitLabel: string): string {
  return `1 ${m.name.trim()} = ${supplyNumber(m.qty)} ${unitLabel}`;
}

export function parseMeasures(json: unknown): SupplyMeasure[] {
  let arr: unknown[] = [];
  if (Array.isArray(json)) arr = json;
  else if (typeof json === "string") {
    const text = json.trim();
    if (!text) return [];
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      return [];
    }
  } else return [];
  const out: SupplyMeasure[] = [];
  for (const row of arr) {
    if (out.length >= MEASURE_MAX) break;
    if (!row || typeof row !== "object") continue;
    const obj = row as { name?: unknown; qty?: unknown; unit?: unknown };
    const m: SupplyMeasure = {
      name: typeof obj.name === "string" ? obj.name : "",
      qty: Number(obj.qty ?? 0),
      unit: supplyUnitNormalize(typeof obj.unit === "string" ? obj.unit : "lbs"),
    };
    if (measureValid(m)) out.push(m);
  }
  return out;
}

/** Valid measures only, at most MAX, names trimmed; duplicate names keep the last one. */
export function measuresPayload(measures: SupplyMeasure[]): { name: string; qty: number; unit: string }[] {
  const keep: SupplyMeasure[] = [];
  for (const m of measures) {
    if (!measureValid(m)) continue;
    const key = m.name.trim().toLowerCase();
    for (let i = keep.length - 1; i >= 0; i--) {
      if (keep[i].name.trim().toLowerCase() === key) keep.splice(i, 1);
    }
    keep.push({ name: m.name.trim(), qty: m.qty, unit: supplyUnitNormalize(m.unit) });
  }
  return keep.slice(Math.max(0, keep.length - MEASURE_MAX)).map((m) => ({ name: m.name, qty: m.qty, unit: m.unit }));
}

export function findMeasure(list: SupplyMeasure[], name: string | null | undefined): SupplyMeasure | null {
  if (name == null) return null;
  const key = name.trim().toLowerCase();
  return list.find((m) => m.name.trim().toLowerCase() === key) ?? null;
}

/** CloudSupplies.setMeasures → supply_item_set_measures. */
export function supplySetMeasuresArgs(id: string, measures: SupplyMeasure[]) {
  return { p_id: id, p_measures: measuresPayload(measures) };
}

export type SupplyLedgerRow = {
  kind: string;
  delta: number;
  amountAfter: number;
  note: string;
  createdAt: string;
  me: boolean;
  actor: string;
  pet: string;
  reason: string;
  manual: boolean;
  cost: number | null;
  pending: boolean;
};

export function parseLedgerRow(raw: Record<string, unknown>): SupplyLedgerRow {
  const costRaw = raw.cost;
  const cost = costRaw == null || costRaw === "" ? null : Number(costRaw);
  return {
    kind: String(raw.kind ?? ""),
    delta: Number(raw.delta ?? 0),
    amountAfter: Number(raw.amount_after ?? 0),
    note: String(raw.note ?? ""),
    createdAt: String(raw.created_at ?? ""),
    me: raw.is_me === true,
    actor: String(raw.actor ?? ""),
    pet: String(raw.pet ?? ""),
    manual: raw.manual === true,
    reason: raw.reason == null ? "" : String(raw.reason),
    cost: cost != null && Number.isFinite(cost) ? cost : null,
    pending: raw.pending === true,
  };
}

export function activityMatches(filter: string, kind: string | null | undefined): boolean {
  const k = kind ?? "";
  if (filter === "use") return k === "use";
  if (filter === "fill") return k === "fill";
  if (filter === "count") return k !== "use" && k !== "fill";
  return true;
}

function formatCost(cost: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cost);
}

export function ledgerWhat(row: SupplyLedgerRow): string {
  if (row.kind === "fill") {
    let what = row.note.toLowerCase() === "starting amount" ? "Starting amount" : "Bought more";
    if (row.cost != null) what = `${what} · paid ${formatCost(row.cost)}`;
    if (row.note && row.note.toLowerCase() !== "starting amount") what = `${what} — ${row.note}`;
    return what;
  }
  if (row.kind === "use" && row.manual) {
    return row.note ? `Logged use — ${row.note}` : "Logged use";
  }
  if (row.kind === "use") {
    if (row.delta > 0) return "Feeding undone";
    return row.pet ? `Fed ${row.pet}` : "Feeding";
  }
  if (row.kind === "count") {
    const why = countReasonLabel(row.reason);
    let what = why ? `Counted · ${why}` : "Counted";
    if (row.reason === "other" && row.note) what = `${what} — ${row.note}`;
    return what;
  }
  return "Adjusted";
}

export function ledgerWhen(iso: string, now: number): string {
  if (!iso) return "";
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at) || at <= 0) return "";
  const diff = now - at;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "just now";
  if (diff < hour) {
    const n = Math.floor(diff / minute);
    return `${n} min. ago`;
  }
  if (diff < day) {
    const n = Math.floor(diff / hour);
    return `${n} hr. ago`;
  }
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  if (at >= startToday.getTime() - day && at < startToday.getTime()) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(at));
}

export function ledgerBy(row: SupplyLedgerRow, now: number): string {
  const who = row.me || !row.actor.trim() ? "You" : row.actor;
  const when = ledgerWhen(row.createdAt, now);
  let by = when ? `${who} · ${when}` : who;
  if (row.pending) by = `${by} · Saved here, will sync`;
  return by;
}

export function ledgerDelta(delta: number, unit: string): string {
  const sign = delta > 0 ? "+" : delta < 0 ? "\u2212" : "";
  return `${sign}${supplyAmount(Math.abs(delta), unit)}`;
}

export function safeHttps(raw: string | null | undefined): string {
  const url = (raw ?? "").trim();
  return url.toLowerCase().startsWith("https://") && !url.includes(" ") ? url : "";
}

export type MedFacts = { values: Record<string, string>; sources: Record<string, string>; confirmedAt: number };

export function emptyMed(): MedFacts {
  return { values: {}, sources: {}, confirmedAt: 0 };
}

export function parseMed(raw: unknown): MedFacts {
  const empty = emptyMed();
  let obj: Record<string, unknown> | null = null;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) obj = raw as Record<string, unknown>;
  else if (typeof raw === "string") {
    const text = raw.trim();
    if (!text || text === "null") return empty;
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object") obj = parsed as Record<string, unknown>;
    } catch {
      return empty;
    }
  }
  if (!obj) return empty;
  const valuesIn = obj.values && typeof obj.values === "object" ? (obj.values as Record<string, unknown>) : {};
  const sourcesIn = obj.sources && typeof obj.sources === "object" ? (obj.sources as Record<string, unknown>) : {};
  const values: Record<string, string> = {};
  const sources: Record<string, string> = {};
  for (const key of MED_PARSE_KEYS) {
    const v = valuesIn[key];
    if (v == null || String(v).trim() === "" || String(v).toLowerCase() === "null") continue;
    values[key] = String(v).trim().slice(0, 200);
    sources[key] = typeof sourcesIn[key] === "string" ? String(sourcesIn[key]) : "";
  }
  const confirmedAt = Number(obj.confirmed_at ?? 0);
  return { values, sources, confirmedAt: Number.isFinite(confirmedAt) ? confirmedAt : 0 };
}

export function medPayload(facts: MedFacts, now = Date.now()): Record<string, unknown> | Record<string, never> {
  const values: Record<string, string> = {};
  const sources: Record<string, string> = {};
  for (const key of MED_PARSE_KEYS) {
    let v = (facts.values[key] ?? "").trim().slice(0, 200);
    if (key === "label_url") v = safeHttps(v);
    if (!v) continue;
    values[key] = v;
    sources[key] = (facts.sources[key] ?? "").trim() || "you";
  }
  if (Object.keys(values).length === 0) return {};
  return { values, sources, confirmed_at: facts.confirmedAt || now };
}

/** CloudSupplies.setItemMed → supply_item_set_med. Blank JSON is {}. */
export function supplySetMedArgs(id: string, facts: MedFacts, now = Date.now()) {
  return { p_id: id, p_med: medPayload(facts, now) };
}

/** CloudSupplies.setItemPhoto → supply_item_set_photo. */
export function supplySetPhotoArgs(id: string, path: string) {
  return { p_id: id, p_path: path };
}

export function countRpcMessage(raw: string): string {
  const text = raw.toLowerCase();
  if (text.includes("forbidden")) return "You can't count supplies at this Place.";
  if (text.includes("reason_required")) return "Pick a reason for the difference.";
  if (text.includes("note_required")) return "Add a short note for Other.";
  return "";
}

export const BARCODE_WEB_COPY = "Not on the web yet. Use the My Farm Family mobile app for now.";
export const LOG_USE_INFO =
  "Use this when you take some out without logging a pet's care, like topping up a shared feeder or treating a stray. Type how much you used. Add a note if it helps. It comes off on-hand and shows in this supply's activity. If you logged too much, use Count to fix what's really there.";
export const MEASURES_INFO =
  "Measures let you enter amounts the way you scoop them, like 1 scoop = 0.4 lb. Feeding amounts entered in a measure are changed to this supply's unit before stock goes down. The cup line sets how much one cup of this supply weighs.";

