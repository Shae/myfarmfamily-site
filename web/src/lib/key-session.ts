/**
 * Key picker rules from the app at 19ab78ea.
 * KeySelection.java, KeyScope.java, KeyLabels.java, KeyMine.java, KeyMode.java, KeyParse.java.
 */

import type { CarePlanRow, PetRow } from "./types";
import type { TodayBoard } from "./dashboard-today";

type ScopedInput = {
  pets: readonly PetRow[];
  places: readonly { id: string; userId?: string | null }[];
  plans: readonly CarePlanRow[];
  logs: readonly { petId: string | null }[];
  events: readonly unknown[];
  plantings: readonly unknown[];
  today?: TodayBoard | null;
  keyMine?: KeyMine | null;
};

export const MIN_OPTIONS = 2;

export type KeyPet = { id: string; name: string };

export type KeyOption = {
  contractId: string;
  kind: string;
  scopeMode: string;
  scopes: Record<string, unknown> | null;
  endAt: number;
  locationId: string;
  locationName: string;
  petIds: string[];
  pets: KeyPet[];
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  roleLabel: string;
  userId: string;
  householdHead: string;
};

export type KeyMine = {
  me: KeyOption;
  keys: KeyOption[];
  kid: boolean;
  aiBlocked: boolean;
};

export type SelectionResult = {
  contractId: string;
  ended: boolean;
  endedOwner: string;
};

const BLOCKED_FOR_KIDS = new Set([
  "drawer_messages",
  "drawer_account",
  "cloud",
  "delete_account",
  "family_device",
  "drawer_store",
  "gift_tokens",
  "cloud_storage",
  "transfer",
  "cloud_transfer",
]);

export function emptyMine(): KeyMine {
  return { me: myFarm("", "", "", ""), keys: [], kid: false, aiBlocked: false };
}

export function myFarm(userId: string, name: string, avatar: string, householdHead: string): KeyOption {
  return {
    contractId: "",
    kind: "self",
    scopeMode: "",
    scopes: null,
    endAt: 0,
    locationId: "",
    locationName: "",
    petIds: [],
    pets: [],
    ownerId: userId,
    ownerName: name,
    ownerAvatar: avatar,
    roleLabel: "self",
    userId,
    householdHead,
  };
}

export function isMyFarm(option: KeyOption | null | undefined): boolean {
  return !option || option.contractId.trim() === "";
}

export function optionsOf(mine: KeyMine): KeyOption[] {
  return [mine.me, ...mine.keys];
}

export function byContract(mine: KeyMine, contractId: string | null | undefined): KeyOption | null {
  const id = (contractId ?? "").trim();
  if (!id) return mine.me;
  return mine.keys.find((key) => key.contractId === id) ?? null;
}

/** KeyMine.visible and KeySession.visible. A kid key that is acting hides the picker. */
export function selectorVisible(mine: KeyMine, userId: string | null | undefined, actingKidId: string | null | undefined): boolean {
  if ((actingKidId ?? "").trim()) return false;
  if (!(userId ?? "").trim()) return false;
  return mine.keys.length >= 1 && optionsOf(mine).length >= MIN_OPTIONS;
}

/** KeySession.actingHeader. Empty while a kid key is acting, and empty for My farm. */
export function actingHeader(contractId: string | null | undefined, actingKidId: string | null | undefined): string {
  if ((actingKidId ?? "").trim()) return "";
  return (contractId ?? "").trim();
}

/** KeyMode.blocks. These stay hidden while a kid key is acting. */
export function keyModeBlocks(feature: string, actingKidId: string | null | undefined): boolean {
  if (!(actingKidId ?? "").trim()) return false;
  return BLOCKED_FOR_KIDS.has(feature);
}

export function pickStorageKey(userId: string): string {
  return `keys.picked.${userId.trim()}`;
}

export function ownerStorageKey(userId: string): string {
  return `keys.picked.owner.${userId.trim()}`;
}

/** KeySelection.apply. A remembered key that is gone falls back to My farm. */
export function applySelection(mine: KeyMine, lastContractId: string | null | undefined, lastOwnerName: string | null | undefined): SelectionResult {
  const last = (lastContractId ?? "").trim();
  if (!last) return { contractId: "", ended: false, endedOwner: "" };
  if (byContract(mine, last)) return { contractId: last, ended: false, endedOwner: "" };
  return { contractId: "", ended: true, endedOwner: (lastOwnerName ?? "").trim() };
}

