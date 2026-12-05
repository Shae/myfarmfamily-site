/**
 * Animals list buckets, search, and filters.
 * AnimalDao.java and AnimalListFragment.applyList at 415d6522.
 * AnimalSearch.haystack / matches and AnimalCatalogSearch.normalize.
 */

export type AnimalBucket = "active" | "former" | "trash";
export type Ownership = "all" | "mine" | "shared";
export type SortKey = "name" | "name_desc" | "newest" | "oldest" | "location";

export const SORT_KEYS: SortKey[] = ["name", "name_desc", "newest", "oldest", "location"];

export const SORT_LABELS: Record<SortKey, string> = {
  name: "Name A–Z",
  name_desc: "Name Z–A",
  newest: "Newest",
  oldest: "Oldest",
  location: "Place",
};

export const EMPTY_COPY = {
  activeTitle: "No animals yet",
  activeBody: "Tap + when you are ready to add one. Name and type is enough to start.",
  kidBody: "Animals you already added will show up here.",
  formerTitle: "Nothing in Archived",
  formerBody: "Transferred archives and stubs, plus pets you archived, live here.",
  trashTitle: "Pending removal is empty",
  trashBody: "Removed pets sit here until the grace period ends. Restore puts them in Archived, not the working list.",
  searchTitle: "No matches",
  searchBody: (query: string) => `No pets match “${query}” with the current filters.`,
};

export type AnimalListRow = {
  id: string;
  name: string;
  status: string | null;
  archived: boolean | null;
  deceased?: boolean | null;
  is_stub: boolean;
  server_purged_at: string | null;
  merged_into: string | null;
  /** pets.payload.purge_at, millis. Trash requires this to be > 0. */
  purge_at?: number | null;
  /** Location id. Cloud sync stores the current farm in farm_id, which is location_id. */
  farm_id?: string | null;
  payload_purged?: boolean | null;
};

export type ListPet = AnimalListRow & {
  createdAt: number;
  typeKey: string;
  typeLabel: string;
  /** Animal group for AnimalTypeIcons, not the group boolean used by search. */
  animalGroup: string;
  placeId: string;
  areaId: string;
  shared: boolean;
  group: boolean;
  nickname: string;
  petCode: string;
  typeText: string;
  breed: string;
  colors: string;
  microchip: string;
  license: string;
  ownerUserId: string;
  ownerName: string;
  ownerInFamily: boolean;
  headCount?: number;
  epet?: boolean;
  birthday?: string | null;
  sex?: string | null;
  payload?: Record<string, unknown> | null;
};

export function animalPageHref(id: string): string {
  return `/app/animal/?id=${encodeURIComponent(id)}`;
}

/**
 * FarmRepository.ensureLocked / currentId at 415d6522.
 * Order: a ?farm= id that is one of this user's Places, then a stored id that still
 * exists, then FarmDao.all().get(0) (ORDER BY name COLLATE NOCASE).
 * write is set only when the user picks a Place. A fallback is never stored.
 * The list does not keep its own key: dashboard, calendar, garden, and map hold
 * their Place in component state, so this page uses the URL, then first-by-name.
 */
export function resolveCurrentFarm(
  places: readonly { id: string; name?: string | null }[],
  asked?: string | null,
  stored?: string | null,
  picked?: string | null,
): { id: string | null; write: string | null } {
  const rows = placesByName(places);
  const known = new Set(rows.map((place) => place.id));
  const request = knownPlace(asked, known);
  const saved = knownPlace(stored, known);
  const choice = knownPlace(picked, known);
  return { id: request ?? saved ?? rows[0]?.id ?? null, write: choice };
}

export function currentFarmId(
  places: readonly { id: string; name?: string | null }[],
  asked?: string | null,
  stored?: string | null,
): string | null {
  return resolveCurrentFarm(places, asked, stored).id;
}

function placesByName(places: readonly { id: string; name?: string | null }[]): { id: string; name: string }[] {
  return places
    .map((place) => ({ id: (place.id ?? "").trim(), name: (place.name ?? "").trim() }))
    .filter((place) => place.id)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id));
}

function knownPlace(value: string | null | undefined, known: ReadonlySet<string>): string | null {
  const id = (value ?? "").trim();
  if (!id || id.toLowerCase() === "all" || !known.has(id)) return null;
  return id;
}

export type MinePlan = {
  petId: string | null;
  assigneeUserId: string | null;
  assigneeKidKeyId: string | null;
};

