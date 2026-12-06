import { birthdayMillis, unknownRemainder, usesHatchDate } from "./add-pet";

/**
 * Edit-pet form. App @ 415d6522:
 * AnimalFormFragment tabs, AnimalFormSave dirty merge, PetPayload.encode,
 * CloudPets.updateFields (animal_breed_id), CloudPets.setProfileFields,
 * CloudPets.setHeadCount.
 *
 * Strings: strings_animal_form.xml, strings.xml, base_fields.json.
 */

export const PET_FORM = {
  title: (name: string) => `Edit ${name}`,
  basics: "Basics",
  identity: "Identity",
  body: "Body & Health",
  origin: "Origin & Family",
  place: "Place & Status",
  changes: (n: number) => `${n} changes`,
  changeOne: "1 change",
  noPermission: "You don't have permission to edit this animal",
  nameRequired: "Name is required.",
  photo: "Photo",
  photoChange: "Change photo",
  identify: "Identify from photo",
  crop: "Crop",
  notOnWeb: "Not on the web yet. Use the My Farm Family mobile app for now.",
  name: "Name",
  nickname: "Nickname",
  nicknameHelp: "A pet name or barn name; the main name stays on papers and lists.",
  headCount: "Head count",
  female: "Female",
  male: "Male",
  unknown: "Unknown",
  sex: "Sex",
  sexHelp:
    "♀ Female, ♂ Male, ? Unknown.\n\nUse Unknown if you're not sure yet, or for animals where sex doesn't apply or isn't tracked, like snails, worms, some fish, or a whole hive.",
  canReproduce: "Can reproduce?",
  canReproduceHelp:
    "Choose No if this animal is spayed, neutered, castrated or can't breed for another reason. Choose Unknown if you're not sure. Animals marked No can't be added to a breeding record as a female or sire.",
  yes: "Yes",
  no: "No",
  becauseFixed: "Because spayed/neutered",
  birthday: "Birthday",
  hatch: "Hatch date",
  birthdayHelp: "Use an estimate if you're not sure; the age updates on its own.",
  typedAge: "Age if birthday unknown",
  dateFuture: "That date can't be in the future.",
  petId: "Pet AppID",
  petIdHelp: "The app's own ID for this animal, used for sharing and transfers. It isn't a tag number and can't be changed.",
  notAssigned: "Not assigned yet",
  copy: "Copy",
  copied: "Copied",
  identification: "Identification",
  microchip: "Microchip",
  microchipHelp: "The number on the chip's paperwork or from a vet scan, usually 15 digits.",
  microchipHint: "Chip number",
  microchipWarn: "Microchip numbers are usually 9, 10, or 15 characters.",
  license: "ID tag / license",
  licenseHelp: "The city or county license or tag number.",
  licenseHint: "Tag or license #",
  colors: "Colors / markings",
  colorsHelp: "Coat color and any marks that tell this animal apart, like a white blaze.",
  physical: "Physical description",
  physicalHelp: "Anything else that identifies this animal, like scars or ear notches.",
  allergies: "Allergies",
  allergiesHelp: "Foods, meds or materials that cause a reaction.",
  allergiesHint: "e.g. chicken, penicillin",
  attitude: "Temperament",
  attitudeHelp: "How this animal behaves with people and other animals, so handlers know what to expect.",
  attitudeHint: "e.g. shy, friendly",
  vet: "Primary vet",
  vetHelp: "The vet or clinic you usually use for this animal.",
  health: "Health history",
  healthHelp: "Lasting conditions or past surgeries worth knowing; day-to-day health goes in logs.",
  insurance: "Insurance",
  legacy: (value: string) => `Legacy: ${value}`,
  legacyNotes: "Legacy notes",
  legacyMeds: "Legacy meds",
  mom: "Mom",
  dad: "Dad",
  momGroup: "Mom (if known)",
  dadGroup: "Dad (if known)",
  parentHelp: "Pick from your animals to link family trees, or just type a name.",
  bornFrom: "Born from a logged breeding",
  originNotes: "Origin notes",
  originHelp: "Where this animal came from: breeder, seller, rescue or hatch details.",
  location: "Place",
  locationHelp: "Where this animal lives; people you share that place with can see it.",
  noPlace: "No place",
  deceased: "Deceased",
  deceasedHelp: "Marks this animal as passed away; its records stay, and reminders stop.",
  deceasedConfirm: "Mark this animal as passed away? Records stay, and reminders stop.",
  archived: "Archived",
  archivedHelp: "Hides this animal from everyday lists without deleting anything.",
  archiveReason: "Archive reason",
  weightUnit: "Weight unit",
  weightHelp: "Saving a new weight also adds a point to the weight chart.",
  formUsed: (title: string, how: string) => `Form used: ${title} (${how})`,
  formAuto: "auto",
  formPinned: "pinned",
  formHelp: "These fields come from the animal type; change the type on Basics, or pick a different form here.",
  changeForm: "Change",
  automatic: "Automatic",
  hiddenTitle: (n: number) => `Hidden fields (${n})`,
  save: "Save",
  cancel: "Cancel",
  ok: "OK",
  moveTitle: (pet: string, place: string) => `Move ${pet} to ${place}?`,
  moveBody: (place: string) => `Saving moves this pet now. People who share ${place} will see it there.`,
  moveConfirm: "Move",
  moveNoneTitle: (pet: string, place: string) => `Remove ${pet} from ${place}?`,
  moveNoneBody: "Saving takes this pet out of that place now; it goes back to your Home place.",
  group: "1) Animal group",
  type: "2) Type",
  breed: "3) Breed",
  select: "Select",
  tags: "Tags",
  clear: "Clear",
  tagsNeed: "Save this pet to your account, then you can add tags.",
} as const;

