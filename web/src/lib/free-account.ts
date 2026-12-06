import { formatBytes } from "./format";
import { priceLabel, type PlanRow } from "./plan-catalog";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./site";

export type StoragePart = { key: string; label: string; bytes: number };
export type StorageView = { used: string; cap: string; pets: number | null; parts: StoragePart[] };
export type WalletView = { tokens: number; unlocks: string[] };

export function cloudSyncPrice(rows: PlanRow[] | null): string {
  const cloud = rows?.find((row) => row.plan_id === "cloud");
  if (cloud?.monthly_cents == null) return "";
  return priceLabel(cloud.monthly_cents);
}

export function storageView(raw: unknown): StorageView | null {
  if (!raw || typeof raw !== "object") return null;
  const usage = (raw as { usage?: Record<string, unknown> }).usage;
  if (!usage) return null;
  const used = numberOf(usage.bytes_used);
  const cap = numberOf(usage.capacity_bytes);
  const counts = (raw as { counts?: { pets?: unknown } }).counts;
  return {
    used: formatBytes(used),
    cap: formatBytes(cap),
    pets: counts ? numberOf(counts.pets) : null,
    parts: storageParts(usage.byCategory),
  };
}

/** StorageDetailFragment.bindLegend: usage.byCategory, largest first. */
export function storageParts(raw: unknown): StoragePart[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const parts: StoragePart[] = [];
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const bytes = numberOf(value);
    if (!key || bytes == null || bytes <= 0) continue;
    parts.push({ key, label: storageCategoryLabel(key), bytes });
  }
  parts.sort((a, b) => b.bytes - a.bytes);
  return parts;
}

function storageCategoryLabel(key: string): string {
  const known: Record<string, string> = {
    photos: "Photos",
    documents: "Documents",
    docs: "Documents",
    backups: "Backups",
    other: "Other",
  };
  return known[key] ?? key.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function walletView(raw: unknown): WalletView | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as { wallet?: { token_balance?: unknown }; product_ids?: unknown };
  const tokens = body.wallet ? numberOf(body.wallet.token_balance) : null;
  if (tokens == null) return null;
  const unlocks = Array.isArray(body.product_ids) ? body.product_ids.map((id) => String(id)).filter(Boolean) : [];
  return { tokens, unlocks };
}

export async function loadUserFunction(name: string, token: string, query = ""): Promise<unknown | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !token) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/${name}${query}`, {
      method: "GET",
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function numberOf(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
