import { addPetError, addPetRow, canAddPet, slotsFullMessage, type AddPetInput, type SlotLimits } from "./add-pet";
import { petEditWrite, type PetEditBefore } from "./pet-edit";
import { petFormWrite, type PetFormDraft, type PetFormSource } from "./pet-form";
import { sharedInviteArgs, sharedSetArgs } from "./gallery-share";
import { transferAcceptBody, transferAcceptGateArgs, transferCreateArgs, transferCreateReady, type TransferCreateInput } from "./transfer-flow";
import { firstAddress, firstChannel, writeAddresses, writeChannels, type ContactAddress, type ContactChannel } from "./contact-channels";
import { areaRow, emptyPlace, locationRow, movePetsArgs, type PlaceDraft } from "./place-records";
import { isCareUuid, type HarvestCarePlanRow } from "./harvest-reminder";
import { moneyToday, saleMarkUnpaidArgs, saleRefundArgs, saleRefundDeleteArgs, saleTraceArgs } from "./money";
import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import {
  countError,
  countRpcMessage,
  logUseError,
  supplyChangeArgs,
  supplyCountArgs,
  supplySetMeasuresArgs,
  supplySetMedArgs,
  supplySetPhotoArgs,
  type MedFacts,
  type SupplyMeasure,
} from "./supplies";

export type WriteResult = { ok: true } | { ok: false; message: string };

function blocked(): WriteResult | null {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  return null;
}

function failed(error: { message?: string } | null, fallback: string): WriteResult {
  const text = error?.message ?? "";
  if (/stork_watch_locked/i.test(text)) {
    return { ok: false, message: "Group breedings and pregnancy checks need Stork Watch, bought in the My Farm Family mobile app." };
  }
  if (/supplies_locked/i.test(text)) {
    return { ok: false, message: "Supplies is locked for this Place. Unlock it in the My Farm Family mobile app." };
  }
  if (/42501|permission|policy/i.test(text)) return { ok: false, message: "Your account can't change that." };
  return { ok: false, message: text || fallback };
}

/**
 * Animal form save. Columns stay in the update. Changed kind, breed, sex,
 * weight, and birthday are also shallow-merged into payload, because
 * pets_sync_core_columns copies those payload keys back over the columns
 * and the app reads the payload (PetPayload.encode, CloudPets.updateFields).
 */
export async function saveAnimal(input: {
  id?: string;
  name: string;
  kind?: string;
  breed?: string;
  sex?: string;
  birthday?: string;
  weight?: string;
  locationId?: string;
  areaId?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim();
  if (!name) return { ok: false, message: "A name is required." };
  if (!input.id) return { ok: false, message: "Couldn't save that animal." };
  const db = getSupabase();
  const existing = await db.from("pets").select("payload,kind,breed,sex,birthday,weight").eq("id", input.id).maybeSingle();
  if (existing.error) return failed(existing.error, "Couldn't save that animal.");
  const before = (existing.data ?? null) as PetEditBefore | null;
  const row = petEditWrite(before, { ...input, name });
  const result = await db.from("pets").update(row).eq("id", input.id);
  if (result.error) return failed(result.error, "Couldn't save that animal.");
  return { ok: true };
}

const PET_FORM_COLUMNS =
  "name,kind,breed,sex,birthday,weight,location_id,area_id,animal_type_id,animal_group,head_count,deceased,archived,type,common_name,payload,profile_fields,care_facts";

/**
 * AnimalFormFragment.saveThen. One pets update for the dirty payload merge and
 * the columns this page already wrote, then set_pet_profile_fields and
 * pet_set_head_count when those parts changed.
 */
export async function savePetForm(id: string, draft: PetFormDraft, options?: { weightFieldId?: string | null; foodFieldId?: string | null }): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "Couldn't save that animal." };
  const db = getSupabase();
  const existing = await db.from("pets").select(PET_FORM_COLUMNS).eq("id", id).maybeSingle();
  if (existing.error) return failed(existing.error, "Couldn't save that animal.");
  const before = (existing.data ?? null) as PetFormSource | null;
  const plan = petFormWrite(before, draft, Date.now(), options);
  if (plan.error) return { ok: false, message: plan.error };
  if (!plan.update) return { ok: true };
  const result = await db.from("pets").update(plan.update).eq("id", id);
  if (result.error) return failed(result.error, "Couldn't save that animal.");
  if (plan.profileRpc) {
    const profile = await db.rpc("set_pet_profile_fields", { p_pet_id: id, ...plan.profileRpc });
    if (profile.error) return failed(profile.error, "Couldn't save that animal.");
  }
  if (plan.headRpc) {
    const head = await db.rpc("pet_set_head_count", { p_pet_id: id, ...plan.headRpc });
    if (head.error) return failed(head.error, "Couldn't save that animal.");
  }
  return { ok: true };
}

/**
 * AddAnimalFragment save, after Entitlements.assertCanAddPet.
 * kind and breed stay in the payload. pets_sync_core_columns fills the columns.
 */
export async function insertPet(input: AddPetInput, limits: SlotLimits): Promise<WriteResult & { id?: string }> {
  const stop = blocked();
  if (stop) return stop;
  const invalid = addPetError(input);
  if (invalid) return { ok: false, message: invalid };
  if (!canAddPet(limits)) return { ok: false, message: slotsFullMessage(limits) };
  const db = getSupabase();
  const session = await db.auth.getUser();
  const userId = session.data.user?.id ?? "";
  if (!userId) return { ok: false, message: "Sign in again, then add the pet." };
  const row = { ...addPetRow(input), user_id: userId };
  const { data, error } = await db.from("pets").insert(row).select("id").single();
  if (error) return failed(error, "Couldn't save that animal.");
  const id = data && typeof data === "object" && "id" in data ? String(data.id) : "";
  return { ok: true, id };
}

/**
 * TransferRepository.restoreLocked. Updates the pet row an owner or editor may write.
 * pets_sync_core_columns copies status and archived out of the payload, and the phone
 * applies that payload on the next pull.
 */
export async function restoreFromTrash(
  id: string,
  payload: Record<string, unknown> | null | undefined,
  active: boolean,
): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { restorePatch } = await import("./animal-list-cell");
  const patch = restorePatch(active);
  const next = { ...(payload ?? {}), ...patch };
  const { error } = await getSupabase()
    .from("pets")
    .update({ status: patch.status, archived: patch.archived, payload: next })
    .eq("id", id);
  if (error) return failed(error, "Couldn't restore that animal.");
  return { ok: true };
}

type LocationWriter = {
  auth: { getUser: () => Promise<{ data: { user: { id: string } | null } }> };
  from: (table: string) => {
    upsert: (row: Record<string, unknown>) => PromiseLike<{ error: { message?: string } | null }>;
    update: (row: Record<string, unknown>) => { eq: (column: string, id: string) => PromiseLike<{ error: { message?: string } | null }> };
    delete: () => { eq: (column: string, id: string) => PromiseLike<{ error: { message?: string } | null }> };
  };
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ error: { message?: string } | null }>;
};