export function keyTitle(option: KeyOption): string {
  if (isMyFarm(option)) return "My farm";
  return option.ownerName.trim() || "My farm";
}

export function keyKind(option: KeyOption): string {
  if (isMyFarm(option)) return option.householdHead.trim() ? "Family" : "";
  const role = option.roleLabel.trim().toLowerCase();
  if (role === "staff") return "Staff";
  if (role === "sitter" || option.kind.trim().toLowerCase() === "sitter") return "Pet Sitter";
  if (role === "vet" || option.kind.trim().toLowerCase() === "vet") return "Vet";
  return "General key";
}

export function keySubline(option: KeyOption): string {
  if (isMyFarm(option)) return keyKind(option);
  let line = keyKind(option);
  if (option.scopeMode === "location" && option.locationName.trim()) {
    line += ` · ${option.locationName.trim()}`;
  } else if (option.pets.length > 0) {
    if (option.pets.length === 1 && option.pets[0]?.name.trim()) line += ` · ${option.pets[0].name.trim()}`;
    else line += ` · ${option.pets.length} pets`;
  }
  if (option.endAt > 0) {
    const date = new Date(option.endAt).toLocaleDateString(undefined, { dateStyle: "medium" });
    line += ` · until ${date}`;
  }
  return line;
}

export function shortLabel(option: KeyOption): string {
  if (isMyFarm(option)) return "My farm";
  const name = option.ownerName.trim();
  return name.length > 12 ? name.slice(0, 12).trim() : name;
}

export function keyBanner(option: KeyOption): string {
  return `You're on ${option.ownerName}'s farm · ${keyKind(option)}`;
}

export function selectorDescription(option: KeyOption): string {
  return `Switch key, currently ${keyTitle(option)}`;
}

export function allowsAddPet(option: KeyOption | null): boolean {
  return !option || isMyFarm(option) || flag(option, "pets.add") || flag(option, "add.pets") || flag(option, "pets.create");
}

export function allowsAddPlace(option: KeyOption | null): boolean {
  return !option || isMyFarm(option) || flag(option, "locations.add") || flag(option, "places.add") || flag(option, "locations.create") || flag(option, "places.create");
}

export function petOnKey(pet: PetRow, key: KeyOption): boolean {
  if (isMyFarm(key)) return false;
  if (key.scopeMode === "location") {
    return Boolean(key.locationId) && key.locationId === (pet.location_id ?? "");
  }
  const id = pet.id.trim();
  if (!id) return false;
  if (key.petIds.includes(id)) return true;
  return key.pets.some((row) => row.id === id);
}

export function petAllowed(pet: PetRow, mine: KeyMine, contractId: string | null | undefined): boolean {
  const key = byContract(mine, contractId);
  if (!key || isMyFarm(key)) return !keyOnly(pet, mine);
  return petOnKey(pet, key);
}

export function placeAllowed(place: { id: string; userId?: string | null }, mine: KeyMine, contractId: string | null | undefined): boolean {
  const id = place.id.trim();
  if (!id) return false;
  const key = byContract(mine, contractId);
  if (!key || isMyFarm(key)) return ownedPlace(place.userId, mine);
  if (key.scopeMode === "location") return id === key.locationId;
  return false;
}

export function scopeDashInput<T extends ScopedInput>(input: T, contractId: string): T {
  const mine = input.keyMine;
  if (!mine) return input;
  const myFarmSelected = isMyFarm(byContract(mine, contractId));
  const pets = input.pets.filter((pet) => petAllowed(pet, mine, contractId));
  const petIds = new Set(pets.map((pet) => pet.id));
  const places = input.places.filter((place) => placeAllowed(place, mine, contractId));
  const placeIds = new Set(places.map((place) => place.id));
  const plans = input.plans.filter((plan) => planAllowed(plan, petIds, myFarmSelected));
  const logs = input.logs.filter((log) => !log.petId || petIds.has(log.petId));
  const events = myFarmSelected ? input.events : [];
  const plantings = myFarmSelected ? input.plantings : [];
  const today = scopeToday(input.today, petIds, placeIds, myFarmSelected);
  return { ...input, pets, places, plans, logs, events, plantings, today } as T;
}

