/** Add-pet gates from AnimalDao.countSlotPets, Entitlements.assertCanAddPet, and MainActivity.showPetSlotsFull. App @ 415d6522. */

export type SlotPet = {
  archived?: boolean | null;
  status?: string | null;
  purged?: boolean;
  shared?: boolean;
};

/** Live slots. Archived, purged, transferred, removed, and shared-with-me rows do not count. */
export function countsTowardSlot(pet: SlotPet): boolean {
  if (pet.archived || pet.purged || pet.shared) return false;
  const status = (pet.status ?? "").trim().toLowerCase();
  return status !== "transferred" && status !== "removed";
}

export type SlotLimits = {
  used: number;
  maxPets: number;
  unlimited: boolean;
  poolTotal: number;
  poolOthers: number;
};

/** Entitlements.assertCanAddPet: used < max. A family pool uses capacity minus the rest of the family. Unlimited always allows. */
export function canAddPet(limits: SlotLimits): boolean {
  if (limits.unlimited) return true;
  return limits.used < ownMax(limits);
}

function ownMax(limits: SlotLimits): number {
  if (limits.poolTotal > 0) return Math.max(0, limits.poolTotal - Math.max(0, limits.poolOthers));
  return Math.max(0, limits.maxPets);
}

/** slots_full_message, or slots_full_message_family when the account is in a stall pool. */
export function slotsFullMessage(limits: SlotLimits): string {
  if (limits.poolTotal > 0) {
    const used = Math.max(0, limits.used) + Math.max(0, limits.poolOthers);
    return `Your family is using ${used} of ${limits.poolTotal} stalls`;
  }
  return `You're using ${Math.max(0, limits.used)} of ${Math.max(0, limits.maxPets)} pet slots`;
}

export const ADD_PET = "Add pet";
export const RECEIVE_PETS = "Receive pets (scan)";
export const NAME_REQUIRED = "Name is required.";
export const TYPE_REQUIRED = "Pick or type a pet type.";
export const SPECIES_REQUIRED = "Pick what kind of animal this is.";
export const GROUP_COUNT_REQUIRED = "A group needs a starting count.";
export const SLOTS_DISMISS = "Dismiss";
export const STORE = "Store";

/**
 * FamilyRepository.mainPlaceId. The family_main_place() reply's location_id
 * when in_family is true, otherwise empty.
 */
export function familyMainPlaceId(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  const row = raw as { in_family?: unknown; location_id?: unknown };
  if (row.in_family !== true) return "";
  return typeof row.location_id === "string" ? row.location_id.trim() : "";
}

/**
 * AddAnimalFragment.applyLocationDefault. The family main Place when it is in
 * the list. When that id is set but not in the list, leave it empty so the
 * server files the pet there. When there is no main Place, Location.homeId.
 */
export function defaultPlaceId(places: { id: string; name: string }[], mainId = ""): string {
  const main = mainId.trim();
  if (main) return places.some((place) => place.id === main) ? main : "";
  const home = places.find((place) => place.name.trim().toLowerCase() === "home");
  return home?.id ?? "";
}

export type ParentCandidate = {
  id: string;
  name: string;
  sex?: string | null;
  archived?: boolean | null;
  status?: string | null;
  purged?: boolean;
  animalGroup?: string | null;
  typeId?: string | null;
  typeKey?: string | null;
};

/**
 * FamilyTreeLink.pickerSameKind. Active present pets, never this pet.
 * Mom is female, unknown, or blank. Dad is male, unknown, or blank (sireSexOk).
 * Same animal group, and the same species by type id or type key.
 */
export function parentChoices(
  pets: ParentCandidate[],
  slot: "dam" | "sire",
  subject: { id?: string; animalGroup: string; typeId: string; typeKey: string },
): ParentCandidate[] {
  const wantGroup = subject.animalGroup.trim().toLowerCase();
  const wantId = subject.typeId.trim();
  const wantKey = subject.typeKey.trim().toLowerCase();
  return pets.filter((pet) => {
    if (subject.id && pet.id === subject.id) return false;
    if (pet.archived || pet.purged) return false;
    const status = (pet.status ?? "").trim().toLowerCase();
    if (status === "removed" || status === "transferred" || status === "purged") return false;
    const sex = (pet.sex ?? "").trim().toLowerCase();
    if (slot === "dam") {
      if (sex && sex !== "female" && sex !== "unknown") return false;
    } else if (sex && sex !== "male" && sex !== "unknown") return false;
    const haveGroup = (pet.animalGroup ?? "").trim().toLowerCase();
    if (wantGroup && wantGroup !== "unknown" && haveGroup && haveGroup !== "unknown" && wantGroup !== haveGroup) return false;
    if (!wantId && !wantKey) return true;
    const haveId = (pet.typeId ?? "").trim();
    const haveKey = (pet.typeKey ?? "").trim().toLowerCase();
    if (wantId && haveId && wantId === haveId) return true;
    if (wantKey && haveKey && wantKey === haveKey) return true;
    return false;
  });
}

