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

export type PreviewKind = "cloud" | "free" | "kid" | "age" | "phone" | "splash";

const KINDS: PreviewKind[] = ["cloud", "free", "kid", "age", "phone", "splash"];
const STORAGE_KEY = "mff_preview";

export function previewAllowed(): boolean {
  return process.env.NEXT_PUBLIC_ALLOW_PREVIEW === "1";
}

function isKind(value: string | null): value is PreviewKind {
  return KINDS.includes(value as PreviewKind);
}

export function readPreview(): PreviewKind | null {
  if (!previewAllowed() || typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search).get("preview");
  if (isKind(query)) {
    window.sessionStorage.setItem(STORAGE_KEY, query);
    return query;
  }
  const saved = window.sessionStorage.getItem(STORAGE_KEY);
  return isKind(saved) ? saved : null;
}

export function withPreview(href: string): string {
  const kind = typeof window === "undefined" ? null : readPreview();
  if (!kind) return href;
  const [path, hash = ""] = href.split("#");
  const join = path.includes("?") ? "&" : "?";
  return `${path}${join}preview=${kind}${hash ? `#${hash}` : ""}`;
}

function isoOnDay(day: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(day);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

const CLOVER = "11111111-1111-4111-8111-111111111111";
const PIP = "22222222-2222-4222-8222-222222222222";
const HENS = "33333333-3333-4333-8333-333333333333";

export function previewProfile(kind: PreviewKind): ProfileRow {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    display_name: kind === "kid" ? "Jamie" : "Shae",
    first_name: kind === "kid" ? "Jamie" : "Shae",
    nickname: null,
    is_child: kind === "kid",
    age_confirmed_at: kind === "age" ? null : "2026-01-15T12:00:00Z",
    plan: kind === "free" ? "free" : "cloud",
    member_number: "MFF-1001",
  };
}

export function previewHousehold(kind: PreviewKind): Household {
  const paid = kind !== "free";
  return {
    role: "head",
    head_id: previewProfile(kind).id,
    head_display_name: "Shae",
    plan: paid ? "cloud" : "free",
    effective_plan: paid ? "cloud" : "free",
    cloud_sync: paid,
    family_seats: {
      household_active: false,
      included: 0,
      extra_active: 0,
      extra_paused: 0,
      total: 0,
      paused_members: 0,
    },
    storage: {
      bytes_used: 180 * 1024 * 1024,
      capacity_bytes: paid ? 2 * 1024 * 1024 * 1024 : 50 * 1024 * 1024,
      own_bytes_used: 180 * 1024 * 1024,
      pool_role: "solo",
      effective_plan: paid ? "cloud" : "free",
      cloud_sync: paid,
    },
    subscriptions: paid
      ? [
          {
            product_id: "plan_cloud",
            quantity: 1,
            status: "active",
            source: "play",
            current_period_end: isoOnDay(28, 8),
          },
        ]
      : [],
    members: [],
  };
}

export function previewPlan(kind: PreviewKind): PlanStatus {
  const paid = kind !== "free";
  return {
    plan: paid ? "cloud" : "free",
    title: paid ? "Cloud" : "Free",
    unlock_all: false,
    cloud_sync: paid,
    household: false,
    business: false,
    pet_slots: 3,
    pet_unlimited: false,
    plant_slots: 0,
    plant_unlimited: false,
    storage_bytes: paid ? 2 * 1024 * 1024 * 1024 : 50 * 1024 * 1024,
    included_keys: 0,
    history_days: 365,
  };
}

export function previewPowers(): FamilyPowers {
  return { in_family: false, is_head: false, can_manage: false };
}

export function previewPlaces(): PlaceName[] {
  return [{ id: "place-home", name: "Home" }];
}

export function previewAreas(): PlaceName[] {
  return [{ id: "area-pasture", name: "South pasture" }];
}