export function parseKeysMine(raw: unknown): KeyMine {
  const json = asObject(raw);
  if (!json) return emptyMine();
  const meRaw = asObject(json.me);
  const me = meRaw
    ? myFarm(text(meRaw, "user_id"), text(meRaw, "name"), text(meRaw, "avatar_path"), text(meRaw, "household_head"))
    : myFarm("", "", "", "");
  const keys: KeyOption[] = [];
  const array = Array.isArray(json.keys) ? json.keys : [];
  for (const row of array) {
    const held = parseHeld(row, me.userId, me.householdHead);
    if (held) keys.push(held);
  }
  return { me, keys, kid: flagValue(json.kid), aiBlocked: flagValue(json.ai_blocked) };
}

function planAllowed(plan: CarePlanRow, petIds: Set<string>, myFarmSelected: boolean): boolean {
  const petId = (plan.pet_id ?? "").trim();
  if (!petId) return myFarmSelected;
  return petIds.has(petId);
}

function scopeToday(today: TodayBoard | null | undefined, petIds: Set<string>, placeIds: Set<string>, myFarmSelected: boolean): TodayBoard | null | undefined {
  if (!today) return today;
  return {
    ...today,
    todos: today.todos.filter((todo) => {
      if (todo.petId) return petIds.has(todo.petId);
      if (todo.areaId && placeIds.has(todo.areaId)) return true;
      return myFarmSelected;
    }),
  };
}

function keyOnly(pet: PetRow, mine: KeyMine): boolean {
  if (ownedOrHousehold(pet, mine)) return false;
  return mine.keys.some((key) => petOnKey(pet, key));
}

function ownedOrHousehold(pet: PetRow, mine: KeyMine): boolean {
  const owner = (pet.owner_user_id ?? "").trim();
  if (!owner) return true;
  if (mine.me.userId && mine.me.userId === owner) return true;
  if (mine.me.householdHead && mine.me.householdHead === owner) return true;
  const preset = String(pet.profile_fields?.share_preset ?? "").trim().toLowerCase();
  return preset === "family" || preset === "child";
}

function ownedPlace(userId: string | null | undefined, mine: KeyMine): boolean {
  const owner = (userId ?? "").trim();
  if (!owner) return true;
  if (mine.me.userId && mine.me.userId === owner) return true;
  return Boolean(mine.me.householdHead) && mine.me.householdHead === owner;
}

function parseHeld(raw: unknown, userId: string, head: string): KeyOption | null {
  const json = asObject(raw);
  if (!json) return null;
  const contractId = text(json, "contract_id");
  if (!contractId) return null;
  const loc = asObject(json.location);
  const owner = asObject(json.owner);
  const pets = parsePets(json.pets);
  let petIds = strings(json.pet_ids);
  if (petIds.length === 0) petIds = pets.map((pet) => pet.id);
  const kind = text(json, "kind");
  const role = text(json, "role_label") || kind;
  return {
    contractId,
    kind,
    scopeMode: text(json, "scope_mode"),
    scopes: asObject(json.scopes),
    endAt: Date.parse(text(json, "end_at")) || 0,
    locationId: loc ? text(loc, "id") : "",
    locationName: loc ? text(loc, "name") : "",
    petIds,
    pets,
    ownerId: owner ? text(owner, "id") : "",
    ownerName: owner ? text(owner, "name") : "",
    ownerAvatar: owner ? text(owner, "avatar_path") : "",
    roleLabel: role,
    userId,
    householdHead: head,
  };
}

function parsePets(raw: unknown): KeyPet[] {
  if (!Array.isArray(raw)) return [];
  const out: KeyPet[] = [];
  for (const row of raw) {
    const json = asObject(row);
    if (!json) continue;
    const id = text(json, "id");
    if (id) out.push({ id, name: text(json, "name") });
  }
  return out;
}

function strings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((value) => String(value ?? "").trim()).filter((value) => value && value.toLowerCase() !== "null");
}

function flag(option: KeyOption, dotted: string): boolean {
  const scopes = option.scopes;
  if (!scopes) return false;
  if (scopes[dotted] === true) return true;
  const dot = dotted.indexOf(".");
  if (dot <= 0) return false;
  const nested = asObject(scopes[dotted.slice(0, dot)]);
  return Boolean(nested && nested[dotted.slice(dot + 1)] === true);
}

function flagValue(value: unknown): boolean {
  return value === true;
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value == null) return "";
  const out = String(value).trim();
  return out.toLowerCase() === "null" ? "" : out;
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function endedCopy(owner: string): string {
  const name = owner.trim();
  if (!name) return "Key ended";
  return `Your key to ${name}'s farm ended`;
}
