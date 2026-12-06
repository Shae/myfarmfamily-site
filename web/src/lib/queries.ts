import { readPreview, previewEvents, previewHealth, previewHousehold, previewLogs, previewPets, previewPlaces, previewAreas, previewPlan, previewPlans, previewPowers, previewProfile } from "./preview";
import { familyMainPlaceId } from "./add-pet";
import { emptyMine, parseKeysMine, type KeyMine } from "./key-session";
import { ensureFreshSession } from "./auth-ready";
import { getSupabase, readDb } from "./supabase";
import { zonedParts, zonedTimeToUtc } from "./time";
import type {
  CalendarEventRow,
  CarePlanRow,
  FamilyPowers,
  HealthRow,
  Household,
  PetLogRow,
  PetRow,
  PlaceName,
  PlanStatus,
  ProfileRow,
} from "./types";

const PET_COLUMNS =
  "id,name,kind,type,animal_type_id,species_id,common_name,scientific_name,breed,sex,birthday,weight,head_count,status,archived,deceased,photo_thumb_path,photo_display_path,location_id,area_id,is_stub,is_epet,server_purged_at,merged_into,animal_group,profile_fields,care_facts,pet_code,owner_name,owner_user_id,owner_is_family,user_id,created_at,payload";

function asRow<T>(data: unknown): T {
  return data as T;
}

function fail(error: { message?: string } | null, fallback: string): never {
  const message = error?.message ?? "";
  if (/jwt|not signed|auth/i.test(message)) {
    throw new Error("Your sign-in expired. Sign in again.");
  }
  throw new Error(fallback);
}

export async function loadSessionUserId(): Promise<string | null> {
  if (readPreview()) return previewProfile(readPreview()!).id;
  const { data, error } = await readDb().auth.getSession();
  if (error) return null;
  return data.session?.user.id ?? null;
}

export async function loadProfile(userId: string): Promise<ProfileRow> {
  const preview = readPreview();
  if (preview) return previewProfile(preview);
  const { data, error } = await readDb()
    .from("profiles")
    .select("id,display_name,first_name,last_name,nickname,avatar_path,is_child,is_staff,age_confirmed_at,plan,member_number,job_title,company,birthday,phones,emails,addresses,websites")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) fail(error, "Couldn't load your profile.");
  return asRow<ProfileRow>(data);
}

export async function loadHousehold(): Promise<Household> {
  const preview = readPreview();
  if (preview) return previewHousehold(preview);
  const session = await ensureFreshSession(getSupabase().auth);
  if (!session?.access_token) fail({ message: "not signed" }, "Couldn't load your plan.");
  const { data, error } = await readDb().rpc("household_get");
  if (error || !data) fail(error, "Couldn't load your plan.");
  return asRow<Household>(data);
}

/** family_main_place(): the family's main Place id, or empty outside a family. */
export async function loadFamilyMainPlace(): Promise<string> {
  if (readPreview()) return "";
  const { data, error } = await getSupabase().rpc("family_main_place");
  if (error) return "";
  return familyMainPlaceId(data);
}

/** stall_pool(): pooled capacity and how many stalls the rest of the family is using. */
export async function loadStallPool(): Promise<{ pooled: boolean; capacity: number; others: number; occupied: number | null } | null> {
  if (readPreview()) return null;
  const { data, error } = await getSupabase().rpc("stall_pool");
  if (error || !data || typeof data !== "object") return null;
  const row = data as { pooled?: boolean; capacity?: number; others?: number; occupied?: number };
  const occupied = Number(row.occupied);
  return {
    pooled: row.pooled === true,
    capacity: Math.max(0, Number(row.capacity) || 0),
    others: Math.max(0, Number(row.others) || 0),
    occupied: Number.isFinite(occupied) ? Math.max(0, occupied) : null,
  };
}

export async function loadPlan(): Promise<PlanStatus> {
  const preview = readPreview();
  if (preview) return previewPlan(preview);
  const { data, error } = await readDb().rpc("plan_status");
  if (error || !data) fail(error, "Couldn't load your plan.");
  return asRow<PlanStatus>(data);
}

export async function loadPowers(): Promise<FamilyPowers> {
  const preview = readPreview();
  if (preview) return previewPowers();
  const { data, error } = await readDb().rpc("family_powers");
  if (error || !data) fail(error, "Couldn't load your family access.");
  return asRow<FamilyPowers>(data);
}

export async function loadKeysMine(): Promise<KeyMine> {
  if (readPreview()) return emptyMine();
  const { data, error } = await readDb().rpc("keys_mine");
  if (error || data == null) return emptyMine();
  return parseKeysMine(data);
}

export async function loadPets(): Promise<PetRow[]> {
  if (readPreview()) return previewPets();
  const { data, error } = await readDb()
    .from("pets")
    .select(PET_COLUMNS)
    .order("name", { ascending: true })
    .limit(1000);
  if (error) fail(error, "Couldn't load your animals.");
  return asRow<PetRow[]>(data ?? []);
}

export type PetAccessGrantRow = {
  id: string;
  owner_id: string | null;
  grantee_user_id: string | null;
  status: string | null;
  preset: string | null;
  scopes: unknown;
  pet_ids: string[] | null;
  starts_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
};

