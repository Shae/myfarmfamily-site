import { readPreview } from "./preview";
import { loadHousehold } from "./queries";
import { getSupabase, readDb } from "./supabase";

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
  return read(
    "locations",
    "id,name,kind,legal_name,display_name,formatted_address,city,region,postal,country,international_phone,website,email,timezone,gate_notes,emergency_contact_name,emergency_contact_phone,archived_at",
    (query) => query.is("archived_at", null).order("name").limit(200),
  );
}

export async function loadPlantTypes(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "tomato", name: "Tomato", category: "vegetable" }]);
  return read(
    "plant_types",
    "id,name,category,icon,photo_path,variety_slug,species_key,card_name,profile_fields,archived_at",
    (query) => query.is("archived_at", null).order("name").limit(500),
  );
}

export async function loadPlantings(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "p1", label: "Window tomatoes", stage: "Growing", status: "active", count_now: 2, unit: "plants", plant_type_id: "tomato", area_id: STALL },
    ]);
  }
  return read(
    "plantings",
    "id,label,stage,status,method,count_start,count_now,unit,plant_type_id,area_id,started_on,expected_harvest_start,expected_harvest_end,growing_method,notes,target_harvest_on,ended_on,photo_path,archived_at",
    (query) => query.is("archived_at", null).limit(500),
  );
}

export async function loadHarvest(): Promise<Bag> {
  if (readPreview()) {
    return bag([{ id: "h1", quantity: 6, original_unit: "count", harvest_items: { name: "Eggs", unit: "count", product_type: "eggs" } }]);
  }
  return read(
    "harvest_entries",
    "id,quantity,original_qty,original_unit,pet_id,pet_name,location_id,area_id,planting_id,source_type,note,happened_at,created_at,harvest_items(name,unit,product_type)",
    (query) => query.order("created_at", { ascending: false }).limit(200),
  );
}

export async function loadSupplies(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "s1", name: "Layer feed", amount: 2, low_value: 5, location_id: HOME }]);
  return read(
    "supply_items",
    "id,name,category,brand,unit,amount,bag_size,last_fill_amount,low_mode,low_value,barcode,product_url,location_id,archived_at",
    (query) => query.is("archived_at", null).order("name").limit(500),
  );
}

/** Shopping rows are RPC-only. supply_shop_list is one Place at a time. */
export async function loadShopping(locationIds: string[]): Promise<Bag> {
  if (readPreview()) return bag([{ id: "shop1", name: "Layer feed", qty: "1", checked: false, location_id: HOME }]);
  const rows: Record<string, unknown>[] = [];
  let error = "";
  for (const id of locationIds) {
    const { data, error: rpcError } = await getSupabase().rpc("supply_shop_list", { p_location: id });
    if (rpcError) {
      error = rpcError.message || "Couldn't load the shopping list.";
      continue;
    }
    const list = Array.isArray(data) ? data : [];
    for (const row of list) rows.push(row as Record<string, unknown>);
  }
  return bag(rows, rows.length ? "" : error);
}

export async function loadExpenses(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "e1", amount_cents: 2400, spent_on: "2026-12-01", note: "Feed" }]);
  return read(
    "pet_expenses",
    "id,amount_cents,currency,category,vendor,note,spent_on,pet_name,subtotal_cents,tax_cents,farm_cents,personal_cents,scope,deleted_at",
    (query) => query.is("deleted_at", null).order("spent_on", { ascending: false }).limit(200),
  );
}

export async function loadSales(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "sale1", amount_cents: 1800, sold_on: "2026-12-02", note: "Eggs" }]);
  return read(
    "sales",
    "id,item_name,kind,quantity,unit,buyer_name,amount_cents,currency,sold_on,note,paid_status,paid_cents,invoice_no,deleted_at",
    (query) => query.is("deleted_at", null).order("sold_on", { ascending: false }).limit(200),
  );
}

export async function loadKeys(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "k1", seat_kind: "sitter", status: "active", preset: "sitter" },
      { id: "k2", seat_kind: "family", status: "active", preset: "family" },
    ]);
  }
  return read("seat_contracts", "id,seat_kind,status,preset,holder_user_id,start_at,end_at,location_id", (query) =>
    query.eq("status", "active").limit(200),
  );
}

export async function loadContacts(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "c1", name: "Dr. Kim", phone: "", email: "", company: "Valley Vet", relation: "vet", notes: "" }]);
  return read(
    "contacts",
    "id,name,first_name,last_name,middle_name,name_prefix,name_suffix,nickname,job_title,department,phones,emails,addresses,websites,birthday,type,relation,phone,email,address,company,doc_name,notes,account_number,linked_user_id,photo_path,card_photo_path,connect_status",
    (query) => query.order("name").limit(500),
  );
}

