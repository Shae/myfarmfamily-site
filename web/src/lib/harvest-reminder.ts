import { harvestDefault } from "./action-icons";
import { DAY_BITS, weekdayNames } from "./recurrence";
import { zonedTimeToUtc } from "./time";

/** CareKind.HARVEST and HarvestReminderDraft.toPlan. */
export const HARVEST_KIND = "harvest";
export const HARVEST_ICON_MAX = 64;
export const HARVEST_DEFAULT_HOUR = 8;
export const HARVEST_DEFAULT_MINUTE = 0;
export const HARVEST_DEFAULT_REPEAT = "daily";

/**
 * HarvestTimeline.PALETTE RGB values (data colors on care_plans.color).
 * Order matches the app: eggs, milk, honey, wool, feathers, meat, fish,
 * compost, garden, other, coral, navy.
 */
export const HARVEST_PALETTE_RGB = [
  0xe8b923, 0x4a90d9, 0xd98a1c, 0x9b7ebd, 0x7a8b9a, 0xc44b4b, 0x2a9d8f, 0x8b5e3c, 0x3d8b4f, 0x6b8f71, 0xe07a5f,
  0x3d5a80,
] as const;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type HarvestWhoKind = "pet" | "group" | "planting";

export type HarvestReminderDraft = {
  harvestItemId: string;
  harvestQty: number;
  windowStart: string;
  windowEnd: string;
  windowMode: boolean;
  repeat: string;
  repeatInterval: number;
  weekdays: number;
  hour: number;
  minute: number;
  allDay: boolean;
  notifyOn: boolean;
  title: string;
  batchLabel: string;
  icon: string;
  color: string;
  whoKind: HarvestWhoKind;
  petIds: string[];
  groupKey: string;
  plantingId: string;
  areaId: string;
  afterUnit: string;
  firstDue: string;
};

/** CloudCarePlans.upsert JSON keys for a harvest care_plans row. */
export type HarvestCarePlanRow = {
  id: string;
  user_id: string;
  pet_id: string | null;
  area_id: string | null;
  planting_id: string | null;
  medication_id: string | null;
  kind: string;
  title: string;
  dosage: string | null;
  hour: number;
  minute: number;
  repeat: string;
  repeat_interval: number;
  weekdays: number;
  until_at: string | null;
  calendar_on: boolean;
  notify_on: boolean;
  harvest_item_id: string | null;
  harvest_qty: number | null;
  window_start: string | null;
  window_end: string | null;
  batch_id: string | null;
  batch_label: string | null;
  icon: string;
  color: string;
  assignee_id: string | null;
  assignee_kid_key_id: string | null;
  times_per_period: number;
  timed: boolean;
  if_missed: string;
  after_unit: string | null;
  first_due: string | null;
};

export function isCareUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

export function clipHarvestIcon(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (value.length > HARVEST_ICON_MAX) return value.slice(0, HARVEST_ICON_MAX);
  return value;
}

/** CarePlan.clipColor: #RRGGBB uppercased, else empty. */
export function clipHarvestColor(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (value.length !== 7 || value.charAt(0) !== "#") return "";
  for (let i = 1; i < 7; i += 1) {
    const c = value.charCodeAt(i);
    const hex = (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);
    if (!hex) return "";
  }
  return value.toUpperCase();
}

/** HarvestTimeline.formatColor. */
export function formatHarvestColor(rgb: number): string {
  return `#${(rgb & 0xffffff).toString(16).padStart(6, "0").toUpperCase()}`;
}

export function defaultHarvestColor(): string {
  return formatHarvestColor(HARVEST_PALETTE_RGB[0]);
}

export function harvestPalette(): string[] {
  return HARVEST_PALETTE_RGB.map(formatHarvestColor);
}

