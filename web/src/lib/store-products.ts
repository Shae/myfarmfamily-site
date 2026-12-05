import { readPreview } from "./preview";
import { getSupabase } from "./supabase";

/**
 * Plan shelf the app paints.
 * Names: strings_store.xml store_plan_*_title (StoreCatalog plan rows).
 * Prices: StorePrices.monthly reads store_products.amount_cents
 * (CloudCatalog.products selects store_products). Play Billing wins on the
 * phone when it is enabled; this page has no Play price, so a missing
 * amount_cents stays blank. PlanCatalog dollar constants are not used.
 */
export const PLAN_PRODUCTS = [
  { id: "plan_free", name: "Free" },
  { id: "plan_cloud", name: "Cloud" },
  { id: "plan_plus", name: "Plus" },
  { id: "plan_family", name: "Family" },
  { id: "plan_business", name: "Business" },
] as const;

export type StoreProduct = { productId: string; cents: number | null };

const PREVIEW: StoreProduct[] = [
  { productId: "plan_free", cents: 0 },
  { productId: "plan_cloud", cents: 199 },
  { productId: "plan_plus", cents: 699 },
  { productId: "plan_family", cents: 1699 },
  { productId: "plan_business", cents: 4999 },
];

/** StorePrices.money plus "/mo". Empty when the server has not sent a price. */
export function monthlyPrice(cents: number | null | undefined): string {
  if (cents == null || cents < 0 || !Number.isFinite(cents)) return "";
  const dollars = cents / 100;
  const text = cents % 100 === 0 ? `$${dollars}` : `$${dollars.toFixed(2)}`;
  return `${text}/mo`;
}

/** StoreHomeCopy.planTitle via strings_store.xml store_home_on_*. */
export function storeBannerTitle(planId: string | null | undefined): string {
  switch ((planId ?? "").toLowerCase()) {
    case "business":
      return "You're on Business";
    case "family":
      return "You're on Family";
    case "plus":
    case "pro":
      return "You're on Plus";
    case "cloud":
      return "You're on Cloud Backed Account";
    case "free":
      return "You're on Free";
    default:
      return "";
  }
}

export async function loadStoreProducts(): Promise<StoreProduct[]> {
  if (readPreview()) return PREVIEW;
  const { data, error } = await getSupabase().from("store_products").select("product_id,amount_cents");
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const item = row as { product_id?: unknown; amount_cents?: unknown };
    const productId = typeof item.product_id === "string" ? item.product_id : "";
    if (!productId) return [];
    const cents = typeof item.amount_cents === "number" ? item.amount_cents : Number(item.amount_cents);
    return [{ productId, cents: Number.isFinite(cents) ? cents : null }];
  });
}