/** Account's name-only add still goes through the same locations upsert. */
export async function savePlace(name: string): Promise<WriteResult> {
  return savePlaceDraft(emptyPlace(name));
}

/** CloudLocations.upsert. A new Place gets an id; an existing one is updated in place. */
export async function savePlaceDraft(draft: PlaceDraft, writer?: LocationWriter): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!draft.name.trim()) return { ok: false, message: "A Place needs a name." };
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const session = await db.auth.getUser();
  const userId = session.data.user?.id ?? "";
  if (!userId) return { ok: false, message: "Sign in again, then save the Place." };
  const id = draft.id || crypto.randomUUID();
  const row = locationRow(draft, userId, id, new Date().toISOString());
  const result = draft.id
    ? await db.from("locations").update(row).eq("id", id)
    : await db.from("locations").upsert(row);
  if (result.error) return failed(result.error, "Couldn't save that Place.");
  return { ok: true };
}

/** CloudLocations.delete. Hard delete, after the confirm. */
export async function deletePlace(id: string, writer?: LocationWriter): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const { error } = await db.from("locations").delete().eq("id", id);
  if (error) return failed(error, "Couldn't delete that Place.");
  return { ok: true };
}

/** Sets locations.archived_at. The list hides a Place once this is set. */
export async function archivePlace(id: string, writer?: LocationWriter): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const { error } = await db.from("locations").update({ archived_at: new Date().toISOString() }).eq("id", id);
  if (error) return failed(error, "Couldn't archive that Place.");
  return { ok: true };
}

/** CloudAreas.upsert. The property map still uses property_map_ensure_area. */
export async function saveAreaRecord(
  input: { id?: string; locationId: string; name: string; typeId: string; icon?: string; parentId?: string | null },
  writer?: LocationWriter,
): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim();
  const typeId = input.typeId.trim();
  if (!name || !typeId) return { ok: false, message: "An Area needs a name and a type." };
  if (!input.locationId) return { ok: false, message: "Choose a Place for this Area." };
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const session = await db.auth.getUser();
  const userId = session.data.user?.id ?? "";
  if (!userId) return { ok: false, message: "Sign in again, then save the Area." };
  const id = input.id || crypto.randomUUID();
  const row = areaRow({
    id,
    userId,
    locationId: input.locationId,
    typeId,
    name,
    icon: input.icon ?? "",
    parentId: input.parentId ?? null,
    now: new Date().toISOString(),
  });
  const result = input.id
    ? await db.from("areas").update(row).eq("id", id)
    : await db.from("areas").upsert(row);
  if (result.error) return failed(result.error, "Couldn't save that Area.");
  return { ok: true };
}

/** CloudAreas.delete. */
export async function deleteArea(id: string, writer?: LocationWriter): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const { error } = await db.from("areas").delete().eq("id", id);
  if (error) return failed(error, "Couldn't delete that Area.");
  return { ok: true };
}

export async function archiveArea(id: string, writer?: LocationWriter): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const { error } = await db.from("areas").update({ archived_at: new Date().toISOString() }).eq("id", id);
  if (error) return failed(error, "Couldn't archive that Area.");
  return { ok: true };
}

/** CloudAreas.move. */
export async function moveAreaPets(petIds: string[], areaId: string | null, writer?: LocationWriter): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const ids = petIds.filter(Boolean);
  if (ids.length === 0) return { ok: false, message: "Choose a pet to move." };
  const db = writer ?? (getSupabase() as unknown as LocationWriter);
  const { error } = await db.rpc("area_move_pets", movePetsArgs(ids, areaId));
  if (error) return failed(error, "Couldn't move those pets.");
  return { ok: true };
}

/** property_map_ensure_area: owner or family adult. p_area_id null creates. */
export async function saveArea(input: {
  locationId: string;
  areaId?: string | null;
  name: string;
  typeId: string;
  parentId?: string | null;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim();
  const typeId = input.typeId.trim();
  if (!name || !typeId) return { ok: false, message: "An Area needs a name and a type." };
  const { error } = await getSupabase().rpc("property_map_ensure_area", {
    p_location_id: input.locationId,
    p_area_id: input.areaId ?? null,
    p_name: name,
    p_type_id: typeId,
    p_icon: "",
    p_parent_id: input.parentId ?? null,
  });
  if (error) return failed(error, "Couldn't save that Area.");
  return { ok: true };
}

export type PlantTypeDraft = {
  id?: string;
  name: string;
  category?: string;
  icon?: string;
  starterId?: string;
  varietySlug?: string;
  speciesKey?: string;
  profile?: Record<string, unknown>;
  cardName?: string;
};

export async function savePlantType(input: PlantTypeDraft): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim().slice(0, 120);
  if (!name) return { ok: false, message: "A plant type name is required." };
  const userId = await currentUserId();
  if (!userId) return { ok: false, message: "Sign in to add a plant type." };
  const id = (input.id ?? "").trim() || crypto.randomUUID();
  const now = new Date().toISOString();
  const full: Record<string, unknown> = {
    id,
    user_id: userId,
    name,
    category: input.category?.trim() || null,
    icon: input.icon?.trim() || "garden_seedling_pot",
    starter_id: input.starterId?.trim() || null,
    variety_slug: input.varietySlug?.trim() || null,
    species_key: input.speciesKey?.trim() || null,
    profile_fields: input.profile ?? {},
    card_name: input.cardName?.trim() || null,
    updated_at: now,
    created_at: now,
  };
  return updateThenInsert("plant_types", id, full, ["id", "user_id", "created_at", "starter_id", "starter_version", "starter_synced_at", "variety_slug"], "Couldn't save that plant type.");
}

export type PlantingDraft = {
  id?: string;
  plantTypeId: string;
  label?: string;
  areaId?: string;
  method?: string;
  stage?: string;
  countStart?: number;
  unit?: string;
  startedOn?: string;
  expectedHarvestStart?: string;
  expectedHarvestEnd?: string;
  status?: string;
  endedOn?: string;
  notes?: string;
  growingMethod?: string;
  seriesId?: string;
  seriesIndex?: number;
  targetHarvestOn?: string;
  archivedAt?: string | null;
  removedAt?: string | null;
};