export type FormTab = "basics" | "identity" | "body" | "origin" | "kind" | "place";

export const WEIGHT_UNITS = ["lb", "oz", "kg", "g"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

const KG_PER_LB = 0.45359237;

const LIMITS: Record<string, number> = {
  name: 60,
  nickname: 60,
  colors_markings: 200,
  physical_description: 1000,
  allergies: 200,
  attitude: 200,
  health_history: 2000,
  origin_notes: 1000,
  archive_reason: 200,
  microchip: 32,
  license: 40,
  typed_age: 40,
};

const LIVESTOCK = new Set([
  "cattle", "cow", "goat", "sheep", "pig", "hog", "horse", "donkey", "mule", "llama", "alpaca",
  "bison", "yak", "camel", "water-buffalo", "chicken", "duck", "turkey", "goose", "guineafowl",
  "guinea-fowl", "quail",
]);

const IDENTITY_IDS = new Set([
  "registry", "registration_number", "leg_band", "ear_tag", "eid_tag", "scrapie_tag", "tattoo",
  "ear_tattoo", "ear_notch", "brand", "brand_marks", "arba_registered", "rabies_tag", "cites_permit",
  "permit", "id_tag",
]);

const BODY_IDS = new Set([
  "height", "height_withers", "length", "length_height", "coat", "coat_type", "coat_length", "fur_type",
  "fleece", "body_condition", "rabies_date", "rhdv2_date", "fiv_felv", "fiv_status", "felv_status",
  "fiv_felv_tested_on", "mareks", "bangs_vaccine", "cdt_date", "famacha",
]);

const ORIGIN_IDS = new Set(["hatched_from", "weaned_date", "freshened_date"]);

/** base_fields.json extras. AnimalFormPlacement.parseExtras. */
export const BASE_EXTRA_FIELDS: TemplateField[] = [
  choice("acquired_how", "Acquired how", "How this animal joined your farm.", [
    ["born_here", "Born here"], ["bought", "Bought"], ["adopted", "Adopted"], ["rescued", "Rescued"],
    ["gift", "Gift"], ["hatched", "Hatched"], ["other", "Other"],
  ]),
  { id: "acquired_date", label: "Acquired date", type: "date", help: "The day this animal arrived; for groups it's the day the group started." },
  { id: "acquired_from", label: "Acquired from", type: "text", help: "Breeder, seller or shelter name, useful for papers and resale.", placeholder: "Breeder, seller, or shelter" },
  { id: "acquired_price", label: "Purchase price", type: "number", help: "What you paid; private to people who can edit this animal." },
  choice("purpose", "Purpose", "What this animal is mainly kept for; some screens adapt to it.", [
    ["companion", "Companion"], ["working", "Working"], ["show", "Show"], ["breeding", "Breeding"], ["other", "Other"],
  ], "multi"),
  { id: "tattoo", label: "Tattoo", type: "text", help: "Any tattoo or tag number used to identify this animal.", placeholder: "Tattoo ID or location" },
  { id: "ear_tag", label: "Ear tag", type: "text", help: "Any tattoo or tag number used to identify this animal." },
  { id: "insurance_provider", label: "Insurance provider", type: "text", help: "Renewal date can remind you before cover lapses.", placeholder: "Company name" },
  { id: "insurance_policy", label: "Policy number", type: "text", help: "Renewal date can remind you before cover lapses.", placeholder: "Policy #" },
  { id: "insurance_renewal", label: "Renewal date", type: "date", help: "Renewal date can remind you before cover lapses." },
  choice("sale_status", "Sale status", "Lets you track animals you're selling without archiving them yet.", [
    ["not_for_sale", "Not for sale"], ["for_sale", "For sale"], ["reserved", "Reserved"], ["sold", "Sold"],
  ]),
  { id: "deceased_date", label: "Date of death", type: "date", help: "Kept for your records and family tree." },
  { id: "deceased_cause", label: "Cause of death", type: "text", help: "Kept for your records and family tree." },
  { id: "feeding_notes", label: "Feeding notes", type: "text", multiline: true, help: "Step-by-step feeding instructions for anyone caring for this animal." },
];

export type TemplateField = {
  id: string;
  label: string;
  type: string;
  help?: string;
  placeholder?: string;
  multiline?: boolean;
  bind?: string;
  options?: { id: string; label: string }[];
  showWhen?: { field: string; in: string[] };
};

export type PetTemplate = {
  id: string;
  title: string;
  version: number;
  priority: number;
  scope: string;
  covers: { typeIds: string[]; speciesIds: string[]; kinds: string[]; groupKeys: string[] };
  sections: { id: string; title: string; fields: TemplateField[] }[];
};

export type PlacedField = TemplateField & { tab: FormTab; sectionTitle: string; bound: boolean; extra: boolean };

export type PetFormSource = {
  name?: string | null;
  kind?: string | null;
  breed?: string | null;
  sex?: string | null;
  birthday?: string | null;
  weight?: string | null;
  location_id?: string | null;
  area_id?: string | null;
  animal_type_id?: string | null;
  animal_group?: string | null;
  head_count?: number | null;
  deceased?: boolean | null;
  archived?: boolean | null;
  type?: string | null;
  common_name?: string | null;
  pet_code?: string | null;
  payload?: unknown;
  profile_fields?: unknown;
  care_facts?: unknown;
};

export type PetFormDraft = {
  name: string;
  nickname: string;
  group: boolean;
  typeId: string;
  typeLabel: string;
  animalGroup: string;
  breedId: string;
  breedLabel: string;
  sex: "female" | "male" | "unknown";
  canReproduce: "yes" | "no" | "unknown";
  birthday: string;
  typedAge: string;
  weightNumber: string;
  weightUnit: WeightUnit;
  headCount: number;
  female: number;
  male: number;
  microchip: string;
  license: string;
  colors: string;
  physical: string;
  allergies: string;
  attitude: string;
  vetName: string;
  health: string;
  food: string;
  originNotes: string;
  damId: string;
  damName: string;
  sireId: string;
  sireName: string;
  locationId: string;
  areaId: string;
  deceased: boolean;
  archived: boolean;
  archiveReason: string;
  profile: Record<string, unknown>;
  templateId: string;
  templateVersion: number;
  pinTemplate: boolean;
};

export type ProfileRpc = {
  p_pet_id: string;
  p_fields: Record<string, { v: unknown; t: number }>;
  p_template_version?: number;
};

export type HeadRpc = {
  p_pet_id: string;
  p_head_count: number;
  p_female: number;
  p_male: number;
  p_unknown: number;
};

export type PetFormPlan = {
  error: string | null;
  changeCount: number;
  dirty: string[];
  update: Record<string, unknown> | null;
  profileRpc: Omit<ProfileRpc, "p_pet_id"> | null;
  headRpc: Omit<HeadRpc, "p_pet_id"> | null;
};

export function changeLabel(count: number): string {
  return count === 1 ? PET_FORM.changeOne : PET_FORM.changes(count);
}

/** CloudPetAccess.canEditPet. Owner, or an editor who is not a viewer. Frozen pets stay locked. */
export function canEditPet(input: {
  userId?: string | null;
  ownerUserId?: string | null;
  role?: string | null;
  preset?: string | null;
  frozen?: boolean;
}): boolean {
  if (input.frozen) return false;
  const me = (input.userId ?? "").trim();
  const owner = (input.ownerUserId ?? "").trim();
  if (me && owner && me === owner) return true;
  const role = (input.role ?? "").trim().toLowerCase();
  const preset = (input.preset ?? "").trim().toLowerCase();
  if (role === "viewer" || preset === "viewer") return false;
  return role === "editor";
}

export function dateLabel(group: string): string {
  return usesHatchDate(group) ? PET_FORM.hatch : PET_FORM.birthday;
}

export function normalizeWeightUnit(raw: string | null | undefined): WeightUnit | "" {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "lb" || s === "lbs" || s === "pound" || s === "pounds") return "lb";
  if (s === "oz" || s === "ounce" || s === "ounces") return "oz";
  if (s === "kg" || s === "kgs" || s === "kilo" || s === "kilos" || s === "kilogram" || s === "kilograms") return "kg";
  if (s === "g" || s === "gram" || s === "grams") return "g";
  return "";
}

