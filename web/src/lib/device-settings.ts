/** Device settings from SettingsStore and TextScale. They stay in this browser. */

const TEXT_KEY = "mff.text_step";
const UNITS_KEY = "mff.display.units";
const PAGE_KEY = "mff.pet.page.view";
const CONFIRM_KEY = "mff.logMany.confirmAfterLog";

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
