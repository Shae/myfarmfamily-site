import { isMyFarm, type KeyOption } from "./key-session";

export const BREEDING_STATUS = ["possible", "confirmed", "lost", "delivered"] as const;
export type BreedingStatus = (typeof BREEDING_STATUS)[number];

export const BREEDING_METHODS = [
  { value: "natural", label: "Natural" },
  { value: "ai", label: "Artificial insemination (AI)" },
  { value: "unknown", label: "Unknown" },
] as const;

export const CHECK_METHODS = [
  { value: "ultrasound", label: "Ultrasound" },
  { value: "palpation", label: "Palpation" },
  { value: "blood", label: "Blood test" },
  { value: "milk", label: "Milk test" },
  { value: "xray", label: "X-ray" },
  { value: "observed", label: "Seen" },
  { value: "other", label: "Other" },
] as const;

export const CHECK_RESULTS = [
  { value: "pregnant", label: "Pregnant" },
  { value: "open", label: "Open" },
  { value: "recheck", label: "Recheck" },
] as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function breedingWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  const scopes = input.key.scopes;
  if (scopes && ("breeding.log" in scopes || "breeding_log" in scopes)) {
    return scopes["breeding.log"] !== false && scopes.breeding_log !== false;
  }
  return input.key.kind.trim().toLowerCase() === "family";
}

export function storkLockedMessage(text: string): boolean {
  return /stork_watch_locked/i.test(text);
}

export function storkLockedCopy(): string {
  return "Group breedings and pregnancy checks need Stork Watch. That unlock is not on the web yet. Use the My Farm Family mobile app for now.";
}

/** StorkWatchFragment pills from status and due window. */
export function storkPill(row: Record<string, unknown>, today: Date): string {
  const status = String(row.status ?? "").trim().toLowerCase();
  if (status === "delivered") return "Delivered";
  if (status === "possible") return "Possible";
  if (status !== "confirmed") return "Possible";
  const start = dateOnly(row.due_start);
  if (!start) return "Expecting";
  const days = daysBetween(todayIso(today), start);
  return days <= 0 || days <= Math.max(1, Math.round(gestationOf(row) * 0.1)) ? "Due soon" : "Expecting";
}

function gestationOf(row: Record<string, unknown>): number {
  const days = Number(row.gestation_days);
  return Number.isFinite(days) && days > 0 ? days : 63;
}

export function storkDueLine(row: Record<string, unknown>): string {
  const start = dateOnly(row.due_start);
  const end = dateOnly(row.due_end);
  if (start && end && start !== end) return `Due ${shortDate(start)} to ${shortDate(end)}`;
  if (start) return `Due ${shortDate(start)}`;
  return "Due date not known yet. Edit the breeding to add one.";
}

export function storkBredLine(row: Record<string, unknown>): string {
  const start = dateOnly(row.bred_start);
  const end = dateOnly(row.bred_end);
  if (start && end && start !== end) return `Bred ${shortDate(start)} – ${shortDate(end)}`;
  if (start) return `Bred ${shortDate(start)}`;
  return "";
}

export function storkSireLine(row: Record<string, unknown>): string {
  const name = String(row.sire_name ?? "").trim();
  if (name) return `with ${name}`;
  const method = String(row.method ?? "").trim().toLowerCase();
  if (method === "ai") return "AI";
  return "Unknown father";
}

export function femaleEligible(pet: { sex?: string | null; deceased?: boolean | null; archived?: boolean | null; animal_group?: string | null }): boolean {
  if (pet.deceased || pet.archived) return false;
  if (String(pet.sex ?? "").trim().toLowerCase() !== "female") return false;
  const group = String(pet.animal_group ?? "").trim().toLowerCase();
  return !group || group === "mammal" || group === "unknown";
}

export function dateOnly(value: unknown): string {
  const text = String(value ?? "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

export function todayIso(today = new Date()): string {
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function daysBetween(from: string, to: string): number {
  const start = Date.parse(`${from}T12:00:00`);
  const end = Date.parse(`${to}T12:00:00`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.round((end - start) / 86_400_000);
}

function shortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  return `${MONTHS[Number(match[2]) - 1]} ${Number(match[3])}`;
}