export function unitInWeight(text: string | null | undefined): WeightUnit {
  const match = /(?<![a-z])(lbs?|pounds?|oz|ounces?|kgs?|kilograms?|kilos?|grams?|g)(?![a-z])/i.exec(text ?? "");
  return normalizeWeightUnit(match?.[1]) || "kg";
}

export function toKg(value: number, unit: string): number {
  const u = normalizeWeightUnit(unit) || "kg";
  if (u === "lb") return value * KG_PER_LB;
  if (u === "oz") return (value * KG_PER_LB) / 16;
  if (u === "g") return value / 1000;
  return value;
}

function decimals(unit: string): number {
  const u = normalizeWeightUnit(unit) || "kg";
  if (u === "g") return 0;
  if (u === "kg") return 2;
  return 1;
}

export function formatWeight(display: number, unit: string): string {
  const u = normalizeWeightUnit(unit) || "kg";
  const scale = 10 ** decimals(u);
  const rounded = Math.round(display * scale) / scale;
  const text = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  return `${text} ${u}`;
}

export function profileBag(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

export function profileValue(fields: Record<string, unknown>, id: string): unknown {
  const row = fields[id];
  if (row && typeof row === "object" && !Array.isArray(row) && "v" in row) {
    const v = (row as { v: unknown }).v;
    return v == null ? null : v;
  }
  return row ?? null;
}

function plain(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return { ...(value as Record<string, unknown>) };
  return {};
}

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function clip(value: string, max: number): string {
  const next = value.trim();
  return next.length <= max ? next : next.slice(0, max);
}

function dateOnly(value: string | null | undefined): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec((value ?? "").trim());
  return match?.[1] ?? "";
}

