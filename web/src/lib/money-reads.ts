/**
 * Money selects. Columns are the live ones listed in money-parity.ts
 * (probed with the anon key: a missing column is PostgREST 42703).
 * App: CloudMoney.kt list/catalog/costLines/saleLines/refunds/saleTraces/categories/recurring.
 */
import { readPreview } from "./preview";
import { loadPets, loadPlaceNames, loadSessionUserId } from "./queries";
import { readDb } from "./supabase";
import {
  CATEGORY_COLUMNS,
  COST_LINE_COLUMNS,
  CUSTOMER_COLUMNS,
  GROUP_COLUMNS,
  HARVEST_ITEM_COLUMNS,
  isUuid,
  PET_EXPENSE_COLUMNS,
  PRODUCT_COLUMNS,
  RECURRING_COLUMNS,
  REFUND_COLUMNS,
  SALE_COLUMNS,
  SALE_LINE_COLUMNS,
  TRACE_COLUMNS,
} from "./money-parity";

export type Bag = { rows: Record<string, unknown>[]; error: string };

function bag(rows: Record<string, unknown>[], error = ""): Bag {
  return { rows, error };
}

type Filter = {
  eq?: (column: string, value: string) => Filter;
  is?: (column: string, value: null) => Filter;
  in?: (column: string, values: string[]) => Filter;
  order?: (column: string, options: { ascending: boolean }) => Filter;
  limit: (count: number) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

async function load(table: string, columns: string, apply: (query: Filter) => PromiseLike<{ data: unknown; error: { message?: string } | null }>): Promise<Bag> {
  if (readPreview()) return bag([]);
  const query = readDb().from(table).select(columns) as unknown as Filter;
  const { data, error } = await apply(query);
  if (error) return bag([], error.message || "Couldn't load this list.");
  return bag(Array.isArray(data) ? (data as Record<string, unknown>[]) : []);
}

export async function loadFullCosts(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([], "Sign in to see costs.");
  return load("pet_expenses", PET_EXPENSE_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).order!("spent_on", { ascending: false }).limit(400),
  );
}

export async function loadCostLines(ownerId: string, expenseIds: string[]): Promise<Bag> {
  if (!ownerId || expenseIds.length === 0) return bag([]);
  return load("cost_lines", COST_LINE_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).in!("expense_id", expenseIds).order!("sort_order", { ascending: true }).limit(2000),
  );
}

export async function loadFullSales(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([], "Sign in to see sales.");
  return load("sales", SALE_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).order!("sold_on", { ascending: false }).limit(400),
  );
}

export async function loadSaleLines(ownerId: string, saleIds: string[]): Promise<Bag> {
  if (!ownerId || saleIds.length === 0) return bag([]);
  return load("sale_lines", SALE_LINE_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).in!("sale_id", saleIds).order!("sort_order", { ascending: true }).limit(2000),
  );
}

export async function loadRefundRows(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([]);
  return load("sale_refunds", REFUND_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).order!("refunded_on", { ascending: false }).limit(500),
  );
}

export async function loadTraceRows(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([]);
  return load("sale_line_trace", TRACE_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).limit(500),
  );
}

export async function loadCategoryRows(): Promise<Bag> {
  return load("money_categories", CATEGORY_COLUMNS.join(","), (query) =>
    query.order!("sort_order", { ascending: true }).order!("name", { ascending: true }).limit(500),
  );
}

export async function loadCustomerRows(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([], "Sign in to see customers.");
  return load("money_customers", CUSTOMER_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).order!("name", { ascending: true }).limit(500),
  );
}

export async function loadProductRows(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([], "Sign in to see products.");
  return load("money_products", PRODUCT_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).order!("sort_order", { ascending: true }).limit(500),
  );
}

export async function loadRecurringRows(ownerId: string): Promise<Bag> {
  if (!ownerId) return bag([], "Sign in to see recurring costs.");
  return load("recurring_costs", RECURRING_COLUMNS.join(","), (query) =>
    query.eq!("owner_id", ownerId).is!("deleted_at", null).order!("title", { ascending: true }).limit(200),
  );
}

export async function loadGroupRows(): Promise<Bag> {
  return load("animal_groups", GROUP_COLUMNS.join(","), (query) => query.limit(300));
}

export async function loadPlantingRows(): Promise<Bag> {
  return load("plantings", "id,label,area_id", (query) => query.is!("archived_at", null).is!("removed_at", null).limit(500));
}

