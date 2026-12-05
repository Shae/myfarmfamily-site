import { hasActionIcon } from "../components/FarmIcon";

/**
 * Place and Area rows the app writes.
 * CloudLocations.upsert (cloud/CloudLocations.kt) writes the locations row.
 * CloudAreas.upsert (cloud/CloudAreas.kt) writes the areas row.
 * CloudAreas.move calls rpc area_move_pets.
 * GardenFrost.from (data/GardenFrost.java) reads Location profile fields, not CloudGardenFrost.
 * Area icons: AreaIcons.drawable (data/AreaIcons.java) then AreaRepository.type (data/AreaRepository.java).
 * Place people: LocationPeopleRepository.load rpc location_people (access/LocationPeopleRepository.java).
 */

export type PlaceDraft = {
  id: string;
  name: string;
  legalName: string;
  displayName: string;
  kind: string;
  customKind: string;
  address1: string;
  address2: string;
  city: string;
  region: string;
  postal: string;
  country: string;
  mailingSame: boolean;
  mailingAddress1: string;
  mailingCity: string;
  mailingRegion: string;
  mailingPostal: string;
  mailingCountry: string;
  phone: string;
  email: string;
  website: string;
  timezone: string;
  hours: string;
  holidays: string;
  writeup: string;
  gateNotes: string;
  emergencyName: string;
  emergencyPhone: string;
};

export const PLACE_KINDS = [
  { value: "home", label: "Home" },
  { value: "farm", label: "Farm" },
  { value: "ranch", label: "Ranch" },
  { value: "stable", label: "Stable" },
  { value: "garden", label: "Garden" },
  { value: "business", label: "Business" },
  { value: "other", label: "Other" },
];

/**
 * AreaRepository.TYPES at 19ab78e. icon is the stored key AreaIcons.drawable resolves.
 * Labels are strings_areas.xml and strings_bed.xml.
 */
export const AREA_TYPES = [
  { value: "area_barn", label: "Barn", icon: "ic_act_barn" },
  { value: "area_home", label: "Home/House", icon: "ic_area_house" },
  { value: "area_room", label: "Room", icon: "ic_area_room" },
  { value: "area_coop", label: "Coop", icon: "ic_act_bird_cage" },
  { value: "area_stall", label: "Stall / pen", icon: "ic_area_stable" },
  { value: "area_pasture", label: "Pasture", icon: "ic_act_fence" },
  { value: "area_yard", label: "Yard", icon: "ic_area_yard" },
  { value: "area_garden", label: "Garden", icon: "ic_area_greenhouse" },
  { value: "area_orchard", label: "Orchard", icon: "ic_act_apple" },
  { value: "area_patio_deck", label: "Patio/Deck", icon: "ic_area_shed" },
  { value: "area_driveway", label: "Driveway", icon: "ic_area_garage" },
  { value: "area_wooded", label: "Wooded", icon: "ic_area_woods" },
  { value: "area_kennel", label: "Kennel", icon: "ic_act_dog_house" },
  { value: "area_hutch", label: "Hutch / cage", icon: "ic_area_hutch" },
  { value: "area_hive", label: "Hive", icon: "ic_act_beehive" },
  { value: "area_pond", label: "Pond", icon: "ic_field_fish" },
  { value: "area_tank", label: "Tank", icon: "ic_act_aquarium" },
  { value: "area_terrarium", label: "Terrarium", icon: "ic_area_terrarium" },
  { value: "area_garden_bed", label: "Garden bed", icon: "ic_area_greenhouse" },
  { value: "area_planter", label: "Planter", icon: "ic_area_yard" },
  { value: "area_row", label: "Garden row", icon: "ic_area_fenced_yard" },
  { value: "area_greenhouse", label: "Greenhouse", icon: "ic_area_greenhouse" },
  { value: "area_other", label: "Other", icon: "ic_field_location" },
];

/** AreaIcons keys that FarmIcon can draw. Unknown keys fall through the same way AreaIcons.drawable does. */
const AREA_GLYPH: Record<string, string> = {
  ic_act_barn: "barn",
  ic_area_house: "home",
  ic_field_home: "home",
  ic_area_room: "home",
  ic_area_hutch: "home",
  ic_area_stable: "stall",
  ic_area_shed: "barn",
  ic_area_garage: "barn",
  ic_act_dog_house: "dog",
  ic_area_greenhouse: "garden_greenhouse",
  ic_act_apple: "leaf",
  ic_act_fence: "leaf",
  ic_area_yard: "seedling",
  ic_area_woods: "leaf",
  ic_area_fenced_yard: "leaf",
  ic_act_beehive: "leaf",
  ic_act_bird_cage: "location",
  ic_field_fish: "location",
  ic_act_aquarium: "location",
  ic_area_terrarium: "location",
  ic_field_tank: "location",
  ic_field_location: "location",
};