/** Incoming and outgoing pet access. RLS lets the owner or the grantee read the row. */
export async function loadPetAccessGrants(): Promise<PetAccessGrantRow[]> {
  if (readPreview()) {
    return [
      {
        id: "grant-clover",
        owner_id: "00000000-0000-4000-8000-000000000001",
        grantee_user_id: "00000000-0000-4000-8000-000000000099",
        status: "active",
        preset: "sitter",
        scopes: { "meds.view": true },
        pet_ids: ["11111111-1111-4111-8111-111111111111"],
        starts_at: "2026-01-01T00:00:00.000Z",
        expires_at: null,
        revoked_at: null,
      },
    ];
  }
  const { data, error } = await readDb()
    .from("pet_access_grants")
    .select("id,owner_id,grantee_user_id,status,preset,scopes,pet_ids,starts_at,expires_at,revoked_at")
    .is("revoked_at", null)
    .limit(500);
  if (error || !data) return [];
  return asRow<PetAccessGrantRow[]>(data);
}

export async function loadTagIndex(): Promise<{ tags: { id: string; name: string }[]; byPet: Record<string, string[]> }> {
  if (readPreview()) return { tags: [], byPet: {} };
  const [tags, links] = await Promise.all([
    readDb().from("tags").select("id,name").limit(500),
    readDb().from("pet_tags").select("pet_id,tag_id").limit(2000),
  ]);
  if (tags.error || links.error) return { tags: [], byPet: {} };
  const byPet: Record<string, string[]> = {};
  for (const row of asRow<{ pet_id?: string; tag_id?: string }[]>(links.data ?? [])) {
    const petId = row.pet_id ? String(row.pet_id) : "";
    const tagId = row.tag_id ? String(row.tag_id) : "";
    if (!petId || !tagId) continue;
    byPet[petId] = [...(byPet[petId] ?? []), tagId];
  }
  return {
    tags: asRow<{ id: string; name: string }[]>(tags.data ?? []).map((row) => ({ id: String(row.id), name: String(row.name ?? "") })),
    byPet,
  };
}

/** pet_shares rows for the signed-in user. Role and preset, not pets.cloud_share_role. */
export async function loadMyPetShares(): Promise<Array<{ pet_id: string; role: string | null; preset: string | null; share_meds: boolean | null }>> {
  if (readPreview()) return [];
  const { data, error } = await readDb().from("pet_shares").select("pet_id,role,preset,share_meds").limit(1000);
  if (error || !data) return [];
  return asRow<Array<{ pet_id: string; role: string | null; preset: string | null; share_meds: boolean | null }>>(data);
}

export async function loadPet(id: string): Promise<PetRow | null> {
  if (readPreview()) return previewPets().find((pet) => pet.id === id) ?? null;
  const { data, error } = await readDb().from("pets").select(PET_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail(error, "Couldn't load that animal.");
  return asRow<PetRow | null>(data);
}

export async function loadCarePlans(): Promise<CarePlanRow[]> {
  if (readPreview()) return previewPlans();
  const { data, error } = await readDb()
    .from("care_plans")
    .select(
      "id,pet_id,kind,title,dosage,hour,minute,repeat,repeat_interval,weekdays,until_at,calendar_on,created_at,window_start,window_end,icon,color,times_per_period,timed,if_missed,after_unit,first_due,area_id,planting_id,assignee_id,assignee_kid_key_id,harvest_item_id,harvest_qty,notify_on,batch_id,batch_label,medication_id,user_id",
    )
    .order("title", { ascending: true })
    .limit(1000);
  if (error) fail(error, "Couldn't load care schedules.");
  return asRow<CarePlanRow[]>(data ?? []);
}

export async function loadEventLinks(): Promise<{ eventId: string; type: string; key: string }[]> {
  if (readPreview()) return [];
  const { data, error } = await readDb()
    .from("calendar_event_links")
    .select("event_id,entity_type,entity_key,entity_id")
    .limit(2000);
  if (error) return [];
  return asRow<Array<{ event_id: string; entity_type: string; entity_key: string | null; entity_id: string | null }>>(data ?? []).map((row) => ({
    eventId: String(row.event_id),
    type: String(row.entity_type),
    key: String(row.entity_id || row.entity_key || ""),
  }));
}

export async function loadEvents(): Promise<CalendarEventRow[]> {
  if (readPreview()) return previewEvents();
  const { data, error } = await readDb()
    .from("calendar_events")
    .select("id,summary,description,location,event_type,icon,color,all_day,starts_at,ends_at,time_zone,rrule,reminders,deleted_at")
    .is("deleted_at", null)
    .order("starts_at", { ascending: true })
    .limit(1000);
  if (error) fail(error, "Couldn't load calendar events.");
  return asRow<CalendarEventRow[]>(data ?? []);
}

export async function loadLogs(petId: string): Promise<PetLogRow[]> {
  if (readPreview()) return previewLogs(petId);
  const { data, error } = await readDb()
    .from("pet_logs")
    .select("id,pet_id,kind,body,happened_at,deleted_at,data,review_status,author_user_id")
    .eq("pet_id", petId)
    .is("deleted_at", null)
    .order("happened_at", { ascending: false })
    .limit(400);
  if (error) fail(error, "Couldn't load the activity.");
  const rows = asRow<PetLogRow[]>(data ?? []);
  const authorIds = [...new Set(rows.map((row) => row.author_user_id).filter((id): id is string => Boolean(id)))];
  if (authorIds.length === 0) return rows;
  const names = await readDb().from("profiles").select("id,display_name,nickname").in("id", authorIds);
  const byId = new Map<string, string>();
  for (const row of asRow<Array<{ id: string; display_name?: string | null; nickname?: string | null }>>(names.data ?? [])) {
    const name = String(row.nickname || row.display_name || "").trim();
    if (name) byId.set(String(row.id), name);
  }
  return rows.map((row) => ({ ...row, author: byId.get(String(row.author_user_id ?? "")) ?? null }));
}

/** Today's care logs, so circle checks can show done and undo the same row. */
export async function loadTodayLogMarks(): Promise<{ id: string; planId: string | null }[]> {
  if (readPreview()) return [];
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = zonedParts(new Date(), zone);
  const start = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, zone);
  const end = new Date(start.getTime() + 86_400_000);
  const { data } = await readDb()
    .from("pet_logs")
    .select("id,happened_at,data")
    .is("deleted_at", null)
    .gte("happened_at", start.toISOString())
    .lt("happened_at", end.toISOString())
    .limit(400);
  return asRow<{ id: string; data: { plan_id?: string } | null }[]>(data ?? []).map((row) => ({
    id: String(row.id),
    planId: row.data?.plan_id ? String(row.data.plan_id) : null,
  }));
}