function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    const left = (Array.isArray(a) ? a : []).map((item) => String(item)).sort();
    const right = (Array.isArray(b) ? b : []).map((item) => String(item)).sort();
    return left.join("\u0000") === right.join("\u0000");
  }
  return text(a) === text(b);
}

function sexOf(value: string | null | undefined): PetFormDraft["sex"] {
  const sex = (value ?? "").trim().toLowerCase();
  if (sex === "female" || sex === "f") return "female";
  if (sex === "male" || sex === "m") return "male";
  return "unknown";
}

function reproduceOf(value: string | null | undefined): PetFormDraft["canReproduce"] {
  const raw = (value ?? "").trim().toLowerCase();
  if (raw === "yes" || raw === "no" || raw === "unknown") return raw;
  return "unknown";
}

function numberIn(textValue: string): number | null {
  const match = /-?\d+(?:\.\d+)?/.exec(textValue);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}

export function draftFromPet(row: PetFormSource): PetFormDraft {
  const payload = plain(row.payload);
  const fields = profileBag(row.profile_fields ?? payload.profile_fields);
  const kind = text(row.kind ?? payload.kind) || "individual";
  const group = kind === "group";
  const weightText = text(row.weight ?? payload.weight);
  const picked = normalizeWeightUnit(text(profileValue(fields, "weight_unit")));
  const named = /(?<![a-z])(lbs?|pounds?|oz|ounces?|kgs?|kilograms?|kilos?|grams?|g)(?![a-z])/i.test(weightText);
  const unit = picked || (named ? unitInWeight(weightText) : "lb");
  const parsed = numberIn(weightText);
  const shown = parsed == null ? "" : (weightText.match(/-?\d+(?:\.\d+)?/)?.[0] ?? "");
  const head = Math.max(group ? 1 : 1, Math.floor(Number(row.head_count ?? payload.head_count) || (group ? 1 : 1)));
  const female = Math.max(0, Math.floor(Number(payload.count_female) || 0));
  const male = Math.max(0, Math.floor(Number(payload.count_male) || 0));
  const profile: Record<string, unknown> = {};
  for (const key of Object.keys(fields)) profile[key] = profileValue(fields, key);
  return {
    name: text(row.name),
    nickname: text(payload.nickname),
    group,
    typeId: text(row.animal_type_id ?? payload.animal_type_id ?? payload.species_id),
    typeLabel: text(row.type ?? row.common_name ?? payload.type ?? payload.common_name),
    animalGroup: text(row.animal_group ?? payload.animal_group).toLowerCase(),
    breedId: text(payload.animal_breed_id || payload.breed_id),
    breedLabel: text(row.breed ?? payload.breed),
    sex: sexOf(text(row.sex ?? payload.sex)),
    canReproduce: reproduceOf(text(payload.can_reproduce)),
    birthday: dateOnly(text(row.birthday)),
    typedAge: text(payload.typed_age),
    weightNumber: shown,
    weightUnit: unit,
    headCount: head,
    female,
    male,
    microchip: text(payload.microchip),
    license: text(payload.license ?? profile.license),
    colors: text(payload.colors_markings),
    physical: text(payload.physical_description),
    allergies: text(payload.allergies),
    attitude: text(payload.attitude),
    vetName: text(payload.vet_name),
    health: text(payload.health_history),
    food: text(payload.food),
    originNotes: text(payload.origin_notes),
    damId: text(payload.dam_pet_id),
    damName: text(payload.dam_name),
    sireId: text(payload.sire_pet_id),
    sireName: text(payload.sire_name),
    locationId: text(row.location_id),
    areaId: text(row.area_id),
    deceased: Boolean(row.deceased ?? payload.deceased),
    archived: Boolean(row.archived ?? payload.archived),
    archiveReason: text(payload.archive_reason),
    profile,
    templateId: text(payload.profile_template_id),
    templateVersion: Math.max(0, Number(payload.profile_template_version) || 0),
    pinTemplate: Boolean(text(payload.profile_template_id)),
  };
}

