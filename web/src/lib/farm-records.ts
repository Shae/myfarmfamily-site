import { openSharedGallery, parseMyViewerCount, parseSharedInbox, parseSharedPhotos, parseSharedViewers, type SharedInboxItem, type SharedPhoto, type SharedViewer } from "./gallery-share";
import { parsePlacePeople, type PlacePerson } from "./place-records";
import { readPreview } from "./preview";
import { loadHousehold, loadSessionUserId } from "./queries";
import { getSupabase, readDb } from "./supabase";

export type Bag = { rows: Record<string, unknown>[]; error: string };

const HOME = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BARN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const STALL = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SALAD = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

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
      { id: BARN, name: "Barn", location_id: HOME, parent_id: null, type_id: "area_barn", icon: "ic_act_barn", sort: 0 },
      { id: STALL, name: "Stall", location_id: HOME, parent_id: BARN, type_id: "area_stall", icon: "ic_area_stable", sort: 1 },
      {
        id: SALAD,
        name: "Salad bed",
        location_id: HOME,
        parent_id: null,
        type_id: "area_garden_bed",
        icon: "ic_area_greenhouse",
        sort: 2,
        bed_shape: { v: 1, kind: "rect", w: 96, h: 48, points: [[0, 0], [96, 0], [96, 48], [0, 48]] },
      },
    ]);
  }
  return read("areas", "id,user_id,location_id,parent_id,type_id,type_version,name,icon,photo_path,sort,profile_fields,archived_at,created_at,updated_at,bed_shape", (query) =>
    query.is("archived_at", null).limit(500),
  );
}

export async function loadLocations(): Promise<Bag> {
  if (readPreview()) {
    return bag([{
      id: HOME,
      name: "Home",
      display_name: "Home",
      kind: "home",
      legal_name: "Rivers Homestead",
      formatted_address: "12 Orchard Lane",
      address1: "12 Orchard Lane",
      city: "Hudson",
      region: "NY",
      postal: "12534",
      country: "US",
      international_phone: "518-555-0148",
      phones: ["518-555-0148"],
      email: "home@example.com",
      emails: ["home@example.com"],
      website: "https://example.com",
      timezone: "America/New_York",
      gate_notes: "Latch the pasture gate.",
      emergency_contact_name: "Jamie Rivers",
      emergency_contact_phone: "518-555-0199",
      editorial_summary: "The home place.",
      opening_hours: { weekly: "Daylight", holidays: "Closed Thanksgiving" },
      mailing_same_as_physical: true,
    }]);
  }
  return read(
    "locations",
    "id,name,kind,legal_name,display_name,primary_type,formatted_address,address1,address2,city,region,postal,country,mailing_same_as_physical,mailing_address1,mailing_city,mailing_region,mailing_postal,mailing_country,international_phone,phones,emails,website,email,timezone,opening_hours,editorial_summary,photo_path,gate_notes,emergency_contact_name,emergency_contact_phone,archived_at",
    (query) => query.is("archived_at", null).order("name").limit(200),
  );
}

const PREVIEW_CARROT_PROFILE = {
  sun: "full",
  soil: "Loose, deep, stone-free",
  water: "med",
  life_cycle: "biennial",
  family: "Apiaceae",
  notes: "Sweet roots",
  support: "none",
  dtm_from: "seed",
  ph_min: 6,
  ph_max: 6.8,
  care_weed: { n: 1, unit: "week" },
};

const PREVIEW_CARROT = {
  id: "carrot",
  name: "Carrot",
  category: "vegetable",
  icon: "carrot",
  starter_id: "carrot",
  variety_slug: "",
  species_key: "",
  card_name: "",
  profile_fields: PREVIEW_CARROT_PROFILE,
  archived_at: null,
  removed_at: null,
};

const PREVIEW_BASIL = {
  id: "basil",
  name: "Basil",
  category: "herb",
  icon: "herb",
  starter_id: "",
  variety_slug: "",
  profile_fields: {},
  archived_at: null,
  removed_at: null,
};

const PREVIEW_KALE = {
  id: "kale",
  name: "Kale",
  category: "vegetable",
  icon: "kale",
  starter_id: "",
  variety_slug: "",
  profile_fields: {},
  archived_at: null,
  removed_at: null,
};