export async function savePlanting(input: PlantingDraft): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const typeId = input.plantTypeId.trim();
  if (!typeId) return { ok: false, message: "Choose a plant type." };
  const userId = await currentUserId();
  if (!userId) return { ok: false, message: "Sign in to save a planting." };
  const id = (input.id ?? "").trim() || crypto.randomUUID();
  const now = new Date().toISOString();
  const full: Record<string, unknown> = {
    id,
    user_id: userId,
    plant_type_id: typeId,
    area_id: blank(input.areaId),
    label: (input.label ?? "").trim().slice(0, 120),
    started_on: blank(input.startedOn),
    method: blank(input.method),
    count_start: Number.isFinite(input.countStart) ? input.countStart : 0,
    unit: (input.unit ?? "").trim() || "plants",
    stage: (input.stage ?? "").trim() || "Planned",
    expected_harvest_start: blank(input.expectedHarvestStart),
    expected_harvest_end: blank(input.expectedHarvestEnd),
    status: (input.status ?? "").trim() || "active",
    ended_on: blank(input.endedOn),
    notes: blank(input.notes),
    layout: null,
    growing_method: blank(input.growingMethod),
    series_id: (input.seriesId ?? "").trim(),
    series_index: Math.min(99, Math.max(0, input.seriesIndex ?? 0)),
    target_harvest_on: (input.targetHarvestOn ?? "").trim(),
    archived_at: input.archivedAt ?? null,
    removed_at: input.removedAt ?? null,
    created_at: now,
    updated_at: now,
  };
  return updateThenInsert("plantings", id, full, ["id", "user_id", "created_at", "count_now", "stock_used"], "Couldn't save that planting.");
}

export async function stampPlant(table: "plant_types" | "plantings", id: string, action: "archive" | "restore" | "trash"): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That row is missing." };
  const now = new Date().toISOString();
  const patch = action === "archive"
    ? { archived_at: now, updated_at: now }
    : action === "trash"
      ? { removed_at: now, updated_at: now }
      : { archived_at: null, removed_at: null, updated_at: now };
  const { error } = await getSupabase().from(table).update(patch).eq("id", id).select("id");
  if (error) return failed(error, "Couldn't update that plant.");
  return { ok: true };
}

export async function pullPlantStarterUpdates(): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("plant_types_pull_starter_updates");
  if (error) return failed(error, "Couldn't refresh plant sheets.");
  return { ok: true };
}

export async function resetPlantField(id: string, field: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("plant_type_reset_field", { p_id: id, p_field: field });
  if (error) return failed(error, "Couldn't reset that field.");
  return { ok: true };
}

async function currentUserId(): Promise<string> {
  const { data } = await getSupabase().auth.getUser();
  return data.user?.id ?? "";
}

function blank(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text || null;
}

async function updateThenInsert(table: "plant_types" | "plantings", id: string, full: Record<string, unknown>, insertOnly: string[], fallback: string): Promise<WriteResult> {
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(full)) {
    if (!insertOnly.includes(key)) changes[key] = value;
  }
  const updated = await getSupabase().from(table).update(changes).eq("id", id).select("id");
  if (updated.error) return failed(updated.error, fallback);
  const rows = Array.isArray(updated.data) ? updated.data : [];
  if (rows.length > 0) return { ok: true };
  const inserted = await getSupabase().from(table).insert(full).select("id");
  if (inserted.error) return failed(inserted.error, fallback);
  return { ok: true };
}

/** CloudHarvest.upsertEntry. No harvest write RPC. */
export async function saveHarvest(input: {
  itemId: string;
  quantity: number;
  originalUnit?: string;
  happenedAt?: string;
  sourceType?: string;
  petId?: string;
  petIds?: string[];
  locationId?: string;
  areaId?: string;
  plantingId?: string;
  note?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.itemId || !(input.quantity > 0)) return { ok: false, message: "Choose an item and a quantity." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to log a harvest." };
  const source = ["pet", "location", "area", "planting", "none"].includes(input.sourceType ?? "") ? input.sourceType : input.petId ? "pet" : "none";
  const petId = source === "pet" ? input.petId || "" : "";
  const credit = [...(petId ? [petId] : []), ...(input.petIds ?? [])].filter(Boolean);
  const { error } = await db.from("harvest_entries").upsert({
    id: crypto.randomUUID(),
    user_id: me,
    item_id: input.itemId,
    quantity: input.quantity,
    original_qty: input.quantity,
    original_unit: (input.originalUnit ?? "").trim() || null,
    happened_at: input.happenedAt || new Date().toISOString(),
    source_type: source,
    pet_id: petId || null,
    location_id: source === "none" ? null : input.locationId || null,
    area_id: input.areaId || null,
    planting_id: input.plantingId || null,
    pet_ids: credit,
    note: (input.note ?? "").trim(),
    author_user_id: me,
    deleted_at: null,
  });
  if (error) return failed(error, "Couldn't log that harvest.");
  return { ok: true };
}

/** CloudHarvest.upsertItem. */
export async function saveHarvestItem(input: {
  id?: string;
  name: string;
  unit: string;
  icon?: string;
  category?: string;
  productType?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim();
  if (!name) return { ok: false, message: "Name is required." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to add a harvest item." };
  const category = ["animal", "garden", "other"].includes(input.category ?? "") ? input.category : "animal";
  const { error } = await db.from("harvest_items").upsert({
    id: input.id || crypto.randomUUID(),
    user_id: me,
    name: name.slice(0, 60),
    unit: (input.unit || "count").trim().slice(0, 24),
    icon: input.icon ?? "",
    category,
    product_type: (input.productType || "other").trim(),
    is_final: false,
    archived_at: null,
  });
  if (error) return failed(error, "Couldn't save that harvest item.");
  return { ok: true };
}

/** CloudCarePlans.upsert for harvest reminders. Harvest does not write a medications row. */
export async function saveHarvestCarePlans(rows: HarvestCarePlanRow[]): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!rows.length) return { ok: false, message: "Choose who this reminder is for." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save a harvest reminder." };
  const payload = rows.map((row) => ({ ...row, user_id: me }));
  for (const row of payload) {
    if (!isCareUuid(row.id) || (!row.pet_id && !row.area_id && !row.planting_id)) {
      return { ok: false, message: "Couldn't save that harvest reminder." };
    }
  }
  const { error } = await db.from("care_plans").upsert(payload);
  if (error) return failed(error, "Couldn't save that harvest reminder.");
  return { ok: true };
}

/** CloudCarePlans.delete. */
export async function deleteHarvestCarePlan(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That reminder isn't here." };
  const { error } = await getSupabase().from("care_plans").delete().eq("id", id);
  if (error) return failed(error, "Couldn't remove that reminder.");
  return { ok: true };
}

export async function archiveHarvestItem(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That item isn't here." };
  const { error } = await getSupabase().from("harvest_items").update({ archived_at: new Date().toISOString() }).eq("id", id);
  if (error) return failed(error, "Couldn't archive that item.");
  return { ok: true };
}

export async function setShopping(id: string, action: "check" | "uncheck" | "bought" | "remove"): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("supply_shop_set", { p_id: id, p_action: action });
  if (error) return failed(error, "Couldn't update the shopping list.");
  return { ok: true };
}

export async function addShopping(input: { locationId: string; itemId?: string; name: string; qty: string; unit?: string }): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.locationId || !input.name.trim()) return { ok: false, message: "Choose a Place and a name." };
  const { error } = await getSupabase().rpc("supply_shop_add", {
    p_location: input.locationId,
    p_item: input.itemId || null,
    p_name: input.name.trim(),
    p_qty: input.qty || "",
    p_unit: input.unit || "",
  });
  if (error) return failed(error, "Couldn't add that to the shopping list.");
  return { ok: true };
}