export type PetFormSaveOptions = {
  weightFieldId?: string | null;
  foodFieldId?: string | null;
  today?: string;
};

/**
 * Dirty-field plan. Columns the current web save already writes stay on the
 * update. Changed PetPayload keys merge into payload. weight_unit (and a bound
 * weight number, in kg) go out through set_pet_profile_fields. Group birthdays
 * also write origin_millis. Group head count is pet_set_head_count.
 */
export function petFormWrite(before: PetFormSource | null | undefined, draft: PetFormDraft, now: number, options: PetFormSaveOptions = {}): PetFormPlan {
  const base = draftFromPet(before ?? {});
  const today = options.today ?? utcToday(now);
  const dirty: string[] = [];
  const overlay: Record<string, unknown> = {};
  const name = clip(draft.name, LIMITS.name);
  if (!name) return { error: PET_FORM.nameRequired, changeCount: 0, dirty: [], update: null, profileRpc: null, headRpc: null };
  if (draft.birthday && draft.birthday > today) {
    return { error: PET_FORM.dateFuture, changeCount: 0, dirty: [], update: null, profileRpc: null, headRpc: null };
  }

  const nickname = clip(draft.nickname, LIMITS.nickname);
  const colors = clip(draft.colors, LIMITS.colors_markings);
  const physical = clip(draft.physical, LIMITS.physical_description);
  const allergies = clip(draft.allergies, LIMITS.allergies);
  const attitude = clip(draft.attitude, LIMITS.attitude);
  const health = clip(draft.health, LIMITS.health_history);
  const originNotes = clip(draft.originNotes, LIMITS.origin_notes);
  const archiveReason = clip(draft.archiveReason, LIMITS.archive_reason);
  const microchip = clip(draft.microchip, LIMITS.microchip);
  const license = clip(draft.license, LIMITS.license);
  const typedAge = clip(draft.typedAge, LIMITS.typed_age);
  const breed = draft.breedLabel.trim();
  const breedId = draft.breedId.trim();
  const typeId = draft.typeId.trim();
  const typeLabel = draft.typeLabel.trim();
  const groupName = draft.animalGroup.trim().toLowerCase();
  const kind = draft.group ? "group" : "individual";
  const reproduce = draft.group || groupName !== "mammal" ? "unknown" : draft.canReproduce;
  const weightText = weightStored(draft);
  const born = dateOnly(draft.birthday);

  mark("name", name, base.name);
  putText("nickname", nickname, base.nickname);
  if (kind !== (base.group ? "group" : "individual")) {
    dirty.push("kind");
    overlay.kind = kind;
  }
  putText("breed", breed, base.breedLabel);
  if (breedId !== base.breedId) {
    dirty.push("identity");
    overlay.breed_id = breedId;
    overlay.animal_breed_id = breedId;
  }
  if (typeId !== base.typeId || typeLabel !== base.typeLabel || groupName !== base.animalGroup) {
    if (!dirty.includes("identity")) dirty.push("identity");
    overlay.animal_type_id = typeId;
    overlay.species_id = typeId;
    overlay.type = typeLabel;
    overlay.common_name = typeLabel;
    overlay.animal_group = groupName;
  }
  if (draft.sex !== base.sex) {
    dirty.push("sex");
    overlay.sex = draft.sex;
  }
  if (reproduce !== (base.group || base.animalGroup !== "mammal" ? "unknown" : base.canReproduce)) {
    dirty.push("can_reproduce");
    overlay.can_reproduce = reproduce;
  }
  if (born !== base.birthday) {
    dirty.push("birthday");
    overlay.birthday_millis = born ? birthdayMillis(born) : 0;
    if (draft.group) {
      overlay.origin_millis = born ? birthdayMillis(born) : 0;
      dirty.push("origin_millis");
    }
  }
  putText("typed_age", born ? base.typedAge : typedAge, base.typedAge);
  putText("microchip", microchip, base.microchip);
  putText("license", license, base.license);
  putText("colors_markings", colors, base.colors);
  putText("physical_description", physical, base.physical);
  putText("allergies", allergies, base.allergies);
  putText("attitude", attitude, base.attitude);
  putText("vet_name", draft.vetName.trim(), base.vetName);
  putText("health_history", health, base.health);
  putText("food", draft.food.trim(), base.food);
  putText("origin_notes", originNotes, base.originNotes);
  if (draft.damId !== base.damId || draft.damName.trim() !== base.damName) {
    dirty.push("dam");
    overlay.dam_pet_id = draft.damId.trim();
    overlay.dam_name = draft.damName.trim();
  }
  if (draft.sireId !== base.sireId || draft.sireName.trim() !== base.sireName) {
    dirty.push("sire");
    overlay.sire_pet_id = draft.sireId.trim();
    overlay.sire_name = draft.sireName.trim();
  }
  if (draft.locationId !== base.locationId) dirty.push("location_id");
  if (draft.deceased !== base.deceased) {
    dirty.push("deceased");
    overlay.deceased = draft.deceased;
  }
  if (draft.archived !== base.archived) {
    dirty.push("archived");
    overlay.archived = draft.archived;
  }
  putText("archive_reason", draft.archived ? archiveReason : base.archiveReason, base.archiveReason);

  const weightChanged = weightText !== weightStored(base) || draft.weightUnit !== base.weightUnit;
  if (weightChanged) {
    dirty.push("weight");
    overlay.weight = weightText;
  }

  const fields = profileBag(before?.profile_fields ?? plain(before?.payload).profile_fields);
  const nextFields: Record<string, unknown> = {};
  for (const key of Object.keys(fields)) nextFields[key] = profileValue(fields, key);
  const profileDirty: Record<string, unknown> = {};
  const skip = new Set(["weight_unit", options.weightFieldId ?? "", options.foodFieldId ?? ""]);
  for (const [key, value] of Object.entries(draft.profile)) {
    if (!key || skip.has(key)) continue;
    if (same(value, profileValue(fields, key))) continue;
    profileDirty[key] = value;
    nextFields[key] = value;
    dirty.push(key);
  }
  if (weightChanged) {
    profileDirty.weight_unit = draft.weightUnit;
    nextFields.weight_unit = draft.weightUnit;
    if (!dirty.includes("weight_unit")) dirty.push("weight_unit");
    if (options.weightFieldId) {
      const kg = weightKg(draft);
      profileDirty[options.weightFieldId] = kg;
      nextFields[options.weightFieldId] = kg;
      if (!dirty.includes(options.weightFieldId)) dirty.push(options.weightFieldId);
    }
  }
  if (draft.food.trim() !== base.food && options.foodFieldId) {
    profileDirty[options.foodFieldId] = draft.food.trim();
    nextFields[options.foodFieldId] = draft.food.trim();
    if (!dirty.includes(options.foodFieldId)) dirty.push(options.foodFieldId);
  }
  if (draft.group && "acquired_date" in profileDirty) {
    const millis = dateOnly(text(profileDirty.acquired_date));
    overlay.origin_millis = millis ? birthdayMillis(millis) : 0;
    if (!dirty.includes("origin_millis")) dirty.push("origin_millis");
  }
  if (Object.keys(profileDirty).length > 0) overlay.profile_fields = JSON.stringify(stamp(nextFields, fields, now));

  const templateChanged = (draft.pinTemplate ? draft.templateId : "") !== (base.pinTemplate ? base.templateId : "");
  if (templateChanged) {
    dirty.push("profile_template_id");
    overlay.profile_template_id = draft.pinTemplate ? draft.templateId : "";
    overlay.profile_template_version = draft.pinTemplate ? draft.templateVersion : 0;
  }

  const headChanged = draft.group && (draft.headCount !== base.headCount || draft.female !== base.female || draft.male !== base.male);
  if (headChanged) {
    dirty.push("head_count");
    const total = Math.max(1, Math.floor(draft.headCount));
    const female = Math.max(0, Math.floor(draft.female));
    const male = Math.max(0, Math.floor(draft.male));
    overlay.head_count = total;
    overlay.count_female = female;
    overlay.count_male = male;
    overlay.count_unknown = unknownRemainder(total, female, male);
  }

  const update: Record<string, unknown> = {
    name,
    kind: kind,
    breed: breed || null,
    sex: draft.sex,
    birthday: born || null,
    weight: weightText || null,
    location_id: draft.locationId || null,
    area_id: draft.areaId || null,
  };
  if (breedId !== base.breedId || breedId) update.animal_breed_id = breedId || null;
  if (typeId !== base.typeId || typeId) update.animal_type_id = typeId || null;
  if (groupName !== base.animalGroup || groupName) update.animal_group = groupName || null;
  if (dirty.includes("can_reproduce")) update.can_reproduce = reproduce;
  if (dirty.includes("deceased")) update.deceased = draft.deceased;
  if (dirty.includes("archived")) update.archived = draft.archived;
  if (dirty.includes("dam")) {
    update.dam_pet_id = draft.damId.trim() || null;
    update.dam_name = draft.damName.trim() || null;
  }
  if (dirty.includes("sire")) {
    update.sire_pet_id = draft.sireId.trim() || null;
    update.sire_name = draft.sireName.trim() || null;
  }
  if (templateChanged) {
    update.profile_template_id = draft.pinTemplate ? draft.templateId || null : null;
    update.profile_template_version = draft.pinTemplate ? draft.templateVersion : 0;
  }
  const payloadChanged = Object.keys(overlay).length > 0;
  if (payloadChanged) update.payload = { ...plain(before?.payload), ...overlay };

  const envelopes = stamp(profileDirty, fields, now);
  const profileRpc = Object.keys(envelopes).length
    ? {
        p_fields: envelopes,
        ...(Math.max(draft.templateVersion, base.templateVersion) > 0
          ? { p_template_version: Math.max(draft.templateVersion, base.templateVersion) }
          : {}),
      }
    : null;
  const headRpc = headChanged
    ? {
        p_head_count: Math.max(1, Math.floor(draft.headCount)),
        p_female: Math.max(0, Math.floor(draft.female)),
        p_male: Math.max(0, Math.floor(draft.male)),
        p_unknown: unknownRemainder(Math.max(1, Math.floor(draft.headCount)), Math.max(0, Math.floor(draft.female)), Math.max(0, Math.floor(draft.male))),
      }
    : null;
  const count = new Set(dirty).size;
  return {
    error: null,
    changeCount: count,
    dirty: [...new Set(dirty)],
    update: count === 0 ? null : update,
    profileRpc,
    headRpc,
  };

  function mark(id: string, next: string, prev: string) {
    if (next !== prev) dirty.push(id);
  }
  function putText(key: string, next: string, prev: string) {
    if (next === prev) return;
    dirty.push(key);
    overlay[key] = next;
  }
}