export function emptyHarvestDraft(todayYmd: string): HarvestReminderDraft {
  return {
    harvestItemId: "",
    harvestQty: 0,
    windowStart: todayYmd,
    windowEnd: todayYmd,
    windowMode: false,
    repeat: HARVEST_DEFAULT_REPEAT,
    repeatInterval: 1,
    weekdays: 0,
    hour: HARVEST_DEFAULT_HOUR,
    minute: HARVEST_DEFAULT_MINUTE,
    allDay: true,
    notifyOn: true,
    title: "",
    batchLabel: "",
    icon: "",
    color: defaultHarvestColor(),
    whoKind: "pet",
    petIds: [],
    groupKey: "",
    plantingId: "",
    areaId: "",
    afterUnit: "",
    firstDue: "",
  };
}

export function parseYmd(raw: string): { year: number; month: number; day: number } | null {
  const text = raw.trim().slice(0, 10);
  const match = YMD_RE.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function compareYmd(a: string, b: string): number {
  return a.trim().slice(0, 10).localeCompare(b.trim().slice(0, 10));
}

export function windowLengthDays(startYmd: string, endYmd: string): number {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  if (!start || !end) return 1;
  const from = Date.UTC(start.year, start.month - 1, start.day);
  const to = Date.UTC(end.year, end.month - 1, end.day);
  if (to < from) return 1;
  return Math.round((to - from) / 86_400_000) + 1;
}

export function windowDayIndex(startYmd: string, dayYmd: string): number {
  const start = parseYmd(startYmd);
  const day = parseYmd(dayYmd);
  if (!start || !day) return 1;
  const from = Date.UTC(start.year, start.month - 1, start.day);
  const at = Date.UTC(day.year, day.month - 1, day.day);
  if (at < from) return 1;
  return Math.round((at - from) / 86_400_000) + 1;
}

export function hasHarvestWindow(startYmd: string, endYmd: string): boolean {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  return Boolean(start && end);
}

function clockForDraft(draft: HarvestReminderDraft): { hour: number; minute: number } {
  if (draft.allDay) return { hour: HARVEST_DEFAULT_HOUR, minute: HARVEST_DEFAULT_MINUTE };
  const hour = Number.isFinite(draft.hour) ? Math.trunc(draft.hour) : HARVEST_DEFAULT_HOUR;
  const minute = Number.isFinite(draft.minute) ? Math.trunc(draft.minute) : 0;
  return { hour, minute: Math.max(0, Math.min(59, minute)) };
}

export type HarvestWhoTarget = {
  petIds: string[];
  plantingId: string;
  areaId: string;
};

export function expandHarvestWho(
  draft: HarvestReminderDraft,
  pets: { id: string; animal_group?: string | null; kind?: string | null }[],
): HarvestWhoTarget {
  if (draft.whoKind === "planting") {
    return { petIds: [], plantingId: draft.plantingId.trim(), areaId: draft.areaId.trim() };
  }
  if (draft.whoKind === "group") {
    const key = draft.groupKey.trim();
    if (isCareUuid(key) && pets.some((pet) => pet.id === key)) {
      return { petIds: [key], plantingId: "", areaId: "" };
    }
    const members = pets
      .filter((pet) => (pet.animal_group ?? "").trim().toLowerCase() === key.toLowerCase())
      .map((pet) => pet.id);
    if (members.length > 0) return { petIds: members, plantingId: "", areaId: "" };
    return { petIds: draft.petIds.filter(isCareUuid), plantingId: "", areaId: "" };
  }
  return { petIds: uniqueUuids(draft.petIds), plantingId: "", areaId: "" };
}

function uniqueUuids(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    const value = id.trim();
    if (!isCareUuid(value) || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

export function harvestDraftError(
  draft: HarvestReminderDraft,
  pets: { id: string; animal_group?: string | null; kind?: string | null }[] = [],
): string | null {
  const who = expandHarvestWho(draft, pets);
  const hasPet = who.petIds.length > 0;
  const hasPlanting = isCareUuid(who.plantingId);
  const hasArea = isCareUuid(who.areaId);
  if (!hasPet && !hasPlanting && !hasArea) return "Choose who this reminder is for.";
  if (!isCareUuid(draft.harvestItemId)) return "Choose a harvest item.";
  const start = parseYmd(draft.windowStart);
  if (!start) return "The end date has to be on or after the start.";
  if (draft.windowMode) {
    const end = parseYmd(draft.windowEnd);
    if (!end || compareYmd(draft.windowEnd, draft.windowStart) < 0) {
      return "The end date has to be on or after the start.";
    }
  }
  return null;
}

export function harvestWhoLabel(names: string[]): string {
  if (names.length === 0) return "Choose animals";
  if (names.length === 1) return names[0];
  return `${names[0]} + ${names.length - 1} more`;
}

export function harvestDefaultTitle(itemName: string, whoLabel: string): string {
  return `Harvest ${itemName} from ${whoLabel}`;
}

/** App ic_harvest_basket. Generic Harvest look; never apple. */
export const HARVEST_GENERIC_ICON = "harvest_basket";

/** ActionIcons.HARVEST_GROUPS keys stored on care_plans.icon. */
const HARVEST_GROUP_KEYS = [
  "egg_single",
  "eggs_three",
  "egg_chick",
  "eggs_carton",
  "eggs_basket",
  "eggs_nest",
  "egg_fried",
  "egg_cup",
  "milk_glass",
  "milk_bottle",
  "milk_pitcher",
  "milk_carton",
  "milk_can",
  "milk_bucket",
  "milk_drop_spot",
  "milk_cow_head",
  "honey_jar",
  "honey_comb",
  "honey_bee",
  "honey_bee_flower",
  "honey_skep",
  "honey_hive_box",
  "honey_drop",
  "honey_dipper",
  "wool_ball",
  "wool_skein",
  "wool_sheep_fleece",
  "wool_sheep_side",
  "wool_alpaca",
  "wool_spindle",
  "wool_needles",
  "fur_pelt",
  "fur_rabbit",
  "fur_brush",
  "feather_single",
  "feathers_two",
  "feather_quill_ink",
  "feather_wing",
  "meat_steak",
  "meat_tbone",
  "meat_drumstick",
  "meat_ham",
  "meat_bacon",
  "meat_ribs",
  "meat_cleaver",
  "meat_chicken_whole",
  "meat_sausage_links",
  "fish_whole",
  "fish_hook",
  "fish_shrimp",
  "fish_crab",
  "fish_net",
  "fish_skeleton",
  "fish_fillet",
  "compost_pile_steam",
  "compost_wheelbarrow",
  "compost_pitchfork_hay",
  "compost_bin",
  "compost_worm",
  "other_cheese_wedge",
  "other_cheese_wheel",
  "other_butter",
  "other_soap",
  "other_candle",
  "other_leather",
  "other_tallow_jar",
  "other_broth_pot",
  "other_antlers",
  "other_feed_sack",
  "other_butter_churn",
] as const;

const HARVEST_ICON_LABELS: Record<string, string> = {
  harvest_basket: "Harvest",
  eggs_three: "Eggs",
  milk_bottle: "Milk",
  honey_jar: "Honey",
  wool_ball: "Wool",
  meat_steak: "Meat",
  fish_whole: "Fish",
  feather_single: "Feathers",
  fur_pelt: "Fur",
  compost_pile_steam: "Compost",
  carrot: "Garden",
  other_cheese_wedge: "Cheese",
  other_butter: "Butter",
  other_candle: "Candle",
  other_leather: "Leather",
  other_antlers: "Antlers",
};

function harvestIconLabel(key: string): string {
  return HARVEST_ICON_LABELS[key] ?? key.replaceAll("_", " ");
}

export const HARVEST_ICON_OPTIONS: { value: string; label: string }[] = [
  { value: HARVEST_GENERIC_ICON, label: "Harvest" },
  ...HARVEST_GROUP_KEYS.map((value) => ({ value, label: harvestIconLabel(value) })),
  { value: "carrot", label: "Garden" },
];

const HARVEST_LOOK_KEYS = new Set(HARVEST_ICON_OPTIONS.map((row) => row.value));

export function isHarvestLookKey(raw: string): boolean {
  return HARVEST_LOOK_KEYS.has(raw);
}

export function harvestLookIcon(draft: HarvestReminderDraft, item?: { icon?: string | null; name?: string | null } | null): string {
  const own = clipHarvestIcon(draft.icon);
  if (own && isHarvestLookKey(own)) return own;
  const itemIcon = clipHarvestIcon(item?.icon ?? "");
  if (itemIcon && isHarvestLookKey(itemIcon)) return itemIcon;
  const fromName = harvestDefault(item?.name ?? "");
  if (fromName && isHarvestLookKey(fromName)) return fromName;
  return HARVEST_GENERIC_ICON;
}

export function harvestCollectLabel(itemName: string): string {
  return `Collect ${itemName}`;
}

/** HarvestReminderLabels.title for a day in the window. */
export function harvestReminderLabel(input: {
  title: string;
  itemName: string;
  whoName: string;
  qty: number;
  windowStart: string;
  windowEnd: string;
  dayYmd: string;
}): string {
  const custom = input.title.trim();
  const windowed = hasHarvestWindow(input.windowStart, input.windowEnd) && windowLengthDays(input.windowStart, input.windowEnd) > 1;
  const day = windowDayIndex(input.windowStart, input.dayYmd);
  const of = windowLengthDays(input.windowStart, input.windowEnd);
  if (custom) {
    if (windowed) return `${custom} (day ${day} of ${of})`;
    return custom;
  }
  const itemName = input.itemName.trim() || "Harvest";
  const who = input.whoName.trim();
  const qty = input.qty > 0 ? formatHarvestReminderQty(input.qty) : "";
  if (windowed) {
    if (!who) return `Harvest window: ${itemName} (day ${day} of ${of})`;
    return `Harvest window: ${itemName} · ${who} (day ${day} of ${of})`;
  }
  const collect = harvestCollectLabel(itemName);
  if (who && qty) return `${collect} · ${who} (${qty})`;
  if (who) return `${collect} · ${who}`;
  if (qty) return `${collect} (${qty})`;
  return collect;
}

function formatHarvestReminderQty(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}

/** Recurrence.frequencySummary with empty time (RepeatPick harvest showTime=false). */
export function harvestFrequencySummary(repeat: string, interval: number, weekdays: number): string {
  const kind = (repeat || HARVEST_DEFAULT_REPEAT).trim().toLowerCase();
  const every = Math.max(1, interval || 1);
  if (kind === "weekly") {
    const names = weekdayNames(weekdays);
    return names || "Every day";
  }
  if (kind === "monthly") return every > 1 ? `Every ${every} months` : "Monthly";
  if (kind === "yearly") return every > 1 ? `Every ${every} years` : "Yearly";
  if (kind === "daily" && every > 1) return `Every ${every} days`;
  if (kind === "after") return every > 1 ? `Every ${every} after it's done` : "After it's done";
  if (kind === "none") return "Once";
  return "Every day";
}

export const HARVEST_REPEAT_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "custom", label: "Custom" },
] as const;

export const HARVEST_REPEAT_UNITS = [
  { value: "daily", label: "Days" },
  { value: "weekly", label: "Weeks" },
  { value: "monthly", label: "Months" },
  { value: "yearly", label: "Years" },
] as const;

export const HARVEST_WEEKDAY_OPTIONS = [
  { value: "0", label: "Mon", bit: DAY_BITS[0] },
  { value: "1", label: "Tue", bit: DAY_BITS[1] },
  { value: "2", label: "Wed", bit: DAY_BITS[2] },
  { value: "3", label: "Thu", bit: DAY_BITS[3] },
  { value: "4", label: "Fri", bit: DAY_BITS[4] },
  { value: "5", label: "Sat", bit: DAY_BITS[5] },
  { value: "6", label: "Sun", bit: DAY_BITS[6] },
] as const;

/** CareSlots.ifMissed for a harvest plan (kind harvest, default skip unless long interval). */
export function harvestIfMissed(input: {
  plantingId?: string;
  areaId?: string;
  repeat: string;
  repeatInterval: number;
  ifMissed?: string;
}): string {
  if ((input.plantingId ?? "").trim() || (input.areaId ?? "").trim()) {
    const rep = (input.repeat || "").trim().toLowerCase();
    const n = Math.max(1, input.repeatInterval || 1);
    return rep === "daily" && n === 1 ? "skip" : "still";
  }
  const own = (input.ifMissed ?? "").trim().toLowerCase();
  if (own === "skip" || own === "still" || own === "missed") return own;
  const r = (input.repeat || "").trim().toLowerCase();
  const n = Math.max(1, input.repeatInterval || 1);
  const long =
    r === "none" || r === "weekly" || r === "monthly" || r === "yearly" || r === "after" || (r === "daily" && n > 1);
  return long ? "still" : "skip";
}

function untilIso(windowMode: boolean, startYmd: string, endYmd: string, timeZone: string): string | null {
  if (!windowMode) return null;
  if (!parseYmd(endYmd) || compareYmd(endYmd, startYmd) === 0) return null;
  const end = parseYmd(endYmd);
  if (!end) return null;
  return zonedTimeToUtc(end.year, end.month, end.day, 0, 0, timeZone).toISOString();
}

function windowColumns(startYmd: string, endYmd: string): { window_start: string | null; window_end: string | null } {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  if (!start || !end) return { window_start: null, window_end: null };
  return { window_start: startYmd.trim().slice(0, 10), window_end: endYmd.trim().slice(0, 10) };
}

export function harvestPlanClock(draft: HarvestReminderDraft): { hour: number; minute: number; timed: boolean } {
  const clock = clockForDraft(draft);
  return { hour: clock.hour, minute: clock.minute, timed: clock.hour >= 0 };
}

function resolvedWindows(draft: HarvestReminderDraft): { start: string; end: string } {
  const start = parseYmd(draft.windowStart) ? draft.windowStart.trim().slice(0, 10) : "";
  if (!draft.windowMode) return { start, end: start };
  const end = parseYmd(draft.windowEnd) ? draft.windowEnd.trim().slice(0, 10) : start;
  return { start, end };
}

function harvestQtyColumn(qty: number): number | null {
  return qty > 0 ? qty : null;
}

export function harvestCarePlanRow(input: {
  id: string;
  userId: string;
  draft: HarvestReminderDraft;
  petId?: string;
  plantingId?: string;
  areaId?: string;
  batchId?: string;
  batchLabel?: string;
  timeZone: string;
  harvestQty?: number;
  assigneeId?: string | null;
  assigneeKidKeyId?: string | null;
}): HarvestCarePlanRow {
  const draft = input.draft;
  const clock = harvestPlanClock(draft);
  const windows = resolvedWindows(draft);
  const windowCols = windowColumns(windows.start, windows.end);
  const item = isCareUuid(draft.harvestItemId) ? draft.harvestItemId.trim() : "";
  const petId = isCareUuid(input.petId ?? "") ? (input.petId ?? "").trim() : "";
  const plantingId = isCareUuid(input.plantingId ?? "") ? (input.plantingId ?? "").trim() : "";
  const areaId = isCareUuid(input.areaId ?? "") ? (input.areaId ?? "").trim() : "";
  const batchId = isCareUuid(input.batchId ?? "") ? (input.batchId ?? "").trim() : "";
  const repeat = (draft.repeat || HARVEST_DEFAULT_REPEAT).trim() || HARVEST_DEFAULT_REPEAT;
  const interval = draft.repeatInterval < 1 ? 1 : draft.repeatInterval;
  const after = repeat.toLowerCase() === "after";
  const title = draft.title.trim();
  const color = clipHarvestColor(draft.color) || defaultHarvestColor();
  const qty = input.harvestQty ?? draft.harvestQty;
  return {
    id: input.id,
    user_id: input.userId,
    pet_id: petId || null,
    area_id: areaId || null,
    planting_id: plantingId || null,
    medication_id: null,
    kind: HARVEST_KIND,
    title,
    dosage: null,
    hour: clock.hour,
    minute: clock.minute,
    repeat,
    repeat_interval: interval,
    weekdays: repeat.toLowerCase() === "weekly" ? draft.weekdays : 0,
    until_at: untilIso(draft.windowMode, windows.start, windows.end, input.timeZone),
    calendar_on: true,
    notify_on: draft.notifyOn,
    harvest_item_id: item || null,
    harvest_qty: harvestQtyColumn(qty),
    window_start: windowCols.window_start,
    window_end: windowCols.window_end,
    batch_id: batchId || null,
    batch_label: (input.batchLabel ?? draft.batchLabel).trim() || null,
    icon: clipHarvestIcon(draft.icon),
    color,
    assignee_id: input.assigneeId?.trim() || null,
    assignee_kid_key_id: input.assigneeKidKeyId?.trim() || null,
    times_per_period: 1,
    timed: clock.timed,
    if_missed: harvestIfMissed({ plantingId, areaId, repeat, repeatInterval: interval }),
    after_unit: after ? (draft.afterUnit.trim() || "day") : null,
    first_due: after && draft.firstDue.trim().length >= 10 ? draft.firstDue.trim().slice(0, 10) : null,
  };
}

export function createHarvestPlanRows(input: {
  draft: HarvestReminderDraft;
  userId: string;
  pets: { id: string; name: string; animal_group?: string | null; kind?: string | null }[];
  newId: () => string;
  timeZone: string;
}): HarvestCarePlanRow[] {
  const who = expandHarvestWho(input.draft, input.pets);
  const windows = resolvedWindows(input.draft);
  const working: HarvestReminderDraft = {
    ...input.draft,
    windowStart: windows.start,
    windowEnd: windows.end,
    harvestQty: 0,
  };
  if (who.plantingId || (!who.petIds.length && who.areaId)) {
    return [
      harvestCarePlanRow({
        id: input.newId(),
        userId: input.userId,
        draft: working,
        plantingId: who.plantingId,
        areaId: who.areaId,
        timeZone: input.timeZone,
        harvestQty: 0,
      }),
    ];
  }
  const petIds = who.petIds;
  const batchId = petIds.length > 1 ? input.newId() : "";
  const names = petIds.map((id) => input.pets.find((pet) => pet.id === id)?.name ?? "").filter(Boolean);
  const batchLabel = petIds.length > 1 ? harvestWhoLabel(names) : "";
  working.batchLabel = batchLabel;
  return petIds.map((petId) =>
    harvestCarePlanRow({
      id: input.newId(),
      userId: input.userId,
      draft: working,
      petId,
      batchId,
      batchLabel,
      timeZone: input.timeZone,
      harvestQty: 0,
    }),
  );
}

export function draftFromHarvestPlan(
  plan: {
    pet_id?: string | null;
    area_id?: string | null;
    planting_id?: string | null;
    harvest_item_id?: string | null;
    harvest_qty?: number | null;
    window_start?: string | null;
    window_end?: string | null;
    repeat?: string | null;
    repeat_interval?: number | null;
    weekdays?: number | null;
    hour?: number | null;
    minute?: number | null;
    notify_on?: boolean | null;
    title?: string | null;
    icon?: string | null;
    color?: string | null;
    batch_id?: string | null;
    batch_label?: string | null;
    after_unit?: string | null;
    first_due?: string | null;
  },
  todayYmd: string,
): HarvestReminderDraft {
  const start = (plan.window_start ?? "").trim().slice(0, 10) || todayYmd;
  const end = (plan.window_end ?? "").trim().slice(0, 10) || start;
  const plantingId = (plan.planting_id ?? "").trim();
  const petId = (plan.pet_id ?? "").trim();
  const draft = emptyHarvestDraft(todayYmd);
  draft.harvestItemId = (plan.harvest_item_id ?? "").trim();
  draft.harvestQty = typeof plan.harvest_qty === "number" ? plan.harvest_qty : 0;
  draft.windowStart = start;
  draft.windowEnd = end;
  draft.windowMode = Boolean(end && start && end !== start);
  draft.repeat = (plan.repeat ?? "").trim() || HARVEST_DEFAULT_REPEAT;
  draft.repeatInterval = plan.repeat_interval && plan.repeat_interval > 0 ? plan.repeat_interval : 1;
  draft.weekdays = plan.weekdays ?? 0;
  draft.hour = HARVEST_DEFAULT_HOUR;
  draft.minute = HARVEST_DEFAULT_MINUTE;
  draft.allDay = true;
  draft.notifyOn = plan.notify_on !== false;
  draft.title = (plan.title ?? "").trim();
  draft.icon = clipHarvestIcon(plan.icon);
  draft.color = clipHarvestColor(plan.color) || defaultHarvestColor();
  draft.batchLabel = (plan.batch_label ?? "").trim();
  draft.afterUnit = (plan.after_unit ?? "").trim();
  draft.firstDue = (plan.first_due ?? "").trim().slice(0, 10);
  if (plantingId) {
    draft.whoKind = "planting";
    draft.plantingId = plantingId;
    draft.areaId = (plan.area_id ?? "").trim();
  } else if (petId) {
    draft.whoKind = "pet";
    draft.petIds = [petId];
  }
  return draft;
}

export function applyHarvestDraftToRow(input: {
  existing: HarvestCarePlanRow;
  draft: HarvestReminderDraft;
  petId?: string;
  timeZone: string;
}): HarvestCarePlanRow {
  const next = harvestCarePlanRow({
    id: input.existing.id,
    userId: input.existing.user_id,
    draft: input.draft,
    petId: input.petId ?? input.existing.pet_id ?? "",
    plantingId: input.existing.planting_id ?? "",
    areaId: input.existing.area_id ?? "",
    batchId: input.existing.batch_id ?? "",
    batchLabel: input.draft.batchLabel || input.existing.batch_label || "",
    timeZone: input.timeZone,
    harvestQty: 0,
    assigneeId: input.existing.assignee_id,
    assigneeKidKeyId: input.existing.assignee_kid_key_id,
  });
  return next;
}

export const HARVEST_REMINDER_COPY = {
  title: "Harvest reminder",
  add: "Add harvest reminder",
  who: "Who",
  whoPick: "Choose animals",
  what: "What",
  itemPick: "Choose an item",
  look: "Look",
  name: "Name",
  color: "Color",
  when: "When",
  onDate: "On a date",
  between: "Between dates",
  repeat: "Repeat",
  notify: "Notify me",
  notifyHint: "Phone alerts for this reminder stay on the mobile app.",
  save: "Save",
  remove: "Remove this reminder",
  cancel: "Cancel",
  empty: "No harvest windows yet.",
  batchOne: "This animal only",
  petsNone: "Add an animal first.",
  itemsNone: "Add harvest items on the Harvest page first.",
} as const;

export function harvestBatchEditPrompt(count: number): string {
  return `Change this animal only, or all ${count} animals?`;
}

export function harvestBatchAllLabel(count: number): string {
  return `All ${count} animals`;
}

export function harvestBatchCountLabel(count: number): string {
  return `${count} animals`;
}