/** stall_pool(): a family pool uses capacity and the other members' pets. Own plan numbers stay on plan_status. */
export function stallPoolLimits(raw: { pooled?: boolean; capacity?: number; others?: number } | null | undefined): {
  poolTotal: number;
  poolOthers: number;
} {
  const capacity = Math.max(0, Number(raw?.capacity) || 0);
  if (!raw?.pooled || capacity <= 0) return { poolTotal: 0, poolOthers: 0 };
  return { poolTotal: capacity, poolOthers: Math.max(0, Number(raw.others) || 0) };
}

/** AnimalGroup.usesHatchDate. */
export function usesHatchDate(group: string): boolean {
  const key = group.trim().toLowerCase();
  return key === "bird" || key === "reptile" || key === "amphibian" || key === "fish" || key === "insect" || key === "invertebrate";
}

export type AddPetInput = {
  name: string;
  nickname: string;
  group: boolean;
  typeLabel: string;
  typeId: string;
  animalGroup: string;
  breedLabel: string;
  breedId: string;
  sex: "female" | "male" | "unknown";
  birthday: string;
  locationId: string;
  headCount: number;
  female: number;
  male: number;
  originNotes: string;
  damPetId: string;
  damName: string;
  sirePetId: string;
  sireName: string;
};

/** AddAnimalFragment.formValid. Name, a real type (group not unknown), and a group count of at least 1. */
export function addPetError(input: AddPetInput): string | null {
  if (!input.name.trim()) return NAME_REQUIRED;
  if (!input.typeLabel.trim()) return TYPE_REQUIRED;
  if (!input.animalGroup.trim() || input.animalGroup.trim().toLowerCase() === "unknown") return SPECIES_REQUIRED;
  if (input.group && !(input.headCount >= 1)) return GROUP_COUNT_REQUIRED;
  return null;
}

/** GroupCount.unknownRemainder. */
export function unknownRemainder(total: number, female: number, male: number): number {
  return Math.max(0, total - Math.max(0, female) - Math.max(0, male));
}

/** Date-only birthday as UTC noon millis so the server date stays that calendar day. */
export function birthdayMillis(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return 0;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
}

/**
 * Insert body. kind and breed are payload keys only.
 * pets_sync_core_columns copies them onto the columns.
 */
export function addPetRow(input: AddPetInput): {
  name: string;
  location_id: string | null;
  animal_group: string;
  animal_type_id: string | null;
  dam_pet_id: string | null;
  dam_name: string | null;
  sire_pet_id: string | null;
  sire_name: string | null;
  payload: Record<string, unknown>;
} {
  const group = input.group;
  const head = group ? Math.max(0, Math.floor(input.headCount)) : 1;
  const female = group ? Math.max(0, Math.floor(input.female)) : 0;
  const male = group ? Math.max(0, Math.floor(input.male)) : 0;
  const payload: Record<string, unknown> = {
    kind: group ? "group" : "individual",
    type: input.typeLabel.trim(),
    common_name: input.typeLabel.trim(),
    sex: input.sex,
    head_count: head,
    nickname: input.nickname.trim(),
    origin_notes: input.originNotes.trim(),
    animal_group: input.animalGroup.trim().toLowerCase(),
    count_female: female,
    count_male: male,
    count_unknown: group ? unknownRemainder(head, female, male) : 0,
  };
  const typeId = input.typeId.trim();
  if (typeId) {
    payload.species_id = typeId;
    payload.animal_type_id = typeId;
  }
  const breed = input.breedLabel.trim();
  if (breed) payload.breed = breed;
  const breedId = input.breedId.trim();
  if (breedId) payload.breed_id = breedId;
  const born = birthdayMillis(input.birthday);
  if (born > 0) payload.birthday_millis = born;
  if (input.damPetId.trim()) payload.dam_pet_id = input.damPetId.trim();
  if (input.damName.trim()) payload.dam_name = input.damName.trim();
  if (input.sirePetId.trim()) payload.sire_pet_id = input.sirePetId.trim();
  if (input.sireName.trim()) payload.sire_name = input.sireName.trim();
  return {
    name: input.name.trim(),
    location_id: input.locationId.trim() || null,
    animal_group: input.animalGroup.trim().toLowerCase(),
    animal_type_id: typeId || null,
    dam_pet_id: input.damPetId.trim() || null,
    dam_name: input.damName.trim() || null,
    sire_pet_id: input.sirePetId.trim() || null,
    sire_name: input.sireName.trim() || null,
    payload,
  };
}