/** Chores.isMine. A kid profile matches the kid key only. A person matches the user id. Unassigned is not mine. */
export function planIsMine(plan: MinePlan, userId: string, kidKeyId = ""): boolean {
  const kid = kidKeyId.trim();
  const planKid = (plan.assigneeKidKeyId ?? "").trim();
  const planUser = (plan.assigneeUserId ?? "").trim();
  if (kid) return planKid.length > 0 && kid.toLowerCase() === planKid.toLowerCase();
  const me = userId.trim();
  if (!me || !planUser) return false;
  return me.toLowerCase() === planUser.toLowerCase();
}

/**
 * Chores.onlyMinePets. A pet stays only when it has at least one assigned plan and every
 * assigned plan is mine. Unassigned plans count neither way. mine.removeAll(others).
 */
export function onlyMinePets(plans: readonly MinePlan[], userId: string, kidKeyId = ""): Set<string> {
  const mine = new Set<string>();
  const others = new Set<string>();
  for (const plan of plans) {
    const petId = (plan.petId ?? "").trim();
    if (!petId) continue;
    const assigned = (plan.assigneeUserId ?? "").trim() || (plan.assigneeKidKeyId ?? "").trim();
    if (!assigned) continue;
    (planIsMine(plan, userId, kidKeyId) ? mine : others).add(petId);
  }
  for (const id of others) mine.delete(id);
  return mine;
}

/** AnimalDao observeActiveAll / observeArchivedAll / observeTrashOnFarm. Stubs are not Former by themselves. */
export function animalBucket(row: AnimalListRow, currentFarmId?: string | null): AnimalBucket | null {
  if (row.server_purged_at || row.merged_into || row.payload_purged) return null;
  const status = (row.status ?? "").toLowerCase();
  const archived = row.archived === true;
  if (status === "removed") {
    const purge = Number(row.purge_at ?? 0);
    const farm = (row.farm_id ?? "").trim();
    const current = (currentFarmId ?? "").trim();
    if (!(purge > 0) || !current || farm !== current) return null;
    return "trash";
  }
  if (archived) return "former";
  if (status === "transferred") return null;
  return "active";
}

export function filterAnimals<T extends AnimalListRow>(rows: T[], bucket: AnimalBucket, currentFarmId?: string | null): T[] {
  const kept = rows.filter((row) => animalBucket(row, currentFarmId) === bucket);
  if (bucket === "trash") {
    return kept.sort((a, b) => (Number(a.purge_at ?? 0) - Number(b.purge_at ?? 0)) || byName(a, b));
  }
  return kept.sort(byName);
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

export function normalizeSort(sort: string | null | undefined): SortKey {
  if (sort === "name_desc" || sort === "newest" || sort === "oldest" || sort === "location") return sort;
  return "name";
}

export function normalizeOwnership(value: string | null | undefined): Ownership {
  if (value === "mine" || value === "shared") return value;
  return "all";
}

export function normalizeSearch(raw: string | null | undefined): string {
  if (!raw) return "";
  const decomposed = raw.normalize("NFD");
  let out = "";
  for (const char of decomposed) {
    if (/\p{M}/u.test(char)) continue;
    if (/[\p{L}\p{N}]/u.test(char)) out += char.toLowerCase();
    else if (/\s/u.test(char) || char === "-" || char === "'") out += " ";
  }
  return out.trim().replace(/ +/g, " ");
}

/** AnimalSearch.haystack. Place is omitted: the list calls matches() with a null place name. */
export function searchHaystack(pet: Pick<ListPet, "name" | "nickname" | "petCode" | "typeText" | "group" | "breed" | "colors" | "microchip" | "license" | "shared">): string {
  const parts = [pet.name, pet.nickname, pet.petCode, pet.typeText, pet.group ? "group herd flock" : "", pet.breed, pet.colors];
  if (!pet.shared) parts.push(pet.microchip, pet.license);
  return parts.map((part) => normalizeSearch(part)).filter(Boolean).join(" ");
}

export function searchMatches(pet: Parameters<typeof searchHaystack>[0], query: string): boolean {
  const q = normalizeSearch(query).trim();
  if (!q) return true;
  const hay = searchHaystack(pet);
  return q.split(/\s+/).every((token) => hay.includes(token));
}

export function sortPets<T extends Pick<ListPet, "name" | "createdAt" | "farm_id">>(
  rows: T[],
  sort: string | null | undefined,
  farmNames: ReadonlyMap<string, string> | Record<string, string>,
): T[] {
  const key = normalizeSort(sort);
  const nameOf = (farmId: string | null | undefined) => {
    const id = (farmId ?? "").trim();
    const named = farmNames instanceof Map ? farmNames.get(id) : farmNames[id as keyof typeof farmNames];
    return (named ?? id).trim() || id;
  };
  return [...rows].sort((a, b) => {
    if (key === "name_desc") return byName(b, a);
    if (key === "newest" || key === "oldest") {
      const cmp = key === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
      return cmp !== 0 ? cmp : byName(a, b);
    }
    if (key === "location") {
      const cmp = nameOf(a.farm_id).localeCompare(nameOf(b.farm_id), undefined, { sensitivity: "base" });
      return cmp !== 0 ? cmp : byName(a, b);
    }
    return byName(a, b);
  });
}

export type AreaNode = { id: string; parentId: string | null };

export function areaWithDescendants(roots: readonly string[], areas: readonly AreaNode[]): Set<string> {
  const children = new Map<string, string[]>();
  for (const area of areas) {
    const parent = (area.parentId ?? "").trim();
    if (!parent) continue;
    const list = children.get(parent) ?? [];
    list.push(area.id);
    children.set(parent, list);
  }
  const out = new Set<string>();
  const stack = roots.map((id) => id.trim()).filter(Boolean);
  let guard = 0;
  while (stack.length > 0 && guard++ < 4000) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    for (const child of children.get(id) ?? []) stack.push(child);
  }
  return out;
}