const PREVIEW_CARROT_STARTER = {
  id: "carrot",
  common_name: "Carrot",
  scientific_name: "Daucus carota subsp. sativus",
  profile_fields: PREVIEW_CARROT_PROFILE,
};

export async function loadPlantTypes(): Promise<Bag> {
  if (readPreview()) return bag([PREVIEW_CARROT, PREVIEW_BASIL, PREVIEW_KALE]);
  return read("plant_types", "id,user_id,name,category,icon,photo_path,starter_id,starter_version,edited_fields,profile_template_id,profile_template_version,profile_fields,archived_at,created_at,updated_at,starter_synced_at,variety_slug,removed_at,bed_tint,species_key,card_name,card_name_skipped", (query) => query.is("archived_at", null).is("removed_at", null).order("name").limit(500));
}

export async function loadPlantCatalog(): Promise<Bag> {
  if (readPreview()) return bag([PREVIEW_CARROT, PREVIEW_BASIL, PREVIEW_KALE]);
  return read("plant_types", "id,user_id,name,category,icon,photo_path,starter_id,starter_version,edited_fields,profile_template_id,profile_template_version,profile_fields,archived_at,created_at,updated_at,starter_synced_at,variety_slug,removed_at,bed_tint,species_key,card_name,card_name_skipped", (query) => query.order("name").limit(500));
}

export async function loadPlantings(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "p1", label: "Window carrots", stage: "Growing", status: "active", count_now: 2, count_start: 2, unit: "plants", method: "transplant", growing_method: "raised_bed", plant_type_id: "carrot", area_id: STALL, started_on: "2026-04-02", notes: "South window", archived_at: null, removed_at: null },
      { id: "p2", label: "Spring sowing", stage: "Planned", status: "active", count_start: 8, unit: "seeds", method: "direct_sow", plant_type_id: "carrot", area_id: STALL, started_on: "2026-05-12", archived_at: null, removed_at: null },
    ]);
  }
  return read("plantings", "id,user_id,plant_type_id,area_id,label,started_on,method,count_start,count_now,unit,stage,seed_lot_id,expected_harvest_start,expected_harvest_end,status,ended_on,notes,photo_path,layout,archived_at,created_at,updated_at,stock_used,removed_at,growing_method,series_id,series_index,target_harvest_on", (query) => query.limit(500));
}

export async function loadPlantPool(): Promise<{ pool: import("./plant-pool").PlantTypePool | null; error: string }> {
  const { parsePlantTypePool } = await import("./plant-pool");
  if (readPreview()) return { pool: parsePlantTypePool({ occupied: 4, capacity: 20, base: 12, bonus: 8, pooled: true }), error: "" };
  const { data, error } = await getSupabase().rpc("plant_type_pool");
  if (error) return { pool: null, error: error.message || "Couldn't load plant type slots." };
  return { pool: parsePlantTypePool(data), error: "" };
}

export async function loadPetSafety(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { botanical_key: "daucus carota", botanical_name: "Daucus carota", match_rank: "species", species: "cat", status: "non_toxic", parts: "", signs: "", source_name: "" },
      { botanical_key: "daucus carota", botanical_name: "Daucus carota", match_rank: "species", species: "dog", status: "non_toxic", parts: "", signs: "", source_name: "" },
      { botanical_key: "daucus carota", botanical_name: "Daucus carota", match_rank: "species", species: "horse", status: "non_toxic", parts: "", signs: "", source_name: "" },
      { botanical_key: "daucus carota", botanical_name: "Daucus carota", match_rank: "species", species: "bird", status: "non_toxic", parts: "", signs: "", source_name: "" },
    ]);
  }
  return read("plant_pet_safety", "id,botanical_key,botanical_name,match_rank,species,status,parts,signs,source_name,source_url,reviewed,updated_at", (query) => query.order("botanical_name").limit(2000));
}

export async function loadSeedLots(): Promise<Bag> {
  if (readPreview()) return bag([]);
  return read("seed_lots", "id,user_id,plant_type_id,source,year_packed,quantity,unit,germination_pct,notes,photo_path,archived_at,created_at,updated_at,brand,lot_code,packet_fullness,form,qty_on_hand,removed_at,low_warn,low_at", (query) => query.is("archived_at", null).is("removed_at", null).limit(500));
}

