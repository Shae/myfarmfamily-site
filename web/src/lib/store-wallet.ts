/** store-wallet-get returns the balance under wallet.token_balance. Zero is a balance. */

export type StoreEntry = { id: string; label: string; amount: string };

/** Ledger rows only when store-wallet-get already returned them. No store_ledger select. */
export function readStoreEntries(payload: unknown): StoreEntry[] {
  if (!payload || typeof payload !== "object") return [];
  const row = payload as { ledger?: unknown; entries?: unknown };
  const list = Array.isArray(row.ledger) ? row.ledger : Array.isArray(row.entries) ? row.entries : [];
  return list.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as { id?: unknown; label?: unknown; note?: unknown; amount?: unknown; delta?: unknown };
    const label = String(entry.label ?? entry.note ?? "").trim();
    const amount = entry.amount ?? entry.delta;
    if (!label && amount == null) return [];
    return [{ id: String(entry.id ?? index), label: label || "Tokens", amount: amount == null ? "" : String(amount) }];
  });
}

export async function loadStoreWallet(): Promise<{ balance: number | null; productIds: string[]; entries: StoreEntry[] }> {
  try {
    const { getSupabase } = await import("./supabase");
    const { readPreview } = await import("./preview");
    if (readPreview()) return { balance: 12, productIds: [], entries: [] };
    const invoked = await getSupabase().functions.invoke("store-wallet-get", { body: {} });
    if (invoked.error) return { balance: null, productIds: [], entries: [] };
    const wallet = readStoreWallet(invoked.data);
    return { ...wallet, entries: readStoreEntries(invoked.data) };
  } catch {
    return { balance: null, productIds: [], entries: [] };
  }
}

export function readStoreWallet(payload: unknown): { balance: number | null; productIds: string[] } {
  if (!payload || typeof payload !== "object") return { balance: null, productIds: [] };
  const row = payload as { wallet?: { token_balance?: unknown }; token_balance?: unknown; product_ids?: unknown };
  const nested = row.wallet && typeof row.wallet === "object" ? row.wallet.token_balance : undefined;
  const raw = nested !== undefined ? nested : row.token_balance;
  return { balance: finite(raw), productIds: strings(row.product_ids) };
}

function finite(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(value) ? value : null;
}

function strings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((id) => String(id ?? "")).filter((id) => id.length > 0);
}
