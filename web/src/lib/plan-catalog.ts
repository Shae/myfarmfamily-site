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
  "Plus, Family, and Business include one-time feature, theme, and icon-pack unlocks while the subscription is active. Free and Cloud do not; those are bought once and kept. The unlimited Identify pack is not included with a plan. Identify uses per month are listed when the plan list provides them. Yearly prices are proposals and are not shown.";

const MISSING =
  "Plan prices and limits come from the plan list. They are left blank here until that list answers, so this page does not show a guessed number.";

/** Public catalog. plan_tiers itself is authenticated-only; plan_catalog() is the anon read. */
export async function loadPlanCatalog(): Promise<PlanCatalog | null> {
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
      cache: "force-cache",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as PlanCatalog;
    if (!data || !Array.isArray(data.tiers) || data.tiers.length === 0) return null;
    return data;
  } catch {
    return null;
  }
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
      row("Cloud storage", (tier) => formatBytes(tier.storage_bytes)),
      row("History", (tier) => historyLabel(tier.history_days)),
      row("Backup and sync", (tier) => (tier.cloud_sync ? "Yes" : "")),
      row("One-time unlocks", (tier) => (tier.unlock_all ? "Included while subscribed" : "Bought once, separately")),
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

function keyLabel(tier: PlanTier): string {
  if (!tier.included_keys) return "";
  const kind = tier.key_kind === "family" ? "Family" : tier.key_kind === "general" ? "General" : "keys";
  return `${tier.included_keys} ${kind} keys`;
}