export async function restockSupply(id: string, amount: number, note = ""): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!(amount > 0)) return { ok: false, message: "Enter how much you added." };
  const { error } = await getSupabase().rpc("supply_restock", { p_id: id, p_amount: amount, p_cost: null, p_note: note });
  if (error) return failed(error, "Couldn't restock that supply.");
  return { ok: true };
}

/** CloudSupplies.save → supply_item_save. */
export async function saveSupplyItem(input: {
  id?: string;
  locationId: string;
  name: string;
  category: string;
  brand?: string;
  productUrl?: string;
  unit: string;
  amount: number;
  bagSize?: number;
  lowMode?: string;
  lowValue?: number;
  cupsPerLb?: number;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.locationId || !input.name.trim()) return { ok: false, message: "A supply needs a Place and a name." };
  const { error } = await getSupabase().rpc("supply_item_save", {
    p_id: input.id || null,
    p_location_id: input.locationId,
    p_name: input.name.trim(),
    p_category: input.category || "food",
    p_brand: input.brand ?? "",
    p_product_url: input.productUrl ?? "",
    p_unit: input.unit || "lb",
    p_amount: input.amount,
    p_cups_per_lb: input.cupsPerLb ?? 0,
    p_bag_size: input.bagSize ?? 0,
    p_low_mode: input.lowMode || "days",
    p_low_value: input.lowValue ?? 0,
  });
  if (error) return failed(error, "Couldn't save that supply.");
  return { ok: true };
}

export async function archiveSupplyItem(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("supply_item_archive", { p_id: id });
  if (error) return failed(error, "Couldn't archive that supply.");
  return { ok: true };
}

/** CloudSupplies.change → supply_change. Log use uses mode "use" and a positive amount. */
export async function changeSupply(id: string, mode: "fill" | "use" | "adjust", amount: number, note = ""): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That supply isn't here." };
  if (mode === "use") {
    const bad = logUseError(amount);
    if (bad) return { ok: false, message: bad };
  } else if (mode === "adjust") {
    if (!Number.isFinite(amount) || amount < 0) return { ok: false, message: "Enter an amount." };
  } else if (!(amount > 0)) {
    return { ok: false, message: "Enter an amount." };
  }
  const { error } = await getSupabase().rpc("supply_change", supplyChangeArgs(id, mode, amount, note));
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  return { ok: true };
}

/** CloudSupplies.count → supply_count. */
export async function countSupply(id: string, actual: number, expected: number, reason: string, note = ""): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That supply isn't here." };
  const bad = countError(actual, expected, reason, note);
  if (bad) return { ok: false, message: bad };
  const { error } = await getSupabase().rpc("supply_count", supplyCountArgs(id, actual, expected, reason, note));
  if (error) {
    const mapped = countRpcMessage(error.message || "");
    if (mapped) return { ok: false, message: mapped };
    return failed(error, "Couldn't save. Check your connection and try again.");
  }
  return { ok: true };
}

/** CloudSupplies.setMeasures → supply_item_set_measures. */
export async function setSupplyMeasures(id: string, measures: SupplyMeasure[]): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That supply isn't here." };
  const { error } = await getSupabase().rpc("supply_item_set_measures", supplySetMeasuresArgs(id, measures));
  if (error) return failed(error, "Couldn't save those measures.");
  return { ok: true };
}

/** CloudSupplies.setItemMed → supply_item_set_med. */
export async function setSupplyMed(id: string, facts: MedFacts): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That supply isn't here." };
  const { error } = await getSupabase().rpc("supply_item_set_med", supplySetMedArgs(id, facts));
  if (error) return failed(error, "Couldn't save medicine details.");
  return { ok: true };
}

/** CloudSupplies.setItemPhoto after a private upload to supply-photos. */
export async function setSupplyPhoto(id: string, path: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id || !path) return { ok: false, message: "That photo couldn't be named." };
  const { error } = await getSupabase().rpc("supply_item_set_photo", supplySetPhotoArgs(id, path));
  if (error) return failed(error, "Couldn't save that photo.");
  return { ok: true };
}

/** CloudMoney.saveCostWithLines. */
export async function saveExpense(input: {
  id?: string;
  spentOn: string;
  amountCents: number;
  note: string;
  category: string;
  vendor?: string;
  scope?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.spentOn || input.amountCents < 0) return { ok: false, message: "A cost needs a date and an amount." };
  const { error } = await getSupabase().rpc("save_cost_with_lines", {
    p_cost: {
      id: input.id,
      spent_on: input.spentOn,
      amount_cents: Math.round(input.amountCents),
      note: input.note.trim(),
      category: input.category || "other",
      vendor: input.vendor ?? "",
    },
    p_lines: [
      {
        description: input.note.trim() || input.category || "Cost",
        amount_cents: Math.round(input.amountCents),
        scope: input.scope || "farm",
      },
    ],
  });
  if (error) return failed(error, "Couldn't add that cost.");
  return { ok: true };
}

/** CloudMoney.saveSaleWithLines. */
export async function saveSale(input: {
  id?: string;
  soldOn: string;
  itemName: string;
  amountCents: number;
  quantity?: number;
  unit?: string;
  buyerName?: string;
  note?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.soldOn || !input.itemName.trim()) return { ok: false, message: "A sale needs a date and a name." };
  const amount = Math.round(input.amountCents);
  const { error } = await getSupabase().rpc("save_sale_with_lines", {
    p_sale: {
      id: input.id,
      sold_on: input.soldOn,
      item_name: input.itemName.trim(),
      amount_cents: amount,
      quantity: input.quantity ?? 1,
      kind: "product",
      buyer_name: input.buyerName ?? "",
      note: input.note ?? "",
      paid_status: "paid",
    },
    p_lines: [
      {
        item_name: input.itemName.trim(),
        quantity: input.quantity ?? 1,
        unit: input.unit || "",
        amount_cents: amount,
      },
    ],
  });
  if (error) return failed(error, "Couldn't add that sale.");
  return { ok: true };
}

export async function recordSalePayment(saleId: string, amountCents: number, paidOn: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!saleId || amountCents < 0) return { ok: false, message: "Enter how much was paid." };
  const { error } = await getSupabase().rpc("sale_record_payment", {
    p_sale_id: saleId,
    p_amount_cents: Math.round(amountCents),
    p_paid_on: paidOn || null,
  });
  if (error) return failed(error, "Couldn't record that payment.");
  return { ok: true };
}

/** MoneyRepository.deleteCost / deleteSale: soft-delete the row (deleted_at). */
async function softDeleteMoney(table: "pet_expenses" | "sales", id: string, fallback: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: fallback };
  const { error } = await getSupabase().from(table).update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return failed(error, fallback);
  return { ok: true };
}

export function deleteExpense(id: string): Promise<WriteResult> {
  return softDeleteMoney("pet_expenses", id, "Couldn't delete that cost.");
}

export function deleteSale(id: string): Promise<WriteResult> {
  return softDeleteMoney("sales", id, "Couldn't delete that sale.");
}