export type ListFilters = {
  assignedMine: boolean;
  minePetIds: ReadonlySet<string>;
  types: ReadonlySet<string>;
  farms: ReadonlySet<string>;
  places: ReadonlySet<string>;
  areas: ReadonlySet<string>;
  tags: ReadonlySet<string>;
  tagsByPet: ReadonlyMap<string, readonly string[]>;
  ownership: Ownership;
  sort: SortKey;
  farmNames: ReadonlyMap<string, string> | Record<string, string>;
  query: string;
  caringPetIds: ReadonlySet<string>;
};

export function applyAnimalFilters<T extends ListPet>(rows: T[], filters: ListFilters, bucket: AnimalBucket): T[] {
  let shown = rows;
  if (bucket !== "trash") {
    shown = shown.filter((pet) => {
      if (filters.ownership === "mine" && pet.shared) return false;
      if (filters.ownership === "shared" && !pet.shared) return false;
      return true;
    });
    shown = sortPets(shown, filters.sort, filters.farmNames);
    const narrowing =
      filters.assignedMine ||
      filters.types.size > 0 ||
      filters.farms.size > 0 ||
      filters.places.size > 0 ||
      filters.areas.size > 0 ||
      filters.tags.size > 0;
    if (narrowing) {
      shown = shown.filter((pet) => {
        if (filters.assignedMine && !filters.minePetIds.has(pet.id)) return false;
        if (filters.types.size > 0 && !filters.types.has(pet.typeKey.toLowerCase())) return false;
        if (filters.farms.size > 0 && !filters.farms.has((pet.farm_id ?? "").trim())) return false;
        if (filters.places.size > 0 && !filters.places.has(pet.placeId.trim())) return false;
        if (filters.areas.size > 0 && !filters.areas.has(pet.areaId.trim())) return false;
        if (filters.tags.size > 0) {
          const have = filters.tagsByPet.get(pet.id) ?? [];
          if (![...filters.tags].some((id) => have.includes(id))) return false;
        }
        return true;
      });
    }
    if (bucket === "active" && filters.ownership === "all") {
      shown = shown.filter((pet) => !filters.caringPetIds.has(pet.id));
    }
  }
  if (filters.query.trim()) shown = shown.filter((pet) => searchMatches(pet, filters.query));
  return shown;
}

export function orderTypesRecent(ids: string[], recent: readonly string[]): string[] {
  const want = new Set(ids);
  const out: string[] = [];
  for (const id of recent) {
    const key = id.trim().toLowerCase();
    if (key && want.has(key) && !out.includes(key)) out.push(key);
  }
  for (const id of ids) if (!out.includes(id)) out.push(id);
  return out;
}

export type Choice = { id: string; label: string };

