import { bedTintIndex } from "./bed-tint";
import { buildDashboard, defaultLayout, type DashInput, type DashModel, type LogHit } from "./dashboard";
import { gardenAccess, parseToday, type TodayBoard } from "./dashboard-today";
import { factCacheKey, parseRandomFact, readCachedFact, writeCachedFact, type FactCacheStore, type FactDay } from "./fact-cache";
import { countMessageAlerts } from "./message-alerts";
import { loadEventsRing, loadUserPrefs } from "./prefs";
import { readStoreWallet } from "./store-wallet";
import { openSeatCounts } from "./today-board";
import {
  previewEvents,
  previewHousehold,
  previewPets,
  previewPlan,
  previewPlans,
  readPreview,
} from "./preview";
import { loadCarePlans, loadEvents, loadHousehold, loadMyPetShares, loadPets, loadPlaceNames, loadPlan, loadSessionUserId, loadStallPool } from "./queries";
import { loadShopping } from "./farm-records";
import { readDb } from "./supabase";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";
import { emptyMine, myFarm, parseKeysMine, type KeyMine } from "./key-session";

export async function loadDashboardModel(): Promise<DashModel> {
  return buildDashboard(await loadDashInput());
}

export async function loadDashInput(): Promise<DashInput> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const now = new Date();
  const preview = readPreview();
  if (preview && preview !== "phone" && preview !== "splash") {
    const household = previewHousehold(preview);
    const plan = previewPlan(preview);
    return {
      now,
      timeZone,
      family: household.effective_plan === "family",
      petSlots: plan.pet_slots,
      petUnlimited: plan.pet_unlimited,
      pets: [
        ...previewPets(),
        {
          ...previewPets()[0],
          id: "44444444-4444-4444-8444-444444444444",
          name: "Star",
          kind: "horse",
          type: "horse",
          common_name: "Horse",
          breed: null,
          animal_group: "mammal",
          location_id: null,
          area_id: null,
          owner_user_id: "00000000-0000-4000-8000-0000000000aa",
          owner_name: "Alex Rivera",
          profile_fields: {},
          care_facts: null,
          pet_code: null,
        },
      ],
      plans: previewPlans(),
      events: previewEvents(),
      logs: [{
        id: "log-hay",
        petId: "11111111-1111-4111-8111-111111111111",
        kind: "feed",
        body: "Morning hay",
        at: now.toISOString(),
        planId: null,
        action: "given",
        icon: "feed",
        author: "Jamie Rivers",
        authorUserId: "00000000-0000-4000-8000-000000000001",
      }],
      places: [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Home", userId: "00000000-0000-4000-8000-000000000001" }],
      areas: [{ id: "area-beds", locationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }],
      openKeys: openSeatCounts(true, { family: 2, vet: 1, sitter: 2, general: 3 }),
      plantings: [{ label: "Tomato", typeId: "tomato", stage: "growing", areaId: "area-beds" }],
      plantTypes: [{ id: "tomato", name: "Tomato", icon: "tomato" }],
      spentCents: 2400,
      salesCents: 1800,
      expenseRows: [{ cents: 2400, locationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }],
      saleRows: [{ cents: 1800, locationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }],
      supplyItems: 6,
      supplyLow: 1,
      supplyShopping: 5,
      supplyRows: [
        { locationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", low: true },
        ...Array.from({ length: 5 }, () => ({ locationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", low: false })),
      ],
      shoppingRows: Array.from({ length: 5 }, () => ({ locationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" })),
      suppliesKnown: true,
      storageUsed: household.storage?.bytes_used ?? null,
      storageCapacity: household.storage?.capacity_bytes ?? null,
      wallet: 12,
      fact: "Goats have rectangular pupils.",
      factTypeId: "goat",
      factGroup: "mammal",
      today: previewToday(),
      todayError: null,
      gardenUnlocked: true,
      userId: "00000000-0000-4000-8000-000000000001",
      keyMine: previewKeyMine(),
      layout: defaultLayout(),
      eventsRing: null,
    };
  }

  const parts = zonedParts(now, timeZone);
  const dayStart = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  const dayFrom = dayStart.toISOString();
  const dayTo = addCalendarDays(dayStart, 1, timeZone).toISOString();
  const monthStart = isoDay(parts.year, parts.month, 1);
  const nextMonth = parts.month === 12 ? 1 : parts.month + 1;
  const nextYear = parts.month === 12 ? parts.year + 1 : parts.year;
  const monthEnd = isoDay(nextYear, nextMonth, 1);
  const factDay = isoDay(parts.year, parts.month, parts.day);
  const db = readDb();
  const userId = await loadSessionUserId().catch(() => null);
  const [pets, plans, events, household, plan, places, logsRes, plantRes, expenseRes, salesRes, supplyRes, prefs, stall, wallet] =
    await Promise.all([
      loadPets(),
      loadCarePlans(),
      loadEvents(),
      loadHousehold(),
      loadPlan(),
      loadPlaceNames(),
      db
        .from("pet_logs")
        .select("id,pet_id,kind,body,happened_at,data,review_status,batch_id,batch_label,author_user_id")
        .is("deleted_at", null)
        .gte("happened_at", dayFrom)
        .lt("happened_at", dayTo)
        .limit(200),
      db.from("plantings").select("id,label,status,stage,plant_type_id,area_id,count_now,archived_at,removed_at").is("archived_at", null).is("removed_at", null).limit(500),
      userId
        ? db.from("pet_expenses").select("amount_cents,spent_on,pet_id,location_id,area_id").eq("owner_id", userId).is("deleted_at", null).gte("spent_on", monthStart).lt("spent_on", monthEnd).limit(500)
        : Promise.resolve({ data: [], error: null }),
      userId
        ? db.from("sales").select("amount_cents,sold_on,pet_id,location_id,area_id").eq("owner_id", userId).is("deleted_at", null).gte("sold_on", monthStart).lt("sold_on", monthEnd).limit(500)
        : Promise.resolve({ data: [], error: null }),
      db.from("supply_items").select("id,amount,low_value,location_id,archived_at").is("archived_at", null).limit(500),
      loadUserPrefs().catch(() => null),
      loadStallPool().catch(() => null),
      loadStoreWallet(),
    ]);

  const logRows = logsRes.error
    ? []
    : rows<{
        id: string;
        pet_id: string | null;
        kind: string;
        body: string;
        happened_at: string;
        review_status?: string | null;
        batch_id?: string | null;
        batch_label?: string | null;
        author_user_id?: string | null;
        data: { plan_id?: string; action?: string } | null;
      }>(logsRes.data);
  const authorIds = [...new Set(logRows.map((row) => row.author_user_id).filter((id): id is string => Boolean(id)))];
  const authorNames = new Map<string, string>();
  if (authorIds.length > 0) {
    const { data } = await db.from("profiles").select("id,display_name,nickname").in("id", authorIds);
    for (const row of rows<{ id: string; display_name?: string | null; nickname?: string | null }>(data)) {
      const name = String(row.nickname || row.display_name || "").trim();
      if (name) authorNames.set(String(row.id), name);
    }
  }
  const logs: LogHit[] = logRows.map((row) => ({
    id: String(row.id),
    petId: row.pet_id ? String(row.pet_id) : null,
    kind: String(row.kind ?? ""),
    body: String(row.body ?? ""),
    at: String(row.happened_at),
    planId: row.data?.plan_id ? String(row.data.plan_id) : null,
    action: String(row.data?.action ?? ""),
    icon: String(row.kind ?? ""),
    review: row.review_status ?? null,
    batchId: row.batch_id ?? null,
    batchLabel: row.batch_label ?? null,
    author: authorNames.get(String(row.author_user_id ?? "")) ?? null,
    authorUserId: row.author_user_id ?? null,
  }));

  const plantings = plantRes.error
    ? []
    : rows<{ label: string | null; status: string | null; stage: string | null; plant_type_id: string | null; area_id: string | null; count_now: number | null }>(plantRes.data)
        .filter((row) => String(row.status ?? "active") !== "ended")
        .map((row) => ({
          label: String(row.label ?? ""),
          typeId: row.plant_type_id ? String(row.plant_type_id) : undefined,
          stage: row.stage ? String(row.stage) : undefined,
          count: typeof row.count_now === "number" ? row.count_now : undefined,
          areaId: row.area_id ? String(row.area_id) : null,
        }));

  const [typeRes, shares] = await Promise.all([
    db.from("plant_types").select("id,name,icon,bed_tint,archived_at").is("archived_at", null).order("name").limit(200),
    loadMyPetShares(),
  ]);
  const plantTypes = typeRes.error
    ? []
    : rows<{ id: string; name: string | null; icon: string | null; bed_tint?: unknown }>(typeRes.data).map((row) => ({
        id: String(row.id),
        name: String(row.name ?? "Plant"),
        icon: String(row.icon ?? ""),
        tint: bedTintIndex(row.bed_tint),
      }));
  const expenseRows = expenseRes.error ? [] : moneyRows(rows(expenseRes.data));
  const saleRows = salesRes.error ? [] : moneyRows(rows(salesRes.data));
  const spentCents = expenseRows.reduce((sum, row) => sum + row.cents, 0);
  const salesCents = saleRows.reduce((sum, row) => sum + row.cents, 0);

  const supplyRows = supplyRes.error
    ? []
    : rows<{ amount: unknown; low_value: unknown; location_id?: string | null }>(supplyRes.data).map((row) => {
        const amount = num(row.amount);
        const low = num(row.low_value);
        return { locationId: row.location_id ?? null, low: low != null && amount != null && amount <= low };
      });
  const supplyItems = supplyRows.length;
  const supplyLow = supplyRows.filter((row) => row.low).length;
  const shop = await loadShopping(places.places.map((place) => place.id));
  const shoppingRows = shop.rows
    .filter((row) => row.checked !== true)
    .map((row) => ({ locationId: row.location_id == null ? null : String(row.location_id) }));
  const supplyShopping = shoppingRows.length;

  const fact = await loadFactOfDay(userId, factDay, prefs?.layout?.allFacts === true);
  const [eventsRing, eventPlaces, alertCounts, keyMine] = await Promise.all([
    loadEventsRing(timeZone).catch(() => null),
    loadEventPlaces(),
    loadAlertCounts(userId),
    loadKeysMine(),
  ]);

  return {
    now,
    timeZone,
    family: household.effective_plan === "family",
    petSlots: stall ? stall.capacity : plan.pet_slots,
    stallsUsed: stall?.occupied ?? null,
    petUnlimited: plan.pet_unlimited,
    pets,
    plans,
    events,
    logs,
    places: places.places,
    areas: places.areas,
    expenseRows,
    saleRows,
    supplyRows,
    shoppingRows,
    openKeys: await loadOpenKeys(household.effective_plan === "family"),
    plantings,
    plantTypes,
    shares: shares.map((row) => ({ petId: row.pet_id, role: row.role, preset: row.preset })),
    spentCents,
    salesCents,
    supplyItems,
    supplyLow,
    supplyShopping,
    suppliesKnown: !supplyRes.error,
    storageUsed: household.storage?.bytes_used ?? null,
    storageCapacity: household.storage?.capacity_bytes ?? plan.storage_bytes ?? null,
    wallet: wallet.balance == null ? null : Math.round(wallet.balance),
    fact: fact?.locked ? null : fact?.text ?? null,
    factLocked: fact?.locked === true,
    factTypeId: fact?.locked ? null : fact?.typeId ?? null,
    factGroup: fact?.locked ? null : fact?.group ?? null,
    ...(await loadDashboardToday(household.effective_plan, wallet.productIds)),
    userId,
    keyMine,
    layout: prefs?.layout ?? defaultLayout(),
    eventsRing,
    eventPlaces,
    ...alertCounts,
  };
}

function previewKeyMine(): KeyMine {
  const me = "00000000-0000-4000-8000-000000000001";
  return {
    me: myFarm(me, "Shae", "", me),
    keys: [{
      contractId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      kind: "sitter",
      scopeMode: "pets",
      scopes: null,
      endAt: 0,
      locationId: "",
      locationName: "",
      petIds: ["44444444-4444-4444-8444-444444444444"],
      pets: [{ id: "44444444-4444-4444-8444-444444444444", name: "Star" }],
      ownerId: "00000000-0000-4000-8000-0000000000aa",
      ownerName: "Alex Rivera",
      ownerAvatar: "",
      ownerPlan: { storageBytes: 0, petUnlimited: false, petSlots: 15, plantUnlimited: false, plantSlots: 12 },
      roleLabel: "sitter",
      userId: me,
      householdHead: me,
    }],
    kid: false,
    aiBlocked: false,
  };
}

async function loadKeysMine(): Promise<KeyMine> {
  const { data, error } = await readDb().rpc("keys_mine");
  if (error || data == null) return emptyMine();
  return parseKeysMine(data);
}

async function loadFactOfDay(userId: string | null, day: string, allFacts: boolean): Promise<FactDay | null> {
  const store = factStore();
  const key = userId ? factCacheKey(userId, day, allFacts) : "";
  if (store && key) {
    const cached = readCachedFact(store, key);
    if (cached) return cached;
  }
  const fresh = await fetchRandomFact(allFacts);
  if (store && key && fresh) writeCachedFact(store, key, fresh);
  return fresh;
}

function factStore(): FactCacheStore | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

async function fetchRandomFact(allFacts: boolean): Promise<FactDay | null> {
  try {
    const { getSupabase } = await import("./supabase");
    const { data, error } = await getSupabase().rpc("get_random_fact", { p_all: allFacts });
    if (error) return null;
    return parseRandomFact(data);
  } catch {
    return null;
  }
}

async function loadStoreWallet(): Promise<{ balance: number | null; productIds: string[] }> {
  try {
    const { getSupabase } = await import("./supabase");
    const invoked = await getSupabase().functions.invoke("store-wallet-get", { body: {} });
    if (invoked.error) return { balance: null, productIds: [] };
    return readStoreWallet(invoked.data);
  } catch {
    return { balance: null, productIds: [] };
  }
}

async function loadAlertCounts(userId: string | null): Promise<{
  accessEnding: number;
  unread: number;
  transfers: number;
  gifts: number;
  invites: number;
  support: number;
  breedingDue: number;
  harvestDue: number;
  seedLow: number;
}> {
  const empty = { accessEnding: 0, unread: 0, transfers: 0, gifts: 0, invites: 0, support: 0, breedingDue: 0, harvestDue: 0, seedLow: 0 };
  if (!userId) return empty;
  const db = readDb();
  const messages = await db
    .from("messages")
    .select("id,kind,recipient_id,read_at,archived_at,handled_at,payload,title,body")
    .eq("recipient_id", userId)
    .is("deleted_at", null)
    .limit(200);
  if (messages.error) return empty;
  const counted = countMessageAlerts((messages.data ?? []) as Parameters<typeof countMessageAlerts>[0], userId);
  return { ...empty, ...counted };
}

export async function loadEventPlaces(): Promise<Record<string, string[]>> {
  const { data, error } = await readDb()
    .from("calendar_event_links")
    .select("event_id,entity_type,entity_key,entity_id")
    .eq("entity_type", "location")
    .limit(2000);
  const places: Record<string, string[]> = {};
  if (error) return places;
  for (const row of rows<{ event_id: string; entity_key: string | null; entity_id: string | null }>(data)) {
    const place = String(row.entity_key || row.entity_id || "");
    if (!row.event_id || !place) continue;
    const list = places[row.event_id] ?? [];
    if (!list.includes(place)) list.push(place);
    places[row.event_id] = list;
  }
  return places;
}

async function loadOpenKeys(familyPlan: boolean) {
  const { data, error } = await readDb()
    .from("account_seats")
    .select("kind,consumed_at,disabled_at,transferred_at")
    .limit(500);
  const counts = { family: 0, vet: 0, sitter: 0, general: 0 };
  if (error) return openSeatCounts(familyPlan, counts);
  for (const row of rows<{ kind: string; consumed_at: string | null; disabled_at: string | null; transferred_at: string | null }>(data)) {
    if (row.consumed_at || row.disabled_at || row.transferred_at) continue;
    const kind = String(row.kind ?? "").toLowerCase();
    if (kind === "family" || kind === "vet" || kind === "sitter" || kind === "general") counts[kind] += 1;
  }
  return openSeatCounts(familyPlan, counts);
}

async function loadDashboardToday(effectivePlan: string | null | undefined, productIds: readonly string[]): Promise<{
  today: TodayBoard | null;
  todayError: string | null;
  gardenUnlocked: boolean;
}> {
  const gardenUnlocked = gardenAccess(effectivePlan, productIds);
  try {
    const { getSupabase } = await import("./supabase");
    const { data, error } = await getSupabase().rpc("dashboard_today", {
      p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    });
    if (error) return { today: null, todayError: "Couldn't load today's progress.", gardenUnlocked };
    const today = parseToday(data);
    if (!today) return { today: null, todayError: "Couldn't load today's progress.", gardenUnlocked };
    return { today, todayError: null, gardenUnlocked };
  } catch {
    return { today: null, todayError: "Couldn't load today's progress.", gardenUnlocked };
  }
}

function previewToday(): TodayBoard {
  return {
    activePlantings: 1,
    dials: [
      { key: "care", label: "Care", done: 0, total: 6 },
      { key: "meds", label: "Meds", done: 0, total: 0 },
      { key: "events", label: "Events", done: 0, total: 0 },
      { key: "garden", label: "Garden", done: 0, total: 1 },
    ],
    todos: [
      {
        dialKey: "care",
        kind: "feed",
        name: "Morning hay",
        petId: "pet",
        petName: "Clover",
        plantingId: null,
        areaId: null,
        plantTypeId: null,
        areaPlantingIds: [],
        planId: "plan",
        eventId: null,
        location: "",
        slotDueAt: "2026-12-04T15:00:00Z",
        status: "due",
        done: false,
        counts: true,
        later: false,
        daysLeft: null,
        nextDueAt: null,
        lastDoneAt: null,
        logId: null,
        doneAt: null,
        openLogId: null,
        assigneeUserId: "00000000-0000-4000-8000-000000000001",
        assigneeKidKeyId: null,
        assigneeName: "",
        canLog: true,
        reviewOnComplete: false,
        nav: "pet",
      },
      ...["Clover", "Pip", "Daisy", "Fern", "Moss"].map((pet, index) => ({
        dialKey: "care" as const,
        kind: "clean",
        name: "Scoop litter",
        petId: `litter-${index}`,
        petName: pet,
        plantingId: null,
        areaId: null,
        plantTypeId: null,
        areaPlantingIds: [] as string[],
        planId: `plan-litter-${index}`,
        eventId: null,
        location: "",
        slotDueAt: "2026-12-04T16:00:00Z",
        status: "due",
        done: false,
        counts: true,
        later: false,
        daysLeft: null,
        nextDueAt: null,
        lastDoneAt: null,
        logId: null,
        doneAt: null,
        openLogId: null,
        assigneeUserId: null,
        assigneeKidKeyId: null,
        assigneeName: "",
        canLog: true,
        reviewOnComplete: false,
        nav: "pet",
      })),
      previewEvent("Farrier for Star", "44444444-4444-4444-8444-444444444444", [
        { entityType: "pet", entityId: "44444444-4444-4444-8444-444444444444" },
      ]),
      previewEvent("Town market", null, []),
    ],
  };
}

function previewEvent(
  name: string,
  petId: string | null,
  links: { entityType: string; entityId: string | null }[],
): TodayBoard["todos"][number] {
  return {
    dialKey: "events",
    kind: "event",
    name,
    petId,
    petName: petId ? "Star" : "",
    plantingId: null,
    areaId: null,
    plantTypeId: null,
    areaPlantingIds: [],
    planId: null,
    eventId: petId ? "event-star" : "event-market",
    location: "",
    slotDueAt: "2026-12-04T18:00:00Z",
    status: "due",
    done: false,
    counts: true,
    later: false,
    daysLeft: null,
    nextDueAt: null,
    lastDoneAt: null,
    logId: null,
    doneAt: null,
    openLogId: null,
    assigneeUserId: null,
    assigneeKidKeyId: null,
    assigneeName: "",
    canLog: false,
    reviewOnComplete: false,
    nav: "event",
    links,
  };
}

function rows<T>(data: unknown): T[] {
  return Array.isArray(data) ? (data as T[]) : [];
}

function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function moneyRows(rows: Record<string, unknown>[]): { cents: number; petId: string | null; locationId: string | null; areaId: string | null }[] {
  return rows.map((row) => ({
    cents: num(row.amount_cents) ?? 0,
    petId: row.pet_id ? String(row.pet_id) : null,
    locationId: row.location_id ? String(row.location_id) : null,
    areaId: row.area_id ? String(row.area_id) : null,
  }));
}