export async function loadPlantStarter(id: string): Promise<Record<string, unknown> | null> {
  if (!id) return null;
  if (readPreview()) return id === "carrot" ? PREVIEW_CARROT_STARTER : null;
  const { data, error } = await readDb().from("plant_starters").select("id,version,status,category,name,icon,sort,profile_fields,updated_at,title,common_name,scientific_name,field_sources").eq("id", id).limit(1);
  if (error || !Array.isArray(data) || !data[0]) return null;
  return data[0] as unknown as Record<string, unknown>;
}

export async function loadPlantVariety(cropId: string, slug: string): Promise<Record<string, unknown> | null> {
  if (!cropId || !slug || readPreview()) return null;
  const { data, error } = await readDb().from("plant_varieties").select("id,crop_id,slug,name,aliases,sort,status,fields,source,updated_at,field_sources").eq("crop_id", cropId).eq("slug", slug).limit(1);
  if (error || !Array.isArray(data) || !data[0]) return null;
  return data[0] as unknown as Record<string, unknown>;
}

export async function loadHarvest(): Promise<Bag> {
  if (readPreview()) {
    return bag([{ id: "h1", quantity: 6, original_unit: "count", happened_at: new Date().toISOString(), harvest_items: { name: "Eggs", unit: "count", product_type: "eggs" } }]);
  }
  return read(
    "harvest_entries",
    "id,item_id,quantity,original_qty,original_unit,pet_id,pet_name,location_id,area_id,planting_id,source_type,note,happened_at,created_at,harvest_items(id,name,unit,product_type)",
    (query) => query.is("deleted_at", null).order("happened_at", { ascending: false }).limit(500),
  );
}

export async function loadSupplies(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "s1", name: "Layer feed", amount: 2, low_value: 5, location_id: HOME, unit: "lbs", last_fill_amount: 50, cups_per_lb: 4 }]);
  const columns = "id,name,category,brand,unit,amount,bag_size,last_fill_amount,low_mode,low_value,barcode,product_url,location_id,archived_at,photo_path,measures,med,cups_per_lb";
  const listed = await read("supply_items", columns, (query) => query.is("archived_at", null).order("name").limit(500));
  if (!listed.error || !/42703|does not exist|schema cache/i.test(listed.error)) return listed;
  return read(
    "supply_items",
    "id,name,category,brand,unit,amount,bag_size,last_fill_amount,low_mode,low_value,barcode,product_url,location_id,archived_at",
    (query) => query.is("archived_at", null).order("name").limit(500),
  );
}

/** CloudSupplies.shopList: supply_shop_list raises 42501 when the Place is locked or not allowed. */
export function shopListDenied(message: string): boolean {
  const text = message.toLowerCase();
  return text.includes("supplies_locked") || text.includes("not allowed");
}

/** Shopping rows are RPC-only. supply_shop_list is one Place at a time. */
export async function loadShopping(locationIds: string[]): Promise<Bag> {
  if (readPreview()) return bag([{ id: "shop1", name: "Layer feed", qty: "1", checked: false, location_id: HOME }]);
  const rows: Record<string, unknown>[] = [];
  let error = "";
  for (const id of locationIds) {
    if (!id) continue;
    const { data, error: rpcError } = await getSupabase().rpc("supply_shop_list", { p_location: id });
    if (rpcError) {
      const message = rpcError.message || "";
      if (shopListDenied(message)) continue;
      error = message || "Couldn't load the shopping list.";
      continue;
    }
    const list = Array.isArray(data) ? data : [];
    for (const row of list) rows.push(row as Record<string, unknown>);
  }
  return bag(rows, rows.length ? "" : error);
}

export async function loadSupplyHistory(id: string): Promise<Bag> {
  if (readPreview() || !id) return bag([]);
  const { data, error } = await getSupabase().rpc("supply_history", { p_id: id, p_limit: 60 });
  if (error) return bag([], error.message || "Couldn't load history.");
  return bag(Array.isArray(data) ? (data as Record<string, unknown>[]) : []);
}

export async function loadRecentGroupLogs(): Promise<Bag> {
  if (readPreview()) return bag([]);
  return read(
    "pet_logs",
    "id,batch_id,batch_label,kind,happened_at,deleted_at",
    (query) => query.not("batch_id", "is", null).is("deleted_at", null).order("happened_at", { ascending: false }).limit(80),
  );
}