function weightStored(draft: Pick<PetFormDraft, "weightNumber" | "weightUnit">): string {
  const n = Number(draft.weightNumber);
  if (!draft.weightNumber.trim() || !Number.isFinite(n)) return draft.weightNumber.trim();
  return formatWeight(n, draft.weightUnit);
}

function weightKg(draft: Pick<PetFormDraft, "weightNumber" | "weightUnit">): number | null {
  const n = Number(draft.weightNumber);
  if (!draft.weightNumber.trim() || !Number.isFinite(n)) return null;
  return toKg(n, draft.weightUnit);
}

function stamp(values: Record<string, unknown>, previous: Record<string, unknown>, now: number): Record<string, { v: unknown; t: number }> {
  const out: Record<string, { v: unknown; t: number }> = {};
  for (const [key, value] of Object.entries(values)) {
    const prior = previous[key];
    const t = prior && typeof prior === "object" && !Array.isArray(prior) && "t" in prior ? Number((prior as { t: unknown }).t) || now : now;
    out[key] = { v: value == null || value === "" ? null : value, t: value == null || value === "" ? now : t === now ? now : now };
  }
  return out;
}

function utcToday(now: number): string {
  const date = new Date(now);
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

function choice(id: string, label: string, help: string, options: [string, string][], type = "choice"): TemplateField {
  return { id, label, type, help, options: options.map(([optionId, optionLabel]) => ({ id: optionId, label: optionLabel })) };
}

export function bindOf(field: TemplateField): string {
  if (field.bind === "feed" || field.id === "feed") return "food";
  return field.bind || field.id;
}

export function tabForField(field: TemplateField, sectionId: string): FormTab {
  const bind = bindOf(field);
  if (bind === "weight" || bind === "spay_neuter" || bind === "food") return "body";
  if (bind === "license" || sectionId === "papers") return "identity";
  if (sectionId === "body" || sectionId === "health") return "body";
  if (IDENTITY_IDS.has(field.id)) return "identity";
  if (BODY_IDS.has(field.id)) return "body";
  if (ORIGIN_IDS.has(field.id)) return "origin";
  switch (field.id) {
    case "acquired_how":
    case "acquired_date":
    case "acquired_from":
    case "acquired_price":
      return "origin";
    case "purpose":
      return "basics";
    case "tattoo":
    case "ear_tag":
      return "identity";
    case "insurance_provider":
    case "insurance_policy":
    case "insurance_renewal":
    case "feeding_notes":
      return "body";
    case "sale_status":
    case "deceased_date":
    case "deceased_cause":
      return "place";
    default:
      return "kind";
  }
}

export function livestockKind(typeId: string, typeLabel: string): boolean {
  const type = (typeId || typeLabel).trim().toLowerCase().replaceAll("_", "-");
  return LIVESTOCK.has(type);
}

/** AnimalFormPlacement.place for one resolved template plus base_fields extras. */
export function placeFields(template: PetTemplate | null, draft: Pick<PetFormDraft, "typeId" | "typeLabel" | "group">, canEdit: boolean): PlacedField[] {
  const out: PlacedField[] = [];
  const seen = new Set<string>();
  if (template) {
    for (const section of template.sections) {
      for (const field of section.fields) {
        seen.add(field.id);
        const bind = bindOf(field);
        out.push({
          ...field,
          tab: tabForField(field, section.id),
          sectionTitle: section.title,
          bound: bind === "weight" || bind === "spay_neuter" || bind === "food" || bind === "license",
          extra: false,
        });
      }
    }
  }
  for (const extra of BASE_EXTRA_FIELDS) {
    if (seen.has(extra.id)) continue;
    if (extra.id === "acquired_price" && !canEdit) continue;
    if (extra.id === "ear_tag" && !livestockKind(draft.typeId, draft.typeLabel)) continue;
    out.push({ ...extra, tab: tabForField(extra, "extra"), sectionTitle: "", bound: false, extra: true });
  }
  return out;
}

export function kindTabTitle(template: PetTemplate | null): string {
  return template?.title ?? "";
}

/** CloudPetTemplates.parseBundle plus PetTemplates.resolve (pin, type, species, kind, typed, group, generic). */
export function parsePetTemplates(raw: unknown): PetTemplate[] {
  const root = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rows = Array.isArray(root.templates) ? root.templates : Array.isArray(raw) ? raw : [];
  return rows.map(parseTemplate).filter((row): row is PetTemplate => Boolean(row));
}

export function resolveTemplate(templates: PetTemplate[], draft: PetFormDraft, careKind = ""): PetTemplate | null {
  const live = templates.filter((row) => row.scope !== "plant" && !row.id.startsWith("plant_") && row.id !== "plant_default");
  const pin = draft.pinTemplate ? draft.templateId : "";
  return (
    find(live, pin) ??
    best(live, draft.typeId, "typeIds") ??
    best(live, draft.typeId, "speciesIds") ??
    best(live, careKind, "kinds") ??
    bestTyped(live, draft.typeLabel) ??
    best(live, draft.animalGroup, "groupKeys") ??
    find(live, "generic")
  );
}

function find(templates: PetTemplate[], id: string): PetTemplate | null {
  if (!id) return null;
  return templates.find((row) => row.id === id) ?? null;
}

function best(templates: PetTemplate[], needle: string, key: keyof PetTemplate["covers"]): PetTemplate | null {
  const want = needle.trim();
  if (!want) return null;
  let picked: PetTemplate | null = null;
  for (const template of templates) {
    if (!template.covers[key].some((item) => item.toLowerCase() === want.toLowerCase())) continue;
    if (!picked || template.priority > picked.priority) picked = template;
  }
  return picked;
}

function bestTyped(templates: PetTemplate[], typed: string): PetTemplate | null {
  const want = typed.trim();
  if (!want) return null;
  const lower = want.toLowerCase();
  let picked: PetTemplate | null = null;
  for (const template of templates) {
    const hit =
      template.covers.kinds.some((item) => item.toLowerCase() === lower) ||
      template.covers.typeIds.some((item) => item.toLowerCase() === lower || item.replaceAll("-", " ").toLowerCase() === lower);
    if (!hit) continue;
    if (!picked || template.priority > picked.priority) picked = template;
  }
  return picked;
}

function parseTemplate(row: unknown): PetTemplate | null {
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  const id = text(record.id);
  if (!id) return null;
  const template = record.template && typeof record.template === "object" ? (record.template as Record<string, unknown>) : record;
  const covers = template.covers && typeof template.covers === "object" ? (template.covers as Record<string, unknown>) : {};
  const sections = Array.isArray(template.sections) ? template.sections : [];
  return {
    id,
    title: text(template.title) || id,
    version: Math.max(0, Number(record.version ?? template.version) || 1),
    priority: Number(record.priority ?? template.priority) || 0,
    scope: text(template.scope),
    covers: {
      typeIds: strings(covers.type_ids),
      speciesIds: strings(covers.species_ids),
      kinds: strings(covers.kinds),
      groupKeys: strings(covers.group_keys),
    },
    sections: sections.map(parseSection).filter((section) => section.fields.length > 0 || section.title),
  };
}

function parseSection(row: unknown): { id: string; title: string; fields: TemplateField[] } {
  const record = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
  const fields = Array.isArray(record.fields) ? record.fields.map(parseField).filter((field): field is TemplateField => Boolean(field)) : [];
  return { id: text(record.id), title: text(record.title), fields };
}

function parseField(row: unknown): TemplateField | null {
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  const id = text(record.id);
  if (!id) return null;
  const show = record.show_when && typeof record.show_when === "object" ? (record.show_when as Record<string, unknown>) : null;
  const options = Array.isArray(record.options)
    ? record.options
        .map((option) => {
          if (!option || typeof option !== "object") return null;
          const item = option as Record<string, unknown>;
          const optionId = text(item.id);
          if (!optionId) return null;
          return { id: optionId, label: text(item.label) || optionId };
        })
        .filter((option): option is { id: string; label: string } => Boolean(option))
    : undefined;
  return {
    id,
    label: text(record.label) || id,
    type: text(record.type) || "text",
    help: text(record.help) || undefined,
    placeholder: text(record.placeholder) || undefined,
    multiline: record.multiline === true,
    bind: text(record.bind) || undefined,
    options,
    showWhen: show && text(show.field) ? { field: text(show.field), in: strings(show.in) } : undefined,
  };
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter(Boolean);
}

export function fieldVisible(field: TemplateField, profile: Record<string, unknown>): boolean {
  if (!field.showWhen || field.showWhen.in.length === 0) return true;
  return field.showWhen.in.includes(text(profile[field.showWhen.field]));
}

export function spayLocksReproduce(profile: Record<string, unknown>): boolean {
  const id = text(profile.spay_neuter).toLowerCase();
  return id === "spayed" || id === "neutered";
}
