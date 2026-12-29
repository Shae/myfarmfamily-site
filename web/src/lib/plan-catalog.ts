import { displayTierName, formatBytes } from "./format";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./site";

/** One row from GET /rest/v1/rpc/plan_catalog. The function returns a JSON array. */
export type PlanRow = {
  plan_id: string;
  display_name: string;
  sort_order: number;
  monthly_cents: number | null;
  currency: string;
  yearly_cents: number | null;
  yearly_is_proposal: boolean;
  pet_slots: number | null;
  plant_slots: number | null;
  storage_bytes: number | null;
  history_days: number | null;
  included_family_keys: number;
  included_general_keys: number;
  identify_monthly: number | null;
  includes_unlocks: boolean | null;
};

export type PlanTableModel = {
  heads: string[];
  rows: { label: string; cells: string[] }[];
  note: string;
};

const NOTE =
  "Garden, Harvest, Supplies, and Stork Watch are free for everyone. When one-time unlocks are included, that covers every paid one-time unlock while the subscription is active, except the unlimited Species Identify pack. Extra slot packs, token packs, transfers, and extra keys are not part of a plan. Yearly prices are proposals and are not shown.";

const MISSING =
  "Plan prices and limits come from the plan list. They are left blank here until that list answers, so this page does not show a guessed number.";

/** Build-time fetch uses the cache. The browser calls again with live=true. */
export async function loadPlanCatalog(live = false): Promise<PlanRow[] | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/plan_catalog`, {
      method: "GET",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      cache: live ? "no-store" : "force-cache",
    });
    if (!response.ok) return null;
    return parsePlanCatalog(await response.json());
  } catch {
    return null;
  }
}

export function parsePlanCatalog(data: unknown): PlanRow[] | null {
  const body = typeof data === "string" ? safeJson(data) : data;
  if (!Array.isArray(body)) return null;
  const rows = body.map(asRow).filter((row): row is PlanRow => row != null);
  return rows.length ? rows : null;
}

export function planTable(rows: PlanRow[] | null): PlanTableModel {
  if (!rows) return { heads: [], rows: [], note: MISSING };
  const plans = [...rows].sort((a, b) => a.sort_order - b.sort_order);
  const heads = plans.map((plan) => displayTierName(plan.display_name));
  const row = (label: string, cell: (plan: PlanRow) => string) => ({
    label,
    cells: plans.map(cell),
  });
  const tableRows = [
    row("Price", (plan) => (plan.monthly_cents == null ? "" : priceLabel(plan.monthly_cents))),
    row("Animals", (plan) => (plan.pet_slots == null ? "Unlimited" : String(plan.pet_slots))),
    row("Plant types", (plan) => (plan.plant_slots == null ? "Unlimited" : String(plan.plant_slots))),
    row("Storage", (plan) => storageLabel(plan)),
    row("History", (plan) => (plan.history_days == null ? "" : `${plan.history_days} days`)),
    row("One-time unlocks", unlockLabel),
    row("Keys included", keyLabel),
    row("Identify uses a month", (plan) => (plan.identify_monthly == null ? "" : String(plan.identify_monthly))),
  ];
  if (plans.some((plan) => plan.yearly_cents != null && !plan.yearly_is_proposal)) {
    tableRows.splice(
      1,
      0,
      row("Yearly price", (plan) =>
        plan.yearly_is_proposal || plan.yearly_cents == null ? "" : priceLabel(plan.yearly_cents).replace(/\/mo$/, "/yr"),
      ),
    );
  }
  return { heads, rows: tableRows, note: NOTE };
}

export function priceLabel(cents: number): string {
  const dollars = cents / 100;
  const text = Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
  return cents === 0 ? text : `${text}/mo`;
}

function storageLabel(plan: PlanRow): string {
  const size = formatBytes(plan.storage_bytes);
  if (!size || size === "—") return "";
  return plan.included_family_keys > 0 ? `${size}, shared` : size;
}

function unlockLabel(plan: PlanRow): string {
  if (plan.includes_unlocks == null) return "";
  return plan.includes_unlocks ? "Included while subscribed" : "Not included";
}

function keyLabel(plan: PlanRow): string {
  const parts: string[] = [];
  if (plan.included_family_keys > 0) parts.push(`${plan.included_family_keys} Family keys`);
  if (plan.included_general_keys > 0) parts.push(`${plan.included_general_keys} General keys`);
  return parts.join(", ");
}

function asRow(raw: unknown): PlanRow | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const planId = text(row.plan_id);
  const name = text(row.display_name);
  if (!planId || !name) return null;
  return {
    plan_id: planId,
    display_name: name,
    sort_order: numberOr(row.sort_order, 0),
    monthly_cents: optionalNumber(row.monthly_cents),
    currency: text(row.currency) || "USD",
    yearly_cents: optionalNumber(row.yearly_cents),
    yearly_is_proposal: Boolean(row.yearly_is_proposal),
    pet_slots: optionalNumber(row.pet_slots),
    plant_slots: optionalNumber(row.plant_slots),
    storage_bytes: optionalNumber(row.storage_bytes),
    history_days: optionalNumber(row.history_days),
    included_family_keys: numberOr(row.included_family_keys, 0),
    included_general_keys: numberOr(row.included_general_keys, 0),
    identify_monthly: optionalNumber(row.identify_monthly),
    includes_unlocks: typeof row.includes_unlocks === "boolean" ? row.includes_unlocks : null,
  };
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function numberOr(value: unknown, fallback: number): number {
  const parsed = optionalNumber(value);
  return parsed == null ? fallback : parsed;
}

function optionalNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