export async function loadExpenses(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "e1", amount_cents: 2400, spent_on: "2026-12-01", note: "Feed", scope: "farm" }]);
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see costs.");
  return read(
    "pet_expenses",
    "id,amount_cents,currency,category,vendor,note,spent_on,pet_name,subtotal_cents,tax_cents,farm_cents,personal_cents,scope,deleted_at",
    (query) => query.eq("owner_id", me).is("deleted_at", null).order("spent_on", { ascending: false }).limit(200),
  );
}

export async function loadSales(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "sale1", amount_cents: 1800, sold_on: "2026-12-02", note: "Eggs" }]);
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see sales.");
  return read(
    "sales",
    "id,item_name,kind,quantity,unit,buyer_name,amount_cents,currency,sold_on,note,paid_status,paid_cents,invoice_no,deleted_at",
    (query) => query.eq("owner_id", me).is("deleted_at", null).order("sold_on", { ascending: false }).limit(200),
  );
}

export async function loadKeys(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "k1", seat_kind: "sitter", status: "active", preset: "sitter", location_id: HOME },
      { id: "k2", seat_kind: "family", status: "active", preset: "family" },
    ]);
  }
  return read("seat_contracts", "id,seat_kind,status,preset,holder_user_id,start_at,end_at,location_id", (query) =>
    query.eq("status", "active").limit(200),
  );
}

export async function loadContacts(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "c1", name: "Dr. Kim", phone: "", email: "", company: "Valley Vet", relation: "vet", notes: "" }]);
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see contacts.");
  return read(
    "contacts",
    "id,user_id,name,type,relation,account_number,phone,email,address,company,doc_name,notes,photo_path,card_photo_path,geo_lat,geo_lng,linked_user_id,created_at,updated_at,first_name,last_name,middle_name,name_prefix,name_suffix,nickname,job_title,department,phones,emails,addresses,websites,birthday",
    (query) => query.eq("user_id", me).order("name").limit(500),
  );
}

/** CloudMessages.sync then listVisible. Staff reads stay on recipient_id. */
export async function loadMessages(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "m1", title: "Shae", body: "The Pet Sitter key is ready.", kind: "direct", sender_id: "shae", recipient_id: "me", read_at: null, created_at: new Date().toISOString() },
      { id: "m2", title: "Transfer receipt", body: "The goats arrived.", kind: "pet_transfer_receipt", sender_id: "shae", recipient_id: "me", created_at: "2026-12-01T12:00:00Z" },
    ]);
  }
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see messages.");
  await getSupabase().rpc("inbox_sync");
  return read(
    "messages",
    "id,title,body,kind,sender_id,recipient_id,read_at,archived_at,handled_at,deleted_at,created_at,feedback_id,payload,transfer_batch_id",
    (query) => query.eq("recipient_id", me).is("deleted_at", null).order("created_at", { ascending: false }).limit(200),
  );
}

/** CloudFeedback.listMine: feedback where user_id is the signed-in account. */
export async function loadMyFeedback(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "f1", kind: "suggestion", title: "Weather on the dashboard", body: "Show the frost line.", status: "open", created_at: new Date().toISOString() }]);
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see feedback.");
  return read("feedback", "id,kind,title,body,status,created_at", (query) =>
    query.eq("user_id", me).order("created_at", { ascending: false }).limit(100),
  );
}

/** CloudFeedback.listReplies: replies for one of my feedback rows. */
export async function loadFeedbackReplies(feedbackId: string): Promise<Bag> {
  if (!feedbackId) return bag([]);
  if (readPreview()) return bag([{ id: "r1", feedback_id: feedbackId, body: "Thanks, we saw this.", created_at: new Date().toISOString() }]);
  return read("feedback_replies", "id,feedback_id,user_id,body,created_at", (query) =>
    query.eq("feedback_id", feedbackId).order("created_at", { ascending: true }).limit(100),
  );
}