export function previewPets(): PetRow[] {
  return [
    {
      id: CLOVER,
      name: "Clover",
      kind: "goat",
      type: "goat",
      common_name: "Goat",
      scientific_name: null,
      breed: "Nigerian dwarf",
      sex: "female",
      birthday: "2022-04-03",
      weight: "68 lb",
      head_count: 1,
      status: "active",
      archived: false,
      deceased: false,
      photo_thumb_path: null,
      photo_display_path: null,
      location_id: "place-home",
      area_id: "area-pasture",
      is_stub: false,
      is_epet: false,
      server_purged_at: null,
      merged_into: null,
      animal_group: "goat",
      profile_fields: { ear_tag: "C-4", purpose: "Milk" },
      care_facts: {
        diet: "Hay, browse, and a measured grain ration.",
        housing: "A dry stall and a fenced pasture.",
        caution: "Sample facts for the preview. Not medical advice.",
      },
      pet_code: "CLOVER",
      owner_name: null,
    },
    {
      id: PIP,
      name: "Pip",
      kind: "dog",
      type: "dog",
      common_name: "Dog",
      scientific_name: null,
      breed: "Border collie",
      sex: "male",
      birthday: "2020-11-02",
      weight: "42 lb",
      head_count: 1,
      status: "active",
      archived: false,
      deceased: false,
      photo_thumb_path: null,
      photo_display_path: null,
      location_id: "place-home",
      area_id: null,
      is_stub: false,
      is_epet: false,
      server_purged_at: null,
      merged_into: null,
      animal_group: "dog",
      profile_fields: { indoor_outdoor: "Both" },
      care_facts: null,
      pet_code: null,
      owner_name: null,
    },
    {
      id: HENS,
      name: "Orchard hens",
      kind: "chicken",
      type: "chicken",
      common_name: "Chicken",
      scientific_name: null,
      breed: "Mixed",
      sex: "female",
      birthday: null,
      weight: null,
      head_count: 8,
      status: "active",
      archived: false,
      deceased: false,
      photo_thumb_path: null,
      photo_display_path: null,
      location_id: "place-home",
      area_id: null,
      is_stub: false,
      is_epet: false,
      server_purged_at: null,
      merged_into: null,
      animal_group: "poultry",
      profile_fields: {},
      care_facts: null,
      pet_code: null,
      owner_name: null,
    },
    {
      id: "44444444-4444-4444-8444-444444444444",
      name: "Moss",
      kind: "cat",
      type: "cat",
      common_name: "Cat",
      scientific_name: null,
      breed: "Barn cat",
      sex: "male",
      birthday: "2016-06-01",
      weight: null,
      head_count: 1,
      status: "active",
      archived: true,
      deceased: true,
      photo_thumb_path: null,
      photo_display_path: null,
      location_id: "place-home",
      area_id: null,
      is_stub: false,
      is_epet: false,
      server_purged_at: null,
      merged_into: null,
      animal_group: "cat",
      profile_fields: {},
      care_facts: null,
      pet_code: null,
      owner_name: null,
    },
  ];
}

export function previewPlans(): CarePlanRow[] {
  const monthStart = isoOnDay(1, 7, 0);
  return [
    {
      id: "plan-feed",
      pet_id: CLOVER,
      kind: "feed",
      title: "Morning hay",
      dosage: null,
      hour: 7,
      minute: 0,
      repeat: "daily",
      repeat_interval: 1,
      weekdays: 0,
      until_at: null,
      calendar_on: true,
      created_at: monthStart,
      window_start: null,
      window_end: null,
      icon: "",
      color: "",
      times_per_period: 1,
      timed: true,
      if_missed: "still",
      after_unit: null,
      first_due: null,
      area_id: null,
      planting_id: null,
    },
    {
      id: "plan-walk",
      pet_id: PIP,
      kind: "walk",
      title: "Evening walk",
      dosage: null,
      hour: 17,
      minute: 30,
      repeat: "daily",
      repeat_interval: 1,
      weekdays: 0,
      until_at: null,
      calendar_on: true,
      created_at: monthStart,
      window_start: null,
      window_end: null,
      icon: "",
      color: "",
      times_per_period: 1,
      timed: true,
      if_missed: "",
      after_unit: null,
      first_due: null,
      area_id: null,
      planting_id: null,
    },
    {
      id: "plan-hoof",
      pet_id: CLOVER,
      kind: "groom",
      title: "Hoof check",
      dosage: null,
      hour: 9,
      minute: 0,
      repeat: "weekly",
      repeat_interval: 1,
      weekdays: 1,
      until_at: null,
      calendar_on: true,
      created_at: monthStart,
      window_start: null,
      window_end: null,
      icon: "",
      color: "",
      times_per_period: 1,
      timed: true,
      if_missed: "skip",
      after_unit: null,
      first_due: null,
      area_id: null,
      planting_id: null,
    },
  ];
}

export function previewEvents(): CalendarEventRow[] {
  return [
    {
      id: "event-vet",
      summary: "Vet visit for Clover",
      description: "Hoof and teeth check. Sample preview event.",
      location: "River vet",
      event_type: "vet",
      icon: "",
      color: "#245c32",
      all_day: false,
      starts_at: isoOnDay(18, 10, 30),
      ends_at: isoOnDay(18, 11, 15),
      time_zone: "America/Chicago",
      rrule: "",
      deleted_at: null,
    },
  ];
}

export function previewLogs(petId: string): PetLogRow[] {
  if (petId !== CLOVER) return [];
  return [
    {
      id: "log-1",
      pet_id: CLOVER,
      kind: "feed",
      body: "Hay and a little grain. She ate well.",
      happened_at: isoOnDay(new Date().getDate(), 7, 10),
      deleted_at: null,
    },
  ];
}

export function previewHealth(petId: string): HealthRow[] {
  if (petId !== CLOVER) return [];
  return [
    {
      id: "health-1",
      pet_id: CLOVER,
      kind: "vaccine",
      title: "CDT",
      given_on: "2026-09-01",
      next_due: "2027-09-01",
      product: "CDT",
      lot: "",
      vet_name: "River vet",
      result: "",
      note: "Sample record for the preview.",
      deleted_at: null,
    },
  ];
}