export function filterChoices(
  source: readonly ListPet[],
  selected: { types: ReadonlySet<string>; farms: ReadonlySet<string>; places: ReadonlySet<string>; areas: ReadonlySet<string>; tags: ReadonlySet<string>; ownership: Ownership },
  catalogs: {
    trash: boolean;
    many: boolean;
    places: readonly Choice[];
    areas: readonly Choice[];
    tags: readonly Choice[];
    recentTypes: readonly string[];
  },
): { show: boolean; count: number; types: Choice[]; farms: Choice[]; places: Choice[]; areas: Choice[]; tags: Choice[]; shared: boolean; owned: boolean } {
  const kinds = new Map<string, string>();
  const placeIds = new Set<string>();
  const areaIds = new Set<string>();
  let anyShared = false;
  const placeName = new Map(catalogs.places.map((row) => [row.id, row.label]));
  const areaName = new Map(catalogs.areas.map((row) => [row.id, row.label]));
  for (const pet of source) {
    const key = pet.typeKey.trim().toLowerCase();
    if (key && !kinds.has(key)) kinds.set(key, pet.typeLabel || key);
    if (pet.shared) anyShared = true;
    if (pet.placeId && placeName.has(pet.placeId)) placeIds.add(pet.placeId);
    if (pet.areaId && areaName.has(pet.areaId)) areaIds.add(pet.areaId);
  }
  const types =
    catalogs.trash || (kinds.size <= 1 && selected.types.size === 0)
      ? []
      : orderTypesRecent([...kinds.keys()], catalogs.recentTypes).map((id) => ({ id, label: kinds.get(id) || id }));
  const farms = catalogs.trash || selected.farms.size === 0 ? [] : [...catalogs.places];
  const places =
    catalogs.trash || (placeIds.size <= 1 && selected.places.size === 0)
      ? []
      : [...placeIds].map((id) => ({ id, label: placeName.get(id) || id }));
  const areas =
    catalogs.trash || (areaIds.size === 0 && selected.areas.size === 0)
      ? []
      : [...areaIds].map((id) => ({ id, label: areaName.get(id) || id }));
  const tags = catalogs.trash || (catalogs.tags.length === 0 && selected.tags.size === 0) ? [] : catalogs.tags.map((row) => ({ ...row }));
  const shared = !catalogs.trash && (anyShared || selected.ownership === "shared");
  const owned = !catalogs.trash && selected.ownership === "mine";
  const count =
    selected.types.size +
    selected.farms.size +
    selected.places.size +
    selected.areas.size +
    selected.tags.size +
    (selected.ownership === "shared" ? 1 : 0) +
    (selected.ownership === "mine" ? 1 : 0);
  const any = types.length > 0 || farms.length > 0 || places.length > 0 || areas.length > 0 || tags.length > 0 || shared || owned;
  return { show: !catalogs.trash && (catalogs.many || any || count > 0), count, types, farms, places, areas, tags, shared, owned };
}

export type AccessGrant = {
  id: string;
  ownerUserId: string;
  granteeUserId: string;
  status: string;
  petIds: string[];
  startsAt: number;
  expiresAt: number;
};

export function grantActive(grant: AccessGrant, now: number): boolean {
  const status = grant.status.trim().toLowerCase();
  if (status !== "active") return false;
  return !(grant.expiresAt > 0 && grant.expiresAt <= now);
}

export function grantIncoming(grant: AccessGrant, me: string): boolean {
  const self = me.trim();
  if (!self || grant.ownerUserId.trim() === self) return false;
  return grant.granteeUserId.trim() === self;
}

/** PetAccessGrant.countdownToken, then access_standing / access_starts_accept / access_left. */
export function countdownLabel(grant: AccessGrant, now: number): string {
  const status = grant.status.trim().toLowerCase();
  if (status !== "pending" && status !== "active") return "";
  if (grant.expiresAt > 0 && grant.expiresAt <= now) return "";
  if (status === "pending" && grant.startsAt <= 0) return "Starts when they accept";
  if (grant.expiresAt <= 0) return "Standing";
  const left = grant.expiresAt - Math.max(now, 0);
  if (left <= 0) return "";
  const days = Math.floor(left / 86_400_000);
  const hours = Math.floor(left / 3_600_000) - days * 24;
  if (days > 0) return `${days}d ${hours}h left`;
  const minutes = Math.floor(left / 60_000) - Math.floor(left / 3_600_000) * 60;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}

export function caringPetIds(grants: readonly AccessGrant[], me: string, now: number): Set<string> {
  const ids = new Set<string>();
  for (const grant of grants) {
    if (!grantIncoming(grant, me) || !grantActive(grant, now)) continue;
    for (const id of grant.petIds) if (id) ids.add(id);
  }
  return ids;
}

/** OwnedByRule.shows. Family plan only, and not for the viewer or a household member. */
export function ownedByLine(pet: Pick<ListPet, "ownerUserId" | "ownerName" | "ownerInFamily">, me: string, familyPlan: boolean): string | null {
  if (!familyPlan || pet.ownerInFamily) return null;
  const owner = pet.ownerUserId.trim();
  const self = me.trim();
  if (!owner || !self || owner === self) return null;
  const name = pet.ownerName.trim();
  if (!name) return null;
  return `Owned by ${name}`;
}

export function payloadNumber(payload: Record<string, unknown> | null | undefined, key: string): number {
  const value = payload?.[key];
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : 0;
  return Number.isFinite(number) ? number : 0;
}

export function payloadText(payload: Record<string, unknown> | null | undefined, key: string): string {
  const value = payload?.[key];
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function payloadFlag(payload: Record<string, unknown> | null | undefined, key: string): boolean {
  const value = payload?.[key];
  return value === true || value === "true" || value === 1;
}