export async function markSaleUnpaid(saleId: string, dueOn: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!saleId) return { ok: false, message: "That sale isn't here." };
  const { error } = await getSupabase().rpc("sale_mark_unpaid", saleMarkUnpaidArgs(saleId, dueOn));
  if (error) return failed(error, "Couldn't mark that sale unpaid.");
  return { ok: true };
}

export async function saveSaleTrace(
  saleId: string,
  trace: { sale_line_id?: string; pet_id?: string; lot_code?: string; slaughtered_on?: string; processor?: string; packaged_on?: string; note?: string },
): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!saleId) return { ok: false, message: "That sale isn't here." };
  const { error } = await getSupabase().rpc("save_sale_trace", saleTraceArgs(saleId, trace));
  if (error) return failed(error, "Couldn't save that trace.");
  return { ok: true };
}

export async function refundSale(saleId: string, amountCents: number, reason: string, lineId = ""): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc(
    "sale_refund",
    saleRefundArgs(saleId, amountCents, moneyToday(), reason, lineId),
  );
  if (error) return failed(error, "Couldn't refund that sale.");
  return { ok: true };
}

/** CloudMoney.refundDelete. sale_refund_delete soft-deletes one refund. */
export async function deleteSaleRefund(refundId: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!refundId) return { ok: false, message: "Couldn't remove that refund." };
  const { error } = await getSupabase().rpc("sale_refund_delete", saleRefundDeleteArgs(refundId));
  if (error) return failed(error, "Couldn't remove that refund.");
  return { ok: true };
}

