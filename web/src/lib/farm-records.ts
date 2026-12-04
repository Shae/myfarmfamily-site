import { readPreview } from "./preview";
import { readDb } from "./supabase";

export type Bag = { rows: Record<string, unknown>[]; error: string };

const HOME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BARN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const STALL = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function bag(rows: Record<string, unknown>[], error = ""): Bag {
  return { rows, error };
}

async function read(table: string, columns: string, filter?: (query: ReturnType<ReturnType<typeof readDb>["from"]>["select"] extends never ? never : any) => any): Promise<Bag> {
  const query = readDb().from(table).select(columns);
  const filtered = filter ? filter(query) : query.limit(500);
  const { data, error } = await filtered;
  if (error) return bag([], error.message || "Couldn't load this list.");
  return bag(Array.isArray(data) ? (data as Record<string, unknown>[]) : []);
}

async function first(attempts: Array<{ table: string; columns: string }>): Promise<Bag> {
  let message = "Couldn't load this list.";
  for (const attempt of attempts) {
    const result = await read(attempt.table, attempt.columns);
    if (!result.error) return result;
    message = result.error;
    if (!/schema cache|does not exist|column|relationship/i.test(message)) return result;
  }
  return bag([], message);
}

export async function loadAreas(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: BARN, name: "Barn", location_id: HOME, parent_id: null, type_id: "barn", icon: "barn" },
      { id: STALL, name: "Stall", location_id: HOME, parent_id: BARN, type_id: "stall", icon: "home" },
    ]);
  }
  return read("areas", "id,name,location_id,parent_id,type_id,icon,archived_at", (query) =>
    query.is("archived_at", null).limit(500),
  );
}

export async function loadLocations(): Promise<Bag> {
  if (readPreview()) return bag([{ id: HOME, name: "Home" }]);
  return read("locations", "id,name,archived_at", (query) => query.is("archived_at", null).order("name").limit(200));
}

export async function loadPlantTypes(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "tomato", name: "Tomato", category: "vegetable" }]);
  return read("plant_types", "id,name,category,icon,archived_at", (query) => query.is("archived_at", null).order("name").limit(500));
}

export async function loadPlantings(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "p1", label: "Window tomatoes", stage: "Growing", status: "active", count_now: 2, unit: "plants", plant_type_id: "tomato", area_id: STALL },
    ]);
  }
  return read(
    "plantings",
    "id,label,stage,status,count_now,unit,plant_type_id,area_id,started_on,expected_harvest_start,archived_at",
    (query) => query.is("archived_at", null).limit(500),
  );
}

export async function loadHarvest(): Promise<Bag> {
  if (readPreview()) {
    return bag([{ id: "h1", quantity: 6, original_unit: "count", harvest_items: { name: "Eggs", unit: "count", product_type: "eggs" } }]);
  }
  return read(
    "harvest_entries",
    "id,quantity,original_qty,original_unit,pet_id,location_id,area_id,created_at,harvest_items(name,unit,product_type)",
    (query) => query.order("created_at", { ascending: false }).limit(200),
  );
}

export async function loadSupplies(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "s1", name: "Layer feed", amount: 2, low_value: 5, unit: "bags" }]);
  return read("supply_items", "id,name,amount,low_value,unit,location_id,archived_at", (query) =>
    query.is("archived_at", null).order("name").limit(500),
  );
}

export async function loadShopping(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "shop1", name: "Layer feed", checked: false }]);
  return read("supply_shopping", "id,name,checked,bought_at,unit", (query) => query.is("bought_at", null).limit(200));
}

export async function loadExpenses(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "e1", amount_cents: 2400, spent_on: "2026-12-01", note: "Feed" }]);
  return read("pet_expenses", "id,amount_cents,spent_on,note,deleted_at", (query) =>
    query.is("deleted_at", null).order("spent_on", { ascending: false }).limit(200),
  );
}

export async function loadSales(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "sale1", amount_cents: 1800, sold_on: "2026-12-02", note: "Eggs" }]);
  return read("sales", "id,amount_cents,sold_on,note,deleted_at", (query) =>
    query.is("deleted_at", null).order("sold_on", { ascending: false }).limit(200),
  );
}

export async function loadKeys(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "k1", kind: "sitter", label: "Weekend sitter", consumed_at: null, disabled_at: null },
      { id: "k2", kind: "family", label: "Open family key", consumed_at: null, disabled_at: null },
    ]);
  }
  return read("account_seats", "id,kind,label,consumed_at,disabled_at,transferred_at,expires_at");
}

export async function loadContacts(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "c1", name: "Dr. Kim", role: "vet", phone: "" }]);
  return first([
    { table: "contacts", columns: "id,name,role,phone,email,notes" },
    { table: "people", columns: "id,name,role,phone,email" },
  ]);
}

export async function loadMessages(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "m1", body: "The sitter key is ready.", created_at: new Date().toISOString() }]);
  return first([
    { table: "messages", columns: "id,body,created_at,sender_id" },
    { table: "inbox_messages", columns: "id,body,created_at" },
  ]);
}

export async function loadGalleries(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "g1", title: "Spring chicks" }]);
  return first([
    { table: "galleries", columns: "id,title,created_at" },
    { table: "shared_galleries", columns: "id,title,created_at" },
  ]);
}

export async function loadTransfers(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "t1", status: "pending", created_at: new Date().toISOString() }]);
  return first([
    { table: "pet_transfers", columns: "id,status,pet_id,created_at" },
    { table: "transfers", columns: "id,status,pet_id,created_at" },
  ]);
}

export async function loadBreedings(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "b1", status: "confirmed", due_on: "2026-12-20", pet_id: "33333333-3333-4333-8333-333333333333" }]);
  return first([
    { table: "breedings", columns: "id,pet_id,status,due_on,bred_on,confirmed" },
    { table: "pet_breedings", columns: "id,pet_id,status,due_on,bred_on" },
  ]);
}

export async function loadLocationShares(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "share1", location_id: HOME, role: "sitter" }]);
  return read("location_shares", "id,location_id,shared_with_user_id,role,revoked_at", (query) =>
    query.is("revoked_at", null).limit(200),
  );
}

export function textOf(row: Record<string, unknown>, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = row[key];
    if (value != null && String(value).trim()) return String(value);
  }
  return fallback;
}

export function money(cents: unknown): string {
  const value = typeof cents === "number" ? cents : Number(cents ?? 0);
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((Number.isFinite(value) ? value : 0) / 100);
}
