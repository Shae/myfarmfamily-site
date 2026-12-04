import { formatBytes } from "./format";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./site";

export type PlanTier = {
  plan_id: string;
  rank: number;
  title: string;
  monthly_cents: number | null;
  cloud_sync: boolean;
  unlock_all: boolean;
  household: boolean;
  storage_bytes: number | null;
  pet_slots: number | null;
  plant_slots: number | null;
  included_keys: number;
  key_kind: string | null;
  history_days: number | null;
  business_features: boolean;
  notes: string | null;
};

export type IdentifyAllowance = { monthly_included: number; daily_cap: number };

export type PlanCatalog = {
  tiers: PlanTier[];
  identify_animal: Record<string, IdentifyAllowance>;
};

export type PlanTableModel = {
  heads: string[];
  rows: { label: string; cells: string[] }[];
  note: string;
};

const NOTE =
  "Plus, Family, and Business include every paid one-time unlock while the subscription is active: Garden, Harvest, Stork Watch, Supplies, the dose calculator, Keep pet records, custom colors, themes, and icon packs. The unlimited Species Identify pack is excluded from every plan. Extra slot packs, token packs, transfers, and extra keys are not part of a plan. Yearly prices are proposals and are not shown.";

const MISSING =
  "Plan prices and limits come from the plan list. They are left blank here until that list answers, so this page does not show a guessed number.";

/** Public catalog. plan_tiers itself is authenticated-only; plan_catalog() is the anon read. */
export async function loadPlanCatalog(live = false): Promise<PlanCatalog | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/plan_catalog`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: live ? "no-store" : "force-cache",
    });
    if (!response.ok) return null;
    return parsePlanCatalog(await response.json());
  } catch {
    return null;
  }
}

/** Accepts the current jsonb object, or a bare tier array if the RPC shape changes. */
export function parsePlanCatalog(data: unknown): PlanCatalog | null {
  const body = typeof data === "string" ? safeJson(data) : data;
  if (Array.isArray(body)) {
    const tiers = body.map(asTier).filter((tier): tier is PlanTier => tier != null);
    return tiers.length ? { tiers, identify_animal: {} } : null;
  }
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const rawTiers = record.tiers ?? record.plans;
  if (!Array.isArray(rawTiers)) return null;
  const tiers = rawTiers.map(asTier).filter((tier): tier is PlanTier => tier != null);
  if (!tiers.length) return null;
  return { tiers, identify_animal: identifyMap(record.identify_animal ?? record.identify) };
}

export function planTable(catalog: PlanCatalog | null): PlanTableModel {
  if (!catalog) return { heads: [], rows: [], note: MISSING };
  const tiers = [...catalog.tiers].sort((a, b) => a.rank - b.rank);
  const heads = tiers.map((tier) => tier.title);
  const row = (label: string, cell: (tier: PlanTier) => string) => ({
    label,
    cells: tiers.map(cell),
  });
  const identify = tiers.map((tier) => {
    const allowance = catalog.identify_animal?.[tier.plan_id];
    return allowance ? String(allowance.monthly_included) : "";
  });
  return {
    heads,
    rows: [
      row("Price", (tier) => (tier.monthly_cents == null ? "" : priceLabel(tier.monthly_cents))),
      row("Animals", (tier) => (tier.pet_slots == null ? "Unlimited" : String(tier.pet_slots))),
      row("Plant types", (tier) => (tier.plant_slots == null ? "Unlimited" : String(tier.plant_slots))),
      row("Cloud storage", (tier) => {
        const size = formatBytes(tier.storage_bytes);
        return tier.household && size ? `${size}, shared` : size;
      }),
      row("History", (tier) => historyLabel(tier.history_days)),
      row("Backup and sync", (tier) => (tier.cloud_sync ? "Yes" : "")),
      row("One-time unlocks", unlockLabel),
      row("Keys included", (tier) => keyLabel(tier)),
      row("Household", (tier) => (tier.household ? "Yes" : "")),
      { label: "Identify uses a month", cells: identify },
    ],
    note: NOTE,
  };
}

export function priceLabel(cents: number): string {
  const dollars = cents / 100;
  const text = Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
  return cents === 0 ? text : `${text}/mo`;
}

function historyLabel(days: number | null): string {
  if (days == null) return "";
  if (days % 365 === 0) {
    const years = days / 365;
    return years === 1 ? "1 year" : `${years} years`;
  }
  return `${days} days`;
}

function unlockLabel(tier: PlanTier): string {
  if (tier.unlock_all) return "Included while subscribed";
  if (tier.plan_id === "cloud") return "Not included";
  return "Separate purchase";
}

function asTier(raw: unknown): PlanTier | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const planId = text(row.plan_id ?? row.id);
  if (!planId) return null;
  return {
    plan_id: planId,
    rank: numberOr(row.rank, 0),
    title: text(row.title) || planId,
    monthly_cents: row.monthly_cents == null ? null : numberOr(row.monthly_cents, 0),
    cloud_sync: Boolean(row.cloud_sync),
    unlock_all: Boolean(row.unlock_all),
    household: Boolean(row.household),
    storage_bytes: row.storage_bytes == null ? null : numberOr(row.storage_bytes, 0),
    pet_slots: row.pet_slots == null ? null : numberOr(row.pet_slots, 0),
    plant_slots: row.plant_slots == null ? null : numberOr(row.plant_slots, 0),
    included_keys: numberOr(row.included_keys, 0),
    key_kind: row.key_kind == null ? null : text(row.key_kind),
    history_days: row.history_days == null ? null : numberOr(row.history_days, 0),
    business_features: Boolean(row.business_features),
    notes: row.notes == null ? null : text(row.notes),
  };
}

function identifyMap(raw: unknown): Record<string, IdentifyAllowance> {
  const out: Record<string, IdentifyAllowance> = {};
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const id = text(row.plan_id);
      if (!id) continue;
      out[id] = { monthly_included: numberOr(row.monthly_included, 0), daily_cap: numberOr(row.daily_cap, 0) };
    }
    return out;
  }
  if (!raw || typeof raw !== "object") return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "number") {
      out[id] = { monthly_included: value, daily_cap: 0 };
      continue;
    }
    if (!value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    out[id] = { monthly_included: numberOr(row.monthly_included, 0), daily_cap: numberOr(row.daily_cap, 0) };
  }
  return out;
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
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function keyLabel(tier: PlanTier): string {
  if (!tier.included_keys) return "";
  const kind = tier.key_kind === "family" ? "Family" : tier.key_kind === "general" ? "General" : "keys";
  return `${tier.included_keys} ${kind} keys`;
}