/** CloudEvents.upsert + replaceLinks. No calendar write RPC. */
export async function saveEvent(input: {
  id?: string;
  summary: string;
  description?: string;
  location?: string;
  eventType?: string;
  icon?: string;
  allDay: boolean;
  startsAt: string;
  endsAt?: string | null;
  rrule?: string;
  remindMinutes?: number;
  petIds?: string[];
  locationIds?: string[];
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const summary = input.summary.trim();
  if (!summary || !input.startsAt) return { ok: false, message: "Title is required." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save an event." };
  const id = input.id || crypto.randomUUID();
  const reminders =
    input.remindMinutes == null || input.remindMinutes < 0 ? [] : [{ method: "popup", minutes: input.remindMinutes }];
  const row = {
    id,
    user_id: me,
    summary,
    description: (input.description ?? "").trim(),
    location: (input.location ?? "").trim(),
    event_type: (input.eventType ?? "Appointment").trim() || "Appointment",
    icon: (input.icon ?? "").trim(),
    color: "",
    all_day: input.allDay,
    starts_at: input.startsAt,
    ends_at: input.allDay ? null : input.endsAt || null,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    rrule: input.rrule ?? "",
    reminders,
    source: "app",
    external_id: "",
    deleted_at: null,
  };
  const upserted = await db.from("calendar_events").upsert(row);
  if (upserted.error) return failed(upserted.error, "Couldn't add that event.");
  const cleared = await db.from("calendar_event_links").delete().eq("event_id", id);
  if (cleared.error) return failed(cleared.error, "Couldn't update who this event is for.");
  const links: Record<string, unknown>[] = [];
  for (const petId of input.petIds ?? []) {
    if (petId) links.push({ event_id: id, entity_type: "pet", entity_id: petId, entity_key: petId });
  }
  for (const locationId of input.locationIds ?? []) {
    if (locationId) links.push({ event_id: id, entity_type: "location", entity_id: locationId, entity_key: "" });
  }
  if (links.length) {
    const linked = await db.from("calendar_event_links").insert(links);
    if (linked.error) return failed(linked.error, "The event was saved, but it was not tied to those pets or Places.");
  }
  return { ok: true };
}

export async function deleteEvent(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That event isn't here." };
  const db = getSupabase();
  const links = await db.from("calendar_event_links").delete().eq("event_id", id);
  if (links.error) return failed(links.error, "Couldn't delete that event.");
  const { error } = await db.from("calendar_events").delete().eq("id", id);
  if (error) return failed(error, "Couldn't delete that event.");
  return { ok: true };
}

const HEALTH_KINDS = ["vaccine", "vet_visit", "test", "procedure"] as const;

export async function saveHealthRecord(input: {
  petId: string;
  kind: string;
  title: string;
  givenOn: string;
  nextDue?: string;
  vetName?: string;
  note?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const kind = input.kind.trim();
  const title = input.title.trim();
  const givenOn = input.givenOn.trim();
  if (!input.petId || !HEALTH_KINDS.includes(kind as (typeof HEALTH_KINDS)[number])) {
    return { ok: false, message: "Choose vaccine, vet visit, test, or procedure." };
  }
  if (!title || title.length > 200) return { ok: false, message: "A health record needs a title under 200 characters." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(givenOn)) return { ok: false, message: "Choose the day it was given." };
  const nextDue = input.nextDue?.trim() ?? "";
  if (nextDue && !/^\d{4}-\d{2}-\d{2}$/.test(nextDue)) return { ok: false, message: "The next due day isn't a date." };
  const note = (input.note ?? "").trim();
  if (note.length > 2000) return { ok: false, message: "The note is too long." };
  const vet = (input.vetName ?? "").trim();
  if (vet.length > 200) return { ok: false, message: "The vet name is too long." };
  const { error } = await getSupabase()
    .from("pet_health_records")
    .insert({
      id: crypto.randomUUID(),
      pet_id: input.petId,
      kind,
      title,
      given_on: givenOn,
      next_due: nextDue || null,
      vet_name: vet,
      note,
    })
    .select("id")
    .maybeSingle();
  if (error) return failed(error, "Couldn't save that health record.");
  return { ok: true };
}

export async function savePetNote(petId: string, body: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const text = body.trim();
  if (!petId || !text || text.length > 4000) return { ok: false, message: "A note needs some text, under 4000 characters." };
  const db = getSupabase();
  const session = await db.auth.getUser();
  const me = session.data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save a note." };
  const id = crypto.randomUUID();
  const note = await db.from("notes").insert({ id, user_id: me, name: "Note", body: text }).select("id").maybeSingle();
  if (note.error || !note.data) return failed(note.error, "Couldn't save that note.");
  const link = await db.from("note_links").insert({
    note_id: id,
    entity_type: "animal",
    entity_id: petId,
    entity_key: petId,
  });
  if (link.error) {
    await db.from("notes").delete().eq("id", id);
    return failed(link.error, "The note was not tied to that animal.");
  }
  return { ok: true };
}

/** CloudMessages.patch / markRead. Recipient stamp only, never a delete of the row. */
export async function stampMessage(
  id: string,
  stamp: "read" | "archive" | "restore" | "handled" | "undo-handled" | "delete",
): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That message isn't here." };
  const me = (await getSupabase().auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to update a message." };
  const now = new Date().toISOString();
  const row =
    stamp === "read"
      ? { read_at: now }
      : stamp === "archive"
        ? { archived_at: now }
        : stamp === "restore"
          ? { archived_at: null, handled_at: null }
          : stamp === "handled"
            ? { handled_at: now }
            : stamp === "undo-handled"
              ? { handled_at: null }
              : { deleted_at: now };
  const { error } = await getSupabase().from("messages").update(row).eq("id", id).eq("recipient_id", me);
  if (error) return failed(error, "Couldn't update that message.");
  return { ok: true };
}

export async function markMessageRead(id: string): Promise<WriteResult> {
  return stampMessage(id, "read");
}

export async function sendMessage(to: string, body: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const text = body.trim();
  if (!to || !text || text.length > 4000) return { ok: false, message: "A message needs a person and a note under 4000 characters." };
  const { error } = await getSupabase().rpc("message_send", { p_to: to, p_body: text });
  if (error) return failed(error, "Couldn't send that message.");
  return { ok: true };
}

const BREEDING_STATUS = new Set(["possible", "confirmed", "lost", "delivered"]);
const BREEDING_METHODS = new Set(["natural", "ai", "unknown"]);

export type BreedingPatch = {
  status?: string;
  method?: string;
  due_start?: string | null;
  due_end?: string | null;
  due_manual?: boolean;
  bred_start?: string | null;
  bred_end?: string | null;
  sire_pet_id?: string | null;
  sire_name?: string | null;
  notes?: string | null;
  outcome_date?: string | null;
  offspring_count?: number | null;
  closed_on?: string | null;
  confirmed_on?: string | null;
  took?: string | null;
};

function dateOrNull(value: string | null | undefined): string | null {
  const text = (value ?? "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

/** CloudBreedings.upsert columns. There is no due_on or bred_on. */
export async function saveBreeding(id: string, patch: BreedingPatch): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const row: Record<string, unknown> = {};
  if (patch.status) {
    const status = patch.status.trim().toLowerCase();
    if (!BREEDING_STATUS.has(status)) return { ok: false, message: "That status isn't one the app uses." };
    row.status = status;
  }
  if (patch.method) {
    const method = patch.method.trim().toLowerCase();
    if (!BREEDING_METHODS.has(method)) return { ok: false, message: "That method isn't one the app uses." };
    row.method = method;
  }
  if (patch.due_start !== undefined) row.due_start = dateOrNull(patch.due_start);
  if (patch.due_end !== undefined) row.due_end = dateOrNull(patch.due_end);
  if (patch.due_manual !== undefined) row.due_manual = patch.due_manual;
  if (patch.bred_start !== undefined) row.bred_start = dateOrNull(patch.bred_start);
  if (patch.bred_end !== undefined) row.bred_end = dateOrNull(patch.bred_end);
  if (patch.sire_pet_id !== undefined) row.sire_pet_id = patch.sire_pet_id || null;
  if (patch.sire_name !== undefined) row.sire_name = (patch.sire_name ?? "").trim() || null;
  if (patch.notes !== undefined) row.notes = (patch.notes ?? "").trim().slice(0, 500);
  if (patch.outcome_date !== undefined) row.outcome_date = dateOrNull(patch.outcome_date);
  if (patch.offspring_count !== undefined) row.offspring_count = patch.offspring_count;
  if (patch.closed_on !== undefined) row.closed_on = dateOrNull(patch.closed_on);
  if (patch.confirmed_on !== undefined) row.confirmed_on = dateOrNull(patch.confirmed_on);
  if (patch.took !== undefined) {
    const took = (patch.took ?? "").trim().toLowerCase();
    row.took = took === "yes" || took === "no" ? took : null;
  }
  if (!id || Object.keys(row).length === 0) return { ok: false, message: "Nothing to save on that breeding." };
  const { error } = await getSupabase().from("pet_breedings").update(row).eq("id", id);
  if (error) return failed(error, "Couldn't update that breeding.");
  return { ok: true };
}

/** CloudBreedings.upsert for a new row. Single mother + father stays free. */
export async function insertBreeding(input: {
  femalePetId: string;
  femaleName: string;
  sirePetId?: string;
  sireName?: string;
  method: string;
  bredStart: string;
  bredEnd?: string;
  dueStart?: string;
  dueEnd?: string;
  dueManual?: boolean;
  notes?: string;
  batchId?: string;
  batchLabel?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.femalePetId) return { ok: false, message: "Choose the female." };
  if (!dateOrNull(input.bredStart)) return { ok: false, message: "A breeding needs a bred date." };
  const method = input.method.trim().toLowerCase();
  if (!BREEDING_METHODS.has(method)) return { ok: false, message: "That method isn't one the app uses." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to log a breeding." };
  const dueStart = dateOrNull(input.dueStart);
  const dueEnd = dateOrNull(input.dueEnd);
  const { error } = await db.from("pet_breedings").insert({
    id: crypto.randomUUID(),
    user_id: me,
    female_pet_id: input.femalePetId,
    female_name: input.femaleName.trim(),
    sire_pet_id: input.sirePetId || null,
    sire_name: (input.sireName ?? "").trim() || null,
    method,
    bred_start: dateOrNull(input.bredStart),
    bred_end: dateOrNull(input.bredEnd),
    status: "possible",
    due_start: dueStart,
    due_end: dueEnd,
    due_manual: Boolean(input.dueManual || dueStart),
    notes: (input.notes ?? "").trim().slice(0, 500),
    batch_id: input.batchId || null,
    batch_label: (input.batchLabel ?? "").trim() || null,
  });
  if (error) return failed(error, "Couldn't save that breeding.");
  return { ok: true };
}

export async function closeBreeding(id: string, closedOn: string): Promise<WriteResult> {
  return saveBreeding(id, { closed_on: closedOn });
}

export async function reopenBreeding(id: string): Promise<WriteResult> {
  return saveBreeding(id, { closed_on: null });
}

const CHECK_METHODS = new Set(["ultrasound", "palpation", "blood", "milk", "xray", "observed", "other"]);
const CHECK_RESULTS = new Set(["pregnant", "open", "recheck"]);

/** CloudPregChecks.upsert. Needs Stork Watch on the server. */
export async function savePregCheck(input: {
  breedingId: string;
  petId?: string;
  checkedOn: string;
  method: string;
  result: string;
  daysPregnant?: number;
  countSeen?: number;
  recheckOn?: string;
  tookBreedingId?: string;
  vet?: string;
  notes?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.breedingId) return { ok: false, message: "That breeding isn't here." };
  if (!dateOrNull(input.checkedOn)) return { ok: false, message: "Choose the day she was checked." };
  const method = input.method.trim().toLowerCase();
  const result = input.result.trim().toLowerCase();
  if (!CHECK_METHODS.has(method)) return { ok: false, message: "Choose how she was checked." };
  if (!CHECK_RESULTS.has(result)) return { ok: false, message: "Tap a result." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save a check." };
  const { error } = await db.from("pet_preg_checks").insert({
    id: crypto.randomUUID(),
    user_id: me,
    breeding_id: input.breedingId,
    pet_id: input.petId || null,
    checked_on: dateOrNull(input.checkedOn),
    method,
    result,
    days_pregnant: input.daysPregnant && input.daysPregnant > 0 ? input.daysPregnant : null,
    count_seen: input.countSeen && input.countSeen > 0 ? input.countSeen : null,
    recheck_on: dateOrNull(input.recheckOn),
    took_breeding_id: input.tookBreedingId || null,
    vet: (input.vet ?? "").trim().slice(0, 200) || null,
    notes: (input.notes ?? "").trim().slice(0, 4000) || null,
  });
  if (error) return failed(error, "Couldn't save that check.");
  return { ok: true };
}

/** CloudBreedings soft-deletes pet_breedings.deleted_at. Not a hard delete. */
export async function deleteBreeding(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That breeding isn't here." };
  const now = new Date().toISOString();
  const { error } = await getSupabase().from("pet_breedings").update({ deleted_at: now, updated_at: now }).eq("id", id);
  if (error) return failed(error, "Couldn't delete that breeding.");
  return { ok: true };
}

/** BreedingRepository.deleteCheck: soft-delete pet_preg_checks.deleted_at. */
export async function deletePregCheck(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!id) return { ok: false, message: "That check isn't here." };
  const now = new Date().toISOString();
  const { error } = await getSupabase().from("pet_preg_checks").update({ deleted_at: now, updated_at: now }).eq("id", id);
  if (error) return failed(error, "Couldn't delete that check.");
  return { ok: true };
}

export async function saveBreedingNote(breedingId: string, body: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const text = body.trim();
  if (!breedingId || !text || text.length > 4000) return { ok: false, message: "Type a note." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save a note." };
  const id = crypto.randomUUID();
  const note = await db.from("notes").insert({ id, user_id: me, name: "Pregnancy note", body: text }).select("id").maybeSingle();
  if (note.error || !note.data) return failed(note.error, "Couldn't save that note.");
  const link = await db.from("note_links").insert({
    note_id: id,
    entity_type: "breeding",
    entity_id: breedingId,
    entity_key: breedingId,
  });
  if (link.error) {
    await db.from("notes").delete().eq("id", id);
    return failed(link.error, "The note was not tied to that pregnancy.");
  }
  return { ok: true };
}

export async function saveBreedingAppointment(input: {
  breedingId: string;
  femalePetId?: string;
  summary: string;
  startsAt: string;
  allDay: boolean;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const summary = input.summary.trim();
  if (!input.breedingId || !summary || !input.startsAt) return { ok: false, message: "Tap what it is, or type a name." };
  const db = getSupabase();
  const inserted = await db
    .from("calendar_events")
    .insert({
      summary,
      starts_at: input.startsAt,
      all_day: input.allDay,
      event_type: "event",
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      location: "",
      description: "",
      source: "app",
    })
    .select("id")
    .single();
  if (inserted.error || !inserted.data) return failed(inserted.error, "Couldn't save that appointment.");
  const links = [{ event_id: inserted.data.id, entity_type: "breeding", entity_id: input.breedingId, entity_key: input.breedingId }];
  if (input.femalePetId) {
    links.push({ event_id: inserted.data.id, entity_type: "pet", entity_id: input.femalePetId, entity_key: input.femalePetId });
  }
  const linked = await db.from("calendar_event_links").insert(links);
  if (linked.error) return failed(linked.error, "The appointment was saved, but it was not tied to that pregnancy.");
  return { ok: true };
}

/** CloudFeedback.insert: id, user_id, kind, title, body, status open. */
export async function saveFeedback(input: { kind: string; title: string; body: string }): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) return { ok: false, message: "Feedback needs a title and details." };
  const me = (await getSupabase().auth.getUser()).data.user?.id;
  if (!me) return { ok: false, message: "Sign in to send feedback." };
  const kind = input.kind === "bug" ? "bug" : "suggestion";
  const { error } = await getSupabase().from("feedback").insert({
    id: crypto.randomUUID(),
    user_id: me,
    kind,
    title,
    body,
    status: "open",
  });
  if (error) return failed(error, "Couldn't send that feedback.");
  return { ok: true };
}

export async function saveContact(input: {
  id?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  nickname?: string;
  type?: string;
  relation: string;
  phones: ContactChannel[];
  emails: ContactChannel[];
  websites: ContactChannel[];
  addresses: ContactAddress[];
  birthday?: string;
  company: string;
  notes: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim() || [input.firstName, input.lastName].filter(Boolean).join(" ").trim();
  if (!name) return { ok: false, message: "A contact needs a name." };
  const phones = writeChannels(input.phones);
  const emails = writeChannels(input.emails);
  const websites = writeChannels(input.websites);
  const addresses = writeAddresses(input.addresses);
  const row = {
    name,
    first_name: input.firstName?.trim() || null,
    last_name: input.lastName?.trim() || null,
    nickname: input.nickname?.trim() || null,
    type: input.type?.trim() || null,
    relation: input.relation.trim(),
    phone: firstChannel(input.phones),
    email: firstChannel(input.emails),
    address: firstAddress(input.addresses),
    phones,
    emails,
    addresses,
    websites,
    birthday: input.birthday?.trim() || null,
    company: input.company.trim(),
    notes: input.notes.trim(),
  };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save a contact." };
  const result = input.id
    ? await db.from("contacts").update(row).eq("id", input.id).eq("user_id", me)
    : await db.from("contacts").insert({ ...row, user_id: me });
  if (result.error) return failed(result.error, "Couldn't save that contact.");
  return { ok: true };
}

export async function deleteContact(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const me = (await getSupabase().auth.getUser()).data.user?.id ?? "";
  if (!me || !id) return { ok: false, message: "That contact isn't here." };
  const { error } = await getSupabase().from("contacts").delete().eq("id", id).eq("user_id", me);
  if (error) return failed(error, "Couldn't delete that contact.");
  return { ok: true };
}

export async function sendConnectRequest(accountId: string, note: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!accountId.trim()) return { ok: false, message: "A connect request needs their account." };
  const { error } = await getSupabase().rpc("connect_request_send", { p_account_id: accountId.trim(), p_note: note.trim() });
  if (error) return failed(error, "Couldn't send that request.");
  return { ok: true };
}

export async function respondConnectRequest(id: string, accept: boolean): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("connect_request_respond", { p_id: id, p_accept: accept });
  if (error) return failed(error, accept ? "Couldn't accept that request." : "Couldn't decline that request.");
  return { ok: true };
}

export async function cancelConnectRequest(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("connect_request_cancel", { p_id: id });
  if (error) return failed(error, "Couldn't cancel that request.");
  return { ok: true };
}

export async function respondGift(giftId: string, accept: boolean): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc(accept ? "gift_accept" : "gift_decline", { p_gift_id: giftId });
  if (error) return failed(error, accept ? "Couldn't accept that gift." : "Couldn't decline that gift.");
  return { ok: true };
}

/** CloudTransferAccept.invokeBatch after confirm info and the accept gate. */
export async function acceptTransfer(batchId: string, destLocationId?: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!batchId || !destLocationId) return { ok: false, message: "Choose the Place that will welcome them home." };
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to welcome them home." };
  const info = await db.rpc("transfer_confirm_info", { p_batch_id: batchId });
  if (info.error) return failed(info.error, "Couldn't preview that transfer.");
  const gate = await db.rpc("transfer_batch_accept_gate", transferAcceptGateArgs(batchId, me, destLocationId));
  if (gate.error) return failed(gate.error, "That transfer can't be accepted yet.");
  const { error } = await db.functions.invoke("transfer-accept", { body: transferAcceptBody(batchId, destLocationId) });
  if (error) return failed(error, "Couldn't accept that transfer.");
  return { ok: true };
}

export async function declineTransfer(batchId: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("transfer_batch_decline", { p_batch_id: batchId });
  if (error) return failed(error, "Couldn't decline that transfer.");
  return { ok: true };
}

/** CloudProfiles.saveDisplayName: profiles.update display_name where id = me. */
export async function saveDisplayName(name: string): Promise<WriteResult> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 60) return { ok: false, message: "A name needs 1 to 60 characters." };
  if (/^[0-9a-f-]{32,}$/i.test(trimmed)) return { ok: false, message: "That doesn't look like a name." };
  return updateMyProfile({ display_name: trimmed });
}

