/** Device settings from SettingsStore and TextScale. They stay in this browser. */

const TEXT_KEY = "mff.text_step";
const UNITS_KEY = "mff.display.units";
const PAGE_KEY = "mff.pet.page.view";
const CONFIRM_KEY = "mff.logMany.confirmAfterLog";
const TILE_ORDER_KEY = "mff.logMany.tileOrder";
const TILE_HIDDEN_KEY = "mff.logMany.tileHidden";
const LOCATION_KEY = "mff.location";
const REMINDERS_KEY = "mff.reminders";
const TRASH_KEY = "mff.trash.graceDays";
const ALERTS_KEY = "mff.alerts";
const ACTIONS_KEY = "mff.care.actions";

export const CARE_ACTIONS = ["feed", "water", "meds", "walk", "groom", "clean", "play", "harvest"] as const;

/** AlertType ids and alert_type_* titles. AlertSettingsFragment paints these. */
export const ALERT_TYPES = [
  { id: "access_ending", label: "Access ending" },
  { id: "unread", label: "Unread messages" },
  { id: "transfer", label: "Pending transfers" },
  { id: "care_overdue", label: "Overdue care" },
  { id: "harvest_due", label: "Harvest due" },
  { id: "breeding_due", label: "Breeding due" },
  { id: "storage_full", label: "Cloud storage" },
  { id: "slots_plan", label: "Slots and plan" },
  { id: "gift_invite", label: "Gifts and invites" },
  { id: "support_reply", label: "Support replies" },
  { id: "garden_stock", label: "Plant stock low" },
] as const;

export const ALERT_KINDS = ALERT_TYPES.map((row) => row.id);

const LEGACY_ALERT: Record<string, string> = {
  transfers: "transfer",
  gifts: "gift_invite",
  invites: "gift_invite",
  support: "support_reply",
  access: "access_ending",
  breeding: "breeding_due",
  harvest: "harvest_due",
  seed: "garden_stock",
};

export type Units = "auto" | "metric" | "imperial";
export type PetPage = "simple" | "detailed";

export function textFactor(step: number): number {
  const clamped = Math.max(0, Math.min(6, Math.round(step)));
  return 1 + clamped * 0.0625;
}

export function readTextStep(): number {
  const raw = readNumber(TEXT_KEY);
  return raw == null ? 2 : Math.max(0, Math.min(6, raw));
}

export function writeTextStep(step: number): number {
  const next = Math.max(0, Math.min(6, Math.round(step)));
  write(TEXT_KEY, String(next));
  applyTextStep(next);
  return next;
}

export function applyTextStep(step = readTextStep()): void {
  if (typeof document === "undefined") return;
  document.documentElement.style.fontSize = `${16 * textFactor(step)}px`;
}

export function clearTextStep(): void {
  if (typeof document === "undefined") return;
  document.documentElement.style.fontSize = "";
}

export function readUnits(): Units {
  const value = read(UNITS_KEY);
  return value === "metric" || value === "imperial" ? value : "auto";
}

export function writeUnits(value: string): Units {
  const next: Units = value === "metric" || value === "imperial" ? value : "auto";
  write(UNITS_KEY, next);
  return next;
}

export function readPetPage(): PetPage {
  return read(PAGE_KEY) === "simple" ? "simple" : "detailed";
}

export function writePetPage(value: string): PetPage {
  const next: PetPage = value === "simple" ? "simple" : "detailed";
  write(PAGE_KEY, next);
  return next;
}

export function readConfirmAfterLog(): boolean {
  const value = read(CONFIRM_KEY);
  return value == null ? true : value !== "false";
}

export function writeConfirmAfterLog(on: boolean): boolean {
  write(CONFIRM_KEY, on ? "true" : "false");
  return on;
}

/** SettingsStore.logMany.tileOrder. Phone prefs on this browser. */
export function readBulkTileOrder(): string {
  return read(TILE_ORDER_KEY) ?? "";
}