export async function loadHealth(petId: string): Promise<HealthRow[]> {
  if (readPreview()) return previewHealth(petId);
  const { data, error } = await readDb()
    .from("pet_health_records")
    .select("id,pet_id,kind,title,given_on,next_due,product,lot,vet_name,result,note,deleted_at")
    .eq("pet_id", petId)
    .is("deleted_at", null)
    .order("given_on", { ascending: false })
    .limit(40);
  if (error) fail(error, "Couldn't load health records.");
  return asRow<HealthRow[]>(data ?? []);
}

export async function loadPlaceNames(): Promise<{ places: PlaceName[]; areas: PlaceName[] }> {
  if (readPreview()) return { places: previewPlaces(), areas: previewAreas() };
  const [places, areas] = await Promise.all([
    readDb().from("locations").select("id,name,user_id").limit(500),
    readDb().from("areas").select("id,name,location_id").limit(500),
  ]);
  if (places.error) fail(places.error, "Couldn't load places.");
  if (areas.error) fail(areas.error, "Couldn't load areas.");
  return {
    places: asRow<Array<{ id: string; name: string; user_id?: string | null }>>(places.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      userId: row.user_id ?? null,
    })),
    areas: asRow<Array<{ id: string; name: string; location_id?: string | null }>>(areas.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      locationId: row.location_id ?? null,
    })),
  };
}

export type AnimalTypeOption = { typeId: string; label: string; group: string };
export type AnimalBreedOption = { breedId: string; label: string };

const PREVIEW_TYPES: AnimalTypeOption[] = [
  { typeId: "goat", label: "Goat", group: "mammal" },
  { typeId: "dog", label: "Dog", group: "mammal" },
  { typeId: "chicken", label: "Chicken", group: "bird" },
  { typeId: "cat", label: "Cat", group: "mammal" },
];

/** animal_types catalog. Hidden rows stay out of the picker. */
export async function loadAnimalTypes(): Promise<AnimalTypeOption[]> {
  if (readPreview()) return PREVIEW_TYPES;
  const { data, error } = await readDb()
    .from("animal_types")
    .select("type_id,label,group_key,hidden,sort")
    .eq("hidden", false)
    .order("sort", { ascending: true })
    .limit(800);
  if (error || !data) return [];
  return asRow<Array<{ type_id?: string; label?: string; group_key?: string }>>(data)
    .map((row) => ({
      typeId: String(row.type_id ?? ""),
      label: String(row.label ?? ""),
      group: String(row.group_key ?? ""),
    }))
    .filter((row) => row.typeId && row.label);
}

/** animal_breeds for one type. Hidden picker rows stay out. */
export async function loadAnimalBreeds(typeId: string): Promise<AnimalBreedOption[]> {
  const id = typeId.trim();
  if (!id || readPreview()) return [];
  const { data, error } = await readDb()
    .from("animal_breeds")
    .select("breed_id,label,picker_hidden")
    .eq("type_id", id)
    .limit(400);
  if (error || !data) return [];
  return asRow<Array<{ breed_id?: string; label?: string; picker_hidden?: boolean }>>(data)
    .filter((row) => row.picker_hidden !== true)
    .map((row) => ({ breedId: String(row.breed_id ?? ""), label: String(row.label ?? "") }))
    .filter((row) => row.breedId && row.label)
    .sort((a, b) => a.label.localeCompare(b.label));
}
