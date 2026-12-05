/** store-wallet-get returns the balance under wallet.token_balance. Zero is a balance. */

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