/** CloudMyGallery.enabled then list. The pet page still reads pet_gallery on its own. */
export async function loadMyGallery(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "g1", storage_path: "", created_at: new Date().toISOString(), pet_id: "11111111-1111-4111-8111-111111111111", location_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", is_shared: false },
      { id: "g2", storage_path: "", created_at: "2026-11-02T12:00:00Z", pet_id: null, location_id: null, is_shared: true },
    ]);
  }
  const enabled = await getSupabase().rpc("my_gallery_enabled");
  if (enabled.error) return bag([], enabled.error.message || "Couldn't open My Gallery.");
  if (galleryOff(enabled.data)) return bag([], "My Gallery is off.");
  const listed = await getSupabase().rpc("my_gallery_list", { p_before: null, p_before_id: null, p_limit: 60 });
  if (listed.error) return bag([], listed.error.message || "Couldn't load photos.");
  const rows = Array.isArray(listed.data) ? (listed.data as Record<string, unknown>[]) : rowsOf(listed.data);
  return bag(rows);
}

function galleryOff(data: unknown): boolean {
  if (data === false) return true;
  if (data && typeof data === "object" && "enabled" in data) return (data as { enabled?: unknown }).enabled === false;
  return false;
}

function rowsOf(data: unknown): Record<string, unknown>[] {
  if (data && typeof data === "object" && Array.isArray((data as { photos?: unknown }).photos)) {
    return (data as { photos: Record<string, unknown>[] }).photos;
  }
  return [];
}

/** gallery_photos_for_pets(p_pet_ids). Used when the gallery filter picks animals. */
export async function loadGalleryPhotosForPets(petIds: string[]): Promise<Bag> {
  if (petIds.length === 0) return bag([]);
  if (readPreview()) return bag([{ id: "g1", storage_path: "", created_at: new Date().toISOString(), pet_id: petIds[0], location_id: null, is_shared: false }]);
  const listed = await getSupabase().rpc("gallery_photos_for_pets", { p_pet_ids: petIds });
  if (listed.error) return bag([], listed.error.message || "Couldn't load photos.");
  const rows = Array.isArray(listed.data) ? (listed.data as Record<string, unknown>[]) : rowsOf(listed.data);
  return bag(rows);
}

/** shared_gallery_inbox. SharedGalleriesFragment, Shared with me. */
export async function loadSharedInbox(): Promise<{ rows: SharedInboxItem[]; error: string }> {
  if (readPreview()) return { rows: [{ ownerId: "11111111-1111-4111-8111-111111111111", displayName: "Jamie Rivers", farmName: "River Farm", photoCount: 3, newCount: 1 }], error: "" };
  const listed = await getSupabase().rpc("shared_gallery_inbox");
  if (listed.error) return { rows: [], error: listed.error.message || "Couldn't load shared galleries." };
  return { rows: parseSharedInbox(listed.data), error: "" };
}

/** shared_gallery_photos. mark_seen only when the owner is not the signed-in viewer. */
export async function loadSharedPhotos(ownerId: string, viewerId = ""): Promise<{ rows: SharedPhoto[]; error: string }> {
  if (!ownerId) return { rows: [], error: "" };
  if (readPreview()) return { rows: [{ id: "g1", sharePath: "", sharedAt: new Date().toISOString() }], error: "" };
  const listed = await openSharedGallery(ownerId, viewerId, (name, args) => getSupabase().rpc(name, args));
  if (listed.error) return { rows: [], error: listed.error.message || "Couldn't load that gallery." };
  return { rows: parseSharedPhotos(listed.data), error: "" };
}

/**
 * Access hub photo-viewers count.
 * AccessHubFragment.photoViewersCard (~389) formats SharedGalleryRepository.cachedViewerCount (~50).
 * refreshSummary fills that cache from CloudSharedGallery.summary() → rpc shared_gallery_summary,
 * and SharedGalleryParse.summary reads my_viewer_count. Not the shared_gallery_viewers row count.
 */
export async function loadPhotoViewerCount(): Promise<{ count: number; error: string }> {
  if (readPreview()) return { count: 1, error: "" };
  const listed = await getSupabase().rpc("shared_gallery_summary");
  if (listed.error) return { count: 0, error: listed.error.message || "Couldn't load photo viewers." };
  return { count: parseMyViewerCount(listed.data), error: "" };
}