export async function loadMessages(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "m1", title: "Shae", body: "The Pet Sitter key is ready.", kind: "direct", created_at: new Date().toISOString() }]);
  return read("messages", "id,title,body,kind,sender_id,recipient_id,read_at,created_at", (query) =>
    query.is("deleted_at", null).order("created_at", { ascending: false }).limit(200),
  );
}

export async function loadGalleryPhotos(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "g1", storage_path: "", created_at: new Date().toISOString(), pet_id: "11111111-1111-4111-8111-111111111111" }]);
  return read("pet_gallery", "id,pet_id,location_id,storage_path,created_at,is_shared,author_id,hidden_at", (query) =>
    query.is("hidden_at", null).order("created_at", { ascending: false }).limit(200),
  );
}

export async function loadTransfers(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "t1", status: "pending", created_at: new Date().toISOString() }]);
  return read(
    "pet_transfer_batches",
    "id,status,method,recipient_email,message,created_at,resolved_at,sender_id,recipient_id",
    (query) => query.order("created_at", { ascending: false }).limit(100),
  );
}

const DUE_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * DashboardAdapter.breedStatus for a confirmed row. Date is due_start
 * (strings_dashboard dashboard_breed_due: "Due %1$s · %2$dd").
 */
export function breedingDueLine(dueStart: string, today: Date): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dueStart.trim());
  if (!match) return "Due date not set";
  const due = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((due.getTime() - start.getTime()) / 86_400_000);
  const label = `${DUE_MONTHS[due.getMonth()]} ${due.getDate()}`;
  if (days < 0) return `Overdue ${-days}d`;
  if (days === 0) return `Due ${label} · now`;
  return `Due ${label} · ${days}d`;
}

export async function loadBreedings(): Promise<Bag> {
  if (readPreview()) {
    return bag([{
      id: "b1",
      female_pet_id: "33333333-3333-4333-8333-333333333333",
      female_name: "Daisy",
      status: "confirmed",
      due_start: "2026-02-12",
      due_end: "2026-02-19",
      deleted_at: null,
    }]);
  }
  return read(
    "pet_breedings",
    "id,female_pet_id,female_name,status,due_start,due_end,deleted_at",
    (query) => query.is("deleted_at", null).limit(200),
  );
}

export async function loadPetNotes(petId: string): Promise<Bag> {
  if (readPreview()) return bag([{ id: "n1", name: "Note", body: "She likes the shady end of the pasture.", created_at: new Date().toISOString() }]);
  const { data, error } = await getSupabase()
    .from("note_links")
    .select("notes(id,name,body,created_at)")
    .eq("entity_type", "animal")
    .eq("entity_id", petId)
    .limit(100);
  if (error) return bag([], "Couldn't load notes.");
  const rows = (Array.isArray(data) ? data : [])
    .map((row) => {
      const note = (row as { notes?: Record<string, unknown> | Record<string, unknown>[] | null }).notes;
      return Array.isArray(note) ? note[0] : note;
    })
    .filter((note): note is Record<string, unknown> => Boolean(note));
  return bag(rows);
}

export async function loadDocuments(petId: string): Promise<Bag> {
  if (readPreview()) return bag([{ id: "d1", name: "Registration", doc_type: "other", status: "ready" }]);
  return read("pet_documents", "id,pet_id,name,doc_type,status,doc_date,expires_on,mime_type", (query) =>
    query.eq("pet_id", petId).limit(100),
  );
}

export async function loadHarvestItems(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "eggs", name: "Eggs", unit: "count", product_type: "eggs" }]);
  return read("harvest_items", "id,name,unit,product_type", (query) => query.order("name").limit(200));
}

export async function loadLocationShares(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "share1", location_id: HOME, role: "sitter" }]);
  return read("location_shares", "id,location_id,shared_with_user_id,role,revoked_at", (query) =>
    query.is("revoked_at", null).limit(200),
  );
}

/** Family members and key holders you can message by name. Kid profiles have no sign-in. */
export async function loadMessagePeople(): Promise<{ id: string; name: string }[]> {
  const seen = new Map<string, string>();
  const household = await loadHousehold().catch(() => null);
  for (const raw of household?.members ?? []) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (row.kid_key) continue;
    const holder = row.holder && typeof row.holder === "object" ? (row.holder as Record<string, unknown>) : row;
    const id = textOf(holder, ["user_id", "userId", "id"]);
    const name = textOf(holder, ["display_name", "displayName", "name"], "Family");
    if (id) seen.set(id, name);
  }
  const { loadKeyBoard } = await import("./keys");
  const board = await loadKeyBoard().catch(() => null);
  for (const seat of board?.seats ?? []) {
    if (!seat.holderUserId || seen.has(seat.holderUserId)) continue;
    seen.set(seat.holderUserId, seat.holder || "Key holder");
  }
  return [...seen].map(([id, name]) => ({ id, name }));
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