export const PLACE_ZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Phoenix",
  "Pacific/Honolulu",
  "UTC",
];

export function emptyPlace(name = ""): PlaceDraft {
  return {
    id: "",
    name,
    legalName: "",
    displayName: "",
    kind: "home",
    customKind: "",
    address1: "",
    address2: "",
    city: "",
    region: "",
    postal: "",
    country: "",
    mailingSame: true,
    mailingAddress1: "",
    mailingCity: "",
    mailingRegion: "",
    mailingPostal: "",
    mailingCountry: "",
    phone: "",
    email: "",
    website: "",
    timezone: "",
    hours: "",
    holidays: "",
    writeup: "",
    gateNotes: "",
    emergencyName: "",
    emergencyPhone: "",
  };
}

function glyphFor(key: string): string | null {
  if (!key) return null;
  if (AREA_GLYPH[key]) return AREA_GLYPH[key];
  if (hasActionIcon(key)) return key;
  return null;
}

/**
 * AreaIcons.drawable(icon, typeId) at 19ab78e.
 * A known icon key wins. A key FarmIcon can draw is used next (ActionIcons.isRegistered).
 * A type id that starts with area_ uses AreaRepository.type, which falls back to the first type.
 * Anything else is ic_field_location.
 */
export function areaIcon(typeId: string, icon: string): string {
  const named = glyphFor(icon.trim());
  if (named) return named;
  if (typeId.startsWith("area_")) {
    const typed = AREA_TYPES.find((row) => row.value === typeId) ?? AREA_TYPES[0];
    const fromType = glyphFor(typed.icon);
    if (fromType) return fromType;
  }
  return "location";
}

/** Four levels: a parent at depth 3 already fills the last level. */
export function canParent(depth: number): boolean {
  return depth < 3;
}

export function areaDepth(id: string, parentOf: (id: string) => string | null): number {
  let depth = 0;
  let parent = parentOf(id);
  const seen = new Set<string>();
  while (parent && !seen.has(parent)) {
    seen.add(parent);
    depth += 1;
    parent = parentOf(parent);
  }
  return depth;
}