/** shared_gallery_viewers. My shared gallery. */
export async function loadSharedViewers(): Promise<{ rows: SharedViewer[]; error: string }> {
  if (readPreview()) return { rows: [{ userId: "22222222-2222-4222-8222-222222222222", displayName: "Sam", source: "invite" }], error: "" };
  const listed = await getSupabase().rpc("shared_gallery_viewers");
  if (listed.error) return { rows: [], error: listed.error.message || "Couldn't load viewers." };
  return { rows: parseSharedViewers(listed.data), error: "" };
}

export async function loadAutoShare(): Promise<boolean> {
  if (readPreview()) return false;
  const me = await loadSessionUserId();
  if (!me) return false;
  const row = await read("shared_gallery_settings", "owner_id,auto_share_new_photos", (query) => query.eq("owner_id", me).limit(1));
  return row.rows[0]?.auto_share_new_photos === true;
}

export async function loadGalleryPhotos(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "g1", storage_path: "", created_at: new Date().toISOString(), pet_id: "11111111-1111-4111-8111-111111111111" }]);
  return read("pet_gallery", "id,pet_id,location_id,storage_path,created_at,is_shared,author_id,hidden_at", (query) =>
    query.is("hidden_at", null).order("created_at", { ascending: false }).limit(200),
  );
}

/** CloudTransferBatches.list: incoming and outgoing, including closed, through transfer_batch_list. */
export async function loadTransfers(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      { id: "t1", status: "pending", direction: "incoming", method: "message", title: "Goats from Jamie", created_at: new Date().toISOString(), byte_size: 4404019 },
      { id: "t2", status: "accepted", direction: "outgoing", method: "email", title: "Hen to a neighbor", created_at: "2026-11-20T12:00:00Z", byte_size: 271300 },
    ]);
  }
  const db = getSupabase();
  const [incoming, outgoing] = await Promise.all([
    db.rpc("transfer_batch_list", { p_direction: "incoming", p_include_closed: true }),
    db.rpc("transfer_batch_list", { p_direction: "outgoing", p_include_closed: true }),
  ]);
  const error = incoming.error || outgoing.error;
  const rows = [...asRows(incoming.data, "incoming"), ...asRows(outgoing.data, "outgoing")];
  const seen = new Set<string>();
  const unique = rows.filter((row) => {
    const id = String(row.id ?? "");
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return bag(unique, error ? error.message || "Couldn't load transfers." : "");
}

function asRows(data: unknown, direction: string): Record<string, unknown>[] {
  const list = Array.isArray(data) ? data : rowsOf(data);
  return list.map((row) => ({ ...(row as Record<string, unknown>), direction: (row as Record<string, unknown>).direction ?? direction }));
}

/** CloudContacts.listConnectRequests. RLS limits the rows; this table is not staff-widened. */
export async function loadConnectRequests(): Promise<Bag> {
  if (readPreview()) return bag([{ id: "cr1", from_user: "friend", to_user: "me", note: "It's Jamie.", status: "pending" }]);
  return read("connect_requests", "id,from_user,to_user,note,status,created_at", (query) => query.order("created_at", { ascending: false }).limit(50));
}

const DUE_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** DashboardSnapshot.BreedRow kind constants. Sort uses this order. */
export const BREED_KIND = { overdue: 0, confirmed: 1, possible: 2, delivered: 3 } as const;

export type BreedKind = keyof typeof BREED_KIND;

export type BreedCardRow = {
  id: string;
  name: string;
  kind: BreedKind;
  line: string;
  days: number;
  date: string;
};

function isoDate(value: unknown): string {
  const text = String(value ?? "").trim().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
  return text;
}

function dayStamp(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return 0;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}

/** BreedingDates.daysBetween. Positive when `to` is after `from`. */
function daysBetween(from: string, to: string): number {
  const start = dayStamp(from);
  const end = dayStamp(to);
  if (!start || !end) return 0;
  return Math.round((end - start) / 86_400_000);
}

function shortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  return `${DUE_MONTHS[Number(match[2]) - 1]} ${Number(match[3])}`;
}