/** CloudProfiles.saveMyContact. Member number, plan, and staff flags stay off this write. */
export async function saveMyContact(input: {
  firstName: string;
  lastName: string;
  nickname: string;
  phones: { label: string; value: string }[];
  emails: { label: string; value: string }[];
  addresses: Record<string, unknown>[];
  websites: { label: string; value: string }[];
}): Promise<WriteResult> {
  return updateMyProfile({
    first_name: clip80(input.firstName),
    last_name: clip80(input.lastName),
    nickname: clip80(input.nickname),
    phones: input.phones,
    emails: input.emails,
    addresses: input.addresses,
    websites: input.websites,
  });
}

/** CloudProfiles.saveAvatarPath after the avatars bucket upload. Path is {user id}/avatar.jpg. */
export async function saveAccountPhoto(file: Blob): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save your account." };
  const path = `${me}/avatar.jpg`;
  const uploaded = await db.storage.from("avatars").upload(path, file, { contentType: "image/jpeg", upsert: true });
  if (uploaded.error) return failed(uploaded.error, "Couldn't save that photo.");
  return updateMyProfile({ avatar_path: path });
}

/** CloudSeats.call("family_delete_check") then CloudAccountDelete.delete. */
export type AccountDeleteClient = {
  rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
  functions: {
    invoke: (name: string, options: { body: { confirm: string } }) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
  };
};

