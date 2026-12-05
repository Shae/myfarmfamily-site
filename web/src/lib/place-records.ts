/**
 * Place and Area rows the app writes.
 * CloudLocations.upsert (cloud/CloudLocations.kt) writes the locations row.
 * CloudAreas.upsert (cloud/CloudAreas.kt) writes the areas row.
 * CloudAreas.move calls rpc area_move_pets.
 * GardenFrost.from (data/GardenFrost.java) reads Location profile fields, not CloudGardenFrost.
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

/** Area type_id values with the icon FarmIcon can draw. The named area is not always a barn. */
export const AREA_TYPES = [
  { value: "barn", label: "Barn", icon: "barn" },
  { value: "stall", label: "Stall", icon: "stall" },
  { value: "pasture", label: "Pasture", icon: "seedling" },
  { value: "coop", label: "Coop", icon: "barn" },
  { value: "pen", label: "Pen", icon: "home" },
  { value: "garden", label: "Garden", icon: "seedling" },
  { value: "greenhouse", label: "Greenhouse", icon: "garden_greenhouse" },
  { value: "house", label: "House", icon: "home" },
  { value: "pond", label: "Pond", icon: "location" },
  { value: "yard", label: "Yard", icon: "home" },
  { value: "field", label: "Field", icon: "seedling" },
  { value: "paddock", label: "Paddock", icon: "seedling" },
  { value: "run", label: "Run", icon: "dog" },
  { value: "hive", label: "Hive", icon: "seedling" },
];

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

export function areaIcon(typeId: string, icon: string): string {
  const named = icon.trim();
  if (named) return named;
  return AREA_TYPES.find((row) => row.value === typeId)?.icon ?? "home";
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

export function shareRoleLabel(role: string): string {
  const token = role.trim().toLowerCase();
  if (token === "sitter" || token === "pet_sitter" || token === "pet sitter") return "Pet Sitter";
  if (!token) return "Member";
  return token.charAt(0).toUpperCase() + token.slice(1);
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