function todayIso(today: Date): string {
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

/** Breeding.normalizeStatus. Unknown values stay blank. */
function breedingStatus(value: unknown): string {
  const status = String(value ?? "").trim().toLowerCase();
  if (status === "possible" || status === "confirmed" || status === "lost" || status === "delivered") return status;
  return "";
}

/** Breeding.isActiveStatus: possible or confirmed. */
export function breedingActiveStatus(status: unknown): boolean {
  const value = breedingStatus(status);
  return value === "possible" || value === "confirmed";
}

/**
 * Breeding.watching: not deleted, and still on Stork Watch.
 * Possible or confirmed (unless took is no), or delivered and not closed.
 */
export function breedingOnCard(row: Record<string, unknown>): boolean {
  if (row.deleted_at) return false;
  const status = breedingStatus(row.status);
  if (breedingActiveStatus(status)) return String(row.took ?? "").trim().toLowerCase() !== "no";
  return status === "delivered" && !String(row.closed_on ?? "").trim();
}

/**
 * DashboardRepository.breedRow, then DashboardAdapter.breedStatus.
 * Overdue is days from due_end (or due_start when due_end is empty) to today.
 */
export function breedingCardRow(row: Record<string, unknown>, today: Date): BreedCardRow | null {
  if (!breedingOnCard(row)) return null;
  const todayText = todayIso(today);
  const status = breedingStatus(row.status);
  const name = String(row.female_name ?? "").trim();
  const id = String(row.id ?? "");
  if (status === "delivered") {
    const outcome = isoDate(row.outcome_date);
    return {
      id,
      name,
      kind: "delivered",
      line: outcome ? `Delivered ${shortDate(outcome)} · close when ready` : "Delivered",
      days: -1,
      date: outcome,
    };
  }
  const start = isoDate(row.due_start);
  const end = isoDate(row.due_end) || start;
  if (start && daysBetween(end, todayText) > 0) {
    const late = daysBetween(end, todayText);
    return { id, name, kind: "overdue", line: `Overdue ${late}d`, days: late, date: start };
  }
  if (status === "confirmed") {
    const until = start ? Math.max(0, daysBetween(todayText, start)) : -1;
    const line = !start ? "Due date not set" : until <= 0 ? `Due ${shortDate(start)} · now` : `Due ${shortDate(start)} · ${until}d`;
    return { id, name, kind: "confirmed", line, days: until, date: start };
  }
  const bred = isoDate(row.bred_start);
  return {
    id,
    name,
    kind: "possible",
    line: bred ? `Unconfirmed · bred ${shortDate(bred)}` : "Unconfirmed",
    days: -1,
    date: bred,
  };
}

/** DashboardRepository.breedRows sort: kind order, overdue most-late first, other dates ascending. */
export function breedingCardRows(rows: Record<string, unknown>[], today: Date): BreedCardRow[] {
  const out = rows.map((row) => breedingCardRow(row, today)).filter((row): row is BreedCardRow => Boolean(row));
  out.sort((a, b) => {
    if (a.kind !== b.kind) return BREED_KIND[a.kind] - BREED_KIND[b.kind];
    if (a.kind === "overdue") return b.days - a.days;
    if (!a.date || !b.date) return Number(!a.date) - Number(!b.date);
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });
  return out;
}

export async function loadBreedings(): Promise<Bag> {
  if (readPreview()) {
    return bag([
      {
        id: "b1",
        female_pet_id: "33333333-3333-4333-8333-333333333333",
        female_name: "Daisy",
        status: "confirmed",
        due_start: "2026-02-12",
        due_end: "2026-02-19",
        bred_start: "2025-09-12",
        bred_end: "2025-09-14",
        due_manual: false,
        method: "natural",
        sire_name: "Buck",
        outcome_date: null,
        batch_id: "group-1",
        batch_label: "2",
        closed_on: null,
        took: null,
        deleted_at: null,
      },
      {
        id: "b-group-2",
        female_pet_id: "11111111-1111-4111-8111-111111111111",
        female_name: "Clover",
        status: "possible",
        due_start: "2026-02-12",
        due_end: "2026-02-19",
        bred_start: "2025-09-12",
        bred_end: "2025-09-14",
        due_manual: false,
        method: "natural",
        sire_name: "Buck",
        batch_id: "group-1",
        batch_label: "2",
        deleted_at: null,
      },
      {
        id: "b-lost",
        female_name: "Fern",
        status: "lost",
        due_start: "2026-01-01",
        due_end: "2026-01-08",
        bred_start: "2025-08-01",
        deleted_at: null,
      },
    ]);
  }
  return read(
    "pet_breedings",
    "id,user_id,female_pet_id,female_name,sire_pet_id,sire_name,sire_ref,method,bred_start,bred_end,status,due_start,due_end,due_manual,gestation_days,batch_id,batch_label,outcome_date,offspring_count,confirmed_on,expected_count,closed_on,took,pregnancy_group_id,notes,deleted_at",
    (query) => query.is("deleted_at", null).limit(200),
  );
}

const PREG_CHECK_COLUMNS =
  "id,user_id,breeding_id,pet_id,checked_on,method,result,days_pregnant,count_seen,recheck_on,took_breeding_id,vet,notes,deleted_at";

/** CloudPregChecks.list: owner JWT; RLS matches pet_breedings. */
export async function loadPregChecks(breedingId: string): Promise<Bag> {
  if (!breedingId) return bag([]);
  if (readPreview()) {
    return bag([
      {
        id: "pc1",
        breeding_id: breedingId,
        checked_on: "2025-12-01",
        method: "ultrasound",
        result: "pregnant",
        days_pregnant: 30,
        count_seen: 2,
        deleted_at: null,
      },
    ]);
  }
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see pregnancy checks.");
  return read("pet_preg_checks", PREG_CHECK_COLUMNS, (query) =>
    query.eq("user_id", me).eq("breeding_id", breedingId).is("deleted_at", null).order("checked_on", { ascending: false }).limit(100),
  );
}

/** Notes linked to a breeding (entity_type breeding). */
export async function loadBreedingNotes(breedingId: string): Promise<Bag> {
  if (!breedingId) return bag([]);
  if (readPreview()) return bag([{ id: "bn1", name: "Pregnancy note", body: "Eating well.", created_at: new Date().toISOString() }]);
  const { data, error } = await getSupabase()
    .from("note_links")
    .select("notes(id,name,body,created_at)")
    .eq("entity_type", "breeding")
    .eq("entity_id", breedingId)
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
  if (readPreview()) return bag([{ id: "eggs", name: "Eggs", unit: "count", product_type: "eggs", category: "animal", icon: "eggs_three", archived_at: null }]);
  return read("harvest_items", "id,name,unit,product_type,category,icon,sort_order,is_final,archived_at", (query) =>
    query.order("sort_order").limit(200),
  );
}

/** store-wallet-get product_ids. Same edge function the dashboard uses. */
export async function loadUnlockProducts(): Promise<string[]> {
  if (readPreview()) return ["feature_harvest", "feature_supplies"];
  try {
    const invoked = await getSupabase().functions.invoke("store-wallet-get", { body: {} });
    if (invoked.error) return [];
    const { readStoreWallet } = await import("./store-wallet");
    return readStoreWallet(invoked.data).productIds;
  } catch {
    return [];
  }
}

export async function loadLocationShares(): Promise<Bag> {
  if (readPreview()) {
    return bag([{
      id: "share1",
      location_id: HOME,
      owner_id: "preview",
      shared_with_user_id: "sam",
      invite_id: null,
      created_at: "",
      revoked_at: null,
      revoked_by: null,
    }]);
  }
  const me = await loadSessionUserId();
  if (!me) return bag([]);
  return read("location_shares", "id,location_id,owner_id,shared_with_user_id,invite_id,created_at,revoked_at,revoked_by", (query) =>
    query.eq("owner_id", me).is("revoked_at", null).limit(200),
  );
}

/** LocationPeopleRepository.load: rpc location_people { p_location_id }. Roles are not a location_shares column. */
export async function loadPlacePeople(locationId: string): Promise<{ rows: PlacePerson[]; error: string }> {
  if (readPreview()) {
    return {
      rows: parsePlacePeople({
        location_id: locationId,
        viewer_is_owner: true,
        owner: { user_id: "jamie", display_name: "Jamie Rivers", is_you: true },
        people: [{ user_id: "sam", display_name: "Sam", kind: "sitter", scope_mode: "location", is_you: false }],
      }),
      error: "",
    };
  }
  const { data, error } = await getSupabase().rpc("location_people", { p_location_id: locationId });
  if (error) return { rows: [], error: error.message || "Couldn't load people." };
  return { rows: parsePlacePeople(data), error: "" };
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