/**
 * DeleteAccountFragment.confirm: typed text must be DeleteConfirm.WORD ("DELETE").
 * family_delete_check is CloudSeats.call("family_delete_check", "{}") (DeleteAccountFragment.familyBlock).
 * The delete itself is POST functions/v1/account-delete with body {confirm:"DELETE"}
 * (CloudAccountDelete.body and CloudAccountDelete.functionUrl).
 */
export async function deleteMyAccount(typed: string, client?: AccountDeleteClient): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (typed !== "DELETE") return { ok: false, message: "Type DELETE to confirm." };
  const db = client ?? getSupabase();
  const check = await db.rpc("family_delete_check", {});
  if (!check.error) {
    const block = familyDeleteBlock(check.data);
    if (block.split) return { ok: false, message: "Leave the family and choose what stays and what goes first." };
    if (block.members > 0) return { ok: false, message: "People are still in this family. They have to leave before this account can be deleted." };
  }
  const deleted = await db.functions.invoke("account-delete", { body: { confirm: "DELETE" } });
  const code = deleteErrorCode(deleted.data) || deleteErrorCode(deleted.error);
  if (code === "family_has_members") return { ok: false, message: "People are still in this family. They have to leave before this account can be deleted." };
  if (code === "family_split_needed") return { ok: false, message: "Leave the family and choose what stays and what goes first." };
  if (deleted.error || code) return failed(deleted.error, "Couldn't delete this account.");
  const status = deleted.data && typeof deleted.data === "object" ? (deleted.data as { status?: unknown }).status : "";
  if (status && status !== "deleted") return { ok: false, message: "Couldn't delete this account." };
  return { ok: true };
}

function deleteErrorCode(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  const row = raw as { error?: unknown; code?: unknown; message?: unknown };
  for (const value of [row.error, row.code, row.message]) {
    if (value === "family_has_members" || value === "family_split_needed" || value === "confirm_required" || value === "unauthorized") return value;
  }
  return "";
}

async function updateMyProfile(row: Record<string, unknown>): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to save your account." };
  const { error } = await db.from("profiles").update(row).eq("id", me);
  if (error) return failed(error, "Couldn't save your account.");
  return { ok: true };
}

function clip80(value: string): string {
  const text = value.trim();
  return text.length <= 80 ? text : text.slice(0, 80);
}

/** DeleteAccountFragment.FamilyBlock.parse. A failed check does not block. */
export function familyDeleteBlock(raw: unknown): { members: number; split: boolean } {
  const row = raw && typeof raw === "object" ? (raw as { blocked?: unknown; reason?: unknown; members?: unknown }) : {};
  if (row.blocked !== true) return { members: 0, split: false };
  if (row.reason === "family_split_needed") return { members: 0, split: true };
  const members = typeof row.members === "number" ? row.members : 1;
  return { members: Math.max(1, members), split: false };
}

/** CloudTransferBatches.create. Called only after the send confirm popup. */
export async function createTransfer(input: TransferCreateInput): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const problem = transferCreateReady(input);
  if (problem) return { ok: false, message: problem };
  const { error } = await getSupabase().rpc("transfer_batch_create", transferCreateArgs(input));
  if (error) return failed(error, "Couldn't send that rehome.");
  return { ok: true };
}

export async function inviteGalleryViewer(email: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!email.trim().includes("@")) return { ok: false, message: "Enter an email address." };
  const { error } = await getSupabase().rpc("shared_gallery_invite", sharedInviteArgs(email));
  if (error) return failed(error, "Couldn't invite that person.");
  return { ok: true };
}

export async function unshareGalleryPhotos(photoIds: string[]): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("shared_gallery_set_shared", sharedSetArgs(photoIds, false));
  if (error) return failed(error, "Couldn't stop sharing that photo.");
  return { ok: true };
}

export async function removeGalleryViewer(viewerId: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("shared_gallery_remove_viewer", { p_viewer_id: viewerId });
  if (error) return failed(error, "Couldn't remove that viewer.");
  return { ok: true };
}

export async function saveGalleryAutoShare(on: boolean): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const db = getSupabase();
  const me = (await db.auth.getUser()).data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to change sharing." };
  const { error } = await db.from("shared_gallery_settings").upsert({ owner_id: me, auto_share_new_photos: on });
  if (error) return failed(error, "Couldn't save that setting.");
  return { ok: true };
}

export async function cancelTransfer(batchId: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("transfer_batch_cancel", { p_batch_id: batchId });
  if (error) return failed(error, "Couldn't cancel that transfer.");
  return { ok: true };
}