export function writeBulkTileOrder(csv: string): string {
  write(TILE_ORDER_KEY, csv);
  return csv;
}

/** SettingsStore.logMany.tileHidden. Phone prefs on this browser. */
export function readBulkTileHidden(): string {
  return read(TILE_HIDDEN_KEY) ?? "";
}

export function writeBulkTileHidden(csv: string): string {
  write(TILE_HIDDEN_KEY, csv);
  return csv;
}

export function readUseLocation(): boolean {
  return read(LOCATION_KEY) === "true";
}

export function writeUseLocation(on: boolean): boolean {
  write(LOCATION_KEY, on ? "true" : "false");
  return on;
}

export function readReminders(): boolean {
  const value = read(REMINDERS_KEY);
  return value == null ? true : value !== "false";
}

export function writeReminders(on: boolean): boolean {
  write(REMINDERS_KEY, on ? "true" : "false");
  return on;
}

export function readTrashGrace(): number {
  const value = readNumber(TRASH_KEY);
  return value == null ? 30 : Math.max(1, Math.min(365, Math.round(value)));
}

export function writeTrashGrace(days: number): number {
  const next = Math.max(1, Math.min(365, Math.round(days)));
  write(TRASH_KEY, String(next));
  return next;
}

export type AlertPrefs = { kinds: string[]; soonDays: number };

/** Older browsers stored a short enabled list (unread, transfers, gifts, invites, support). */
export function normalizeAlertKinds(raw: readonly string[]): string[] {
  const known = new Set<string>(ALERT_KINDS);
  const current = raw.filter((kind) => known.has(kind));
  const legacy = raw.filter((kind) => !known.has(kind));
  if (legacy.length === 0) return current;
  const enabled = new Set<string>(ALERT_KINDS);
  const old = new Set(raw);
  if (!old.has("unread")) enabled.delete("unread");
  if (!old.has("transfers") && !old.has("transfer")) enabled.delete("transfer");
  if (!old.has("gifts") && !old.has("invites") && !old.has("gift_invite")) enabled.delete("gift_invite");
  if (!old.has("support") && !old.has("support_reply")) enabled.delete("support_reply");
  for (const kind of raw) {
    const id = LEGACY_ALERT[kind];
    if (id) enabled.add(id);
  }
  for (const id of current) enabled.add(id);
  return [...enabled];
}

export function readAlertPrefs(): AlertPrefs {
  const raw = read(ALERTS_KEY);
  if (!raw) return { kinds: [...ALERT_KINDS], soonDays: 1 };
  try {
    const parsed = JSON.parse(raw) as { kinds?: unknown; soonDays?: unknown };
    const kinds = Array.isArray(parsed.kinds) ? normalizeAlertKinds(parsed.kinds.map((kind) => String(kind))) : [...ALERT_KINDS];
    const soon = Number(parsed.soonDays);
    return { kinds, soonDays: Number.isFinite(soon) ? Math.max(0, Math.min(30, soon)) : 1 };
  } catch {
    return { kinds: [...ALERT_KINDS], soonDays: 1 };
  }
}

export function writeAlertPrefs(prefs: AlertPrefs): AlertPrefs {
  const next = { kinds: normalizeAlertKinds(prefs.kinds), soonDays: Math.max(0, Math.min(30, Math.round(prefs.soonDays))) };
  write(ALERTS_KEY, JSON.stringify(next));
  return next;
}

export function readHiddenActions(): string[] {
  const raw = read(ACTIONS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((kind) => String(kind)) : [];
  } catch {
    return [];
  }
}

export function writeHiddenActions(kinds: string[]): string[] {
  write(ACTIONS_KEY, JSON.stringify(kinds));
  return kinds;
}

function read(key: string): string | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(key);
}

function readNumber(key: string): number | null {
  const value = read(key);
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function write(key: string, value: string): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(key, value);
}