export async function loadPlantTypeRows(): Promise<Bag> {
  return load("plant_types", "id,name", (query) => query.is!("archived_at", null).is!("removed_at", null).order!("name", { ascending: true }).limit(500));
}

export async function loadSeedLotRows(): Promise<Bag> {
  return load("seed_lots", "id,lot_code,brand,plant_type_id", (query) => query.is!("archived_at", null).is!("removed_at", null).limit(500));
}

export async function loadHarvestItemRows(userId: string): Promise<Bag> {
  if (!userId) return bag([]);
  return load("harvest_items", HARVEST_ITEM_COLUMNS.join(","), (query) =>
    query.eq!("user_id", userId).order!("name", { ascending: true }).limit(500),
  );
}

export async function loadMoneyLookups(): Promise<{
  userId: string;
  categories: Record<string, unknown>[];
  customers: Record<string, unknown>[];
  products: Record<string, unknown>[];
  costs: Record<string, unknown>[];
  sales: Record<string, unknown>[];
  places: { id: string; name: string }[];
  areas: { id: string; name: string; locationId: string }[];
  pets: { id: string; name: string; locationId: string }[];
  groups: { id: string; name: string }[];
  harvest: { id: string; name: string }[];
  plantings: { id: string; name: string; areaId: string }[];
  plantTypes: { id: string; name: string }[];
  seedLots: { id: string; name: string }[];
  error: string;
}> {
  const userId = (await loadSessionUserId()) ?? "";
  const [categories, customers, products, costs, sales, places, pets, groups, harvest, plantings, types, seeds] = await Promise.all([
    loadCategoryRows(),
    loadCustomerRows(userId),
    loadProductRows(userId),
    loadFullCosts(userId),
    loadFullSales(userId),
    loadPlaceNames().catch(() => ({ places: [], areas: [] })),
    loadPets().catch(() => []),
    loadGroupRows(),
    loadHarvestItemRows(userId),
    loadPlantingRows(),
    loadPlantTypeRows(),
    loadSeedLotRows(),
  ]);
  const error = [categories, customers, products, costs, sales].map((item) => item.error).find(Boolean) ?? "";
  return {
    userId,
    categories: categories.rows,
    customers: customers.rows,
    products: products.rows,
    costs: costs.rows,
    sales: sales.rows,
    places: places.places.map((row) => ({ id: row.id, name: row.name })),
    areas: places.areas.map((row) => ({ id: row.id, name: row.name, locationId: row.locationId ?? "" })),
    pets: pets.filter((pet) => !pet.archived && !pet.deceased && !pet.server_purged_at).map((pet) => ({ id: pet.id, name: pet.name, locationId: pet.location_id ?? "" })),
    groups: groups.rows
      .map((row) => ({ id: String(row.group_key ?? ""), name: String(row.label ?? "") }))
      .filter((row) => isUuid(row.id)),
    harvest: harvest.rows.map((row) => ({ id: String(row.id), name: String(row.name ?? "") })),
    plantings: plantings.rows.map((row) => ({ id: String(row.id), name: String(row.label ?? ""), areaId: String(row.area_id ?? "") })),
    plantTypes: types.rows.map((row) => ({ id: String(row.id), name: String(row.name ?? "") })),
    seedLots: seeds.rows.map((row) => ({
      id: String(row.id),
      name: [row.brand, row.lot_code].map((part) => String(part ?? "").trim()).filter(Boolean).join(" ") || "Seed lot",
    })),
    error,
  };
}

export const MONEY_READ_COLUMNS = {
  pet_expenses: PET_EXPENSE_COLUMNS,
  cost_lines: COST_LINE_COLUMNS,
  sales: SALE_COLUMNS,
  sale_lines: SALE_LINE_COLUMNS,
  sale_refunds: REFUND_COLUMNS,
  sale_line_trace: TRACE_COLUMNS,
  money_categories: CATEGORY_COLUMNS,
  money_customers: CUSTOMER_COLUMNS,
  money_products: PRODUCT_COLUMNS,
  recurring_costs: RECURRING_COLUMNS,
  animal_groups: GROUP_COLUMNS,
  harvest_items: HARVEST_ITEM_COLUMNS,
  plantings: ["id", "label", "area_id", "archived_at", "removed_at"],
  plant_types: ["id", "name", "archived_at", "removed_at"],
  seed_lots: ["id", "lot_code", "brand", "plant_type_id", "archived_at", "removed_at"],
} as const;