function lines(value: string): string[] {
  return value
    .split(/\n|,/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function joinAddress(parts: string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).join(", ");
}

/** The locations upsert CloudLocations.upsert sends. opening_hours is JSON, never a raw string. */
export function locationRow(draft: PlaceDraft, userId: string, id: string, now: string): Record<string, unknown> {
  const kind = (draft.kind || "home").trim();
  const mailingSame = draft.mailingSame;
  const hours = draft.hours.trim();
  const holidays = draft.holidays.trim();
  const address = joinAddress([draft.address1, draft.address2, draft.city, draft.region, draft.postal, draft.country]);
  return {
    id,
    user_id: userId,
    name: draft.name.trim(),
    kind,
    legal_name: draft.legalName.trim() || null,
    display_name: draft.displayName.trim() || null,
    primary_type: kind === "other" ? draft.customKind.trim() || "other" : kind,
    formatted_address: address || null,
    address1: draft.address1.trim() || null,
    address2: draft.address2.trim() || null,
    city: draft.city.trim() || null,
    region: draft.region.trim() || null,
    postal: draft.postal.trim() || null,
    country: draft.country.trim() || null,
    mailing_same_as_physical: mailingSame,
    mailing_address1: mailingSame ? draft.address1.trim() || null : draft.mailingAddress1.trim() || null,
    mailing_city: mailingSame ? draft.city.trim() || null : draft.mailingCity.trim() || null,
    mailing_region: mailingSame ? draft.region.trim() || null : draft.mailingRegion.trim() || null,
    mailing_postal: mailingSame ? draft.postal.trim() || null : draft.mailingPostal.trim() || null,
    mailing_country: mailingSame ? draft.country.trim() || null : draft.mailingCountry.trim() || null,
    international_phone: draft.phone.trim() || null,
    website: draft.website.trim() || null,
    email: draft.email.trim() || null,
    phones: lines(draft.phone),
    emails: lines(draft.email),
    opening_hours: hours || holidays ? { weekly: hours, holidays } : null,
    editorial_summary: draft.writeup.trim() || null,
    timezone: draft.timezone.trim() || null,
    gate_notes: draft.gateNotes.trim() || null,
    emergency_contact_name: draft.emergencyName.trim() || null,
    emergency_contact_phone: draft.emergencyPhone.trim() || null,
    archived_at: null,
    updated_at: now,
  };
}

/** The areas upsert CloudAreas.upsert sends. icon is null when the type has no extra glyph. */
export function areaRow(input: {
  id: string;
  userId: string;
  locationId: string;
  typeId: string;
  name: string;
  icon: string;
  parentId: string | null;
  now: string;
}): Record<string, unknown> {
  return {
    id: input.id,
    user_id: input.userId,
    location_id: input.locationId,
    type_id: input.typeId.trim(),
    name: input.name.trim(),
    icon: input.icon.trim() || null,
    parent_id: input.parentId,
    updated_at: input.now,
  };
}

/** CloudAreas.move: rpc area_move_pets. p_area_id null clears the area. */
export function movePetsArgs(petIds: string[], areaId: string | null): { p_pet_ids: string[]; p_area_id: string | null } {
  return { p_pet_ids: petIds.filter(Boolean), p_area_id: areaId };
}

export type PlacePerson = {
  userId: string;
  name: string;
  role: string;
  owner: boolean;
};

/** SharedPlaceViews.kindTitle + SeatKind.titleRes. sitter is access_kind_sitter, "Pet Sitter". */
export function kindTitle(kind: string): string {
  const token = kind.trim().toLowerCase();
  if (!token) return "";
  if (token === "share") return "Shared Place";
  if (token === "family") return "Family";
  if (token === "vet") return "Vet/Specialist";
  if (token === "sitter") return "Pet Sitter";
  return "General";
}

/** SharedPlaceViews.scopeText. */
export function scopeText(kind: string, scope: string): string {
  if (kind.trim().toLowerCase() === "share") return "This Place (shared)";
  if (scope === "household") return "Whole household";
  if (scope === "pets") return "Some pets here";
  if (scope === "location") return "This Place";
  return "";
}

/** people_row_detail: kind title · scope. */
export function accessLine(kind: string, scope: string): string {
  const title = kindTitle(kind);
  const where = scopeText(kind, scope);
  if (title && where) return `${title} · ${where}`;
  return title || where;
}

/** LocationMembersFragment name: empty + you is "You"; a named you gets people_you_suffix. */
export function memberName(displayName: string, you: boolean): string {
  const name = displayName.trim();
  if (!name && you) return "You";
  if (you && name !== "You") return `${name} (you)`;
  return name || "Member";
}

/**
 * LocationPeople.parse. Owner detail is people_owner_role ("Owner").
 * Other rows use accessLine. available:false is the missing-RPC path and lists nobody.
 */
export function parsePlacePeople(raw: unknown): PlacePerson[] {
  const body = typeof raw === "string" ? safeJson(raw) : raw;
  if (!body || typeof body !== "object") return [];
  const row = body as Record<string, unknown>;
  if (row.available === false) return [];
  const out: PlacePerson[] = [];
  const owner = row.owner && typeof row.owner === "object" ? (row.owner as Record<string, unknown>) : null;
  if (owner) {
    out.push({
      userId: String(owner.user_id ?? "owner"),
      name: memberName(String(owner.display_name ?? ""), Boolean(owner.is_you)),
      role: "Owner",
      owner: true,
    });
  }
  const people = Array.isArray(row.people) ? row.people : [];
  for (const item of people) {
    if (!item || typeof item !== "object") continue;
    const person = item as Record<string, unknown>;
    out.push({
      userId: String(person.user_id ?? ""),
      name: memberName(String(person.display_name ?? ""), Boolean(person.is_you)),
      role: accessLine(String(person.kind ?? ""), String(person.scope_mode ?? "")),
      owner: false,
    });
  }
  return out;
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function hoursText(value: unknown): { hours: string; holidays: string } {
  if (!value || typeof value !== "object") return { hours: "", holidays: "" };
  const row = value as Record<string, unknown>;
  return { hours: String(row.weekly ?? ""), holidays: String(row.holidays ?? "") };
}

export function listText(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean).join("\n");
  return "";
}
