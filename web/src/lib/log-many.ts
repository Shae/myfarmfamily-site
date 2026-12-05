import { isMyFarm, type KeyOption } from "./key-session";
import { defaultKey } from "./action-icons";

export const BULK_MAX_PETS = 500;
export const BULK_MAX_KINDS = 10;
export const BULK_MAX_ENTRIES = 1500;

export const BULK_ACTIONS = [
  { kind: "walk", label: "Walk" },
  { kind: "feed", label: "Feed" },
  { kind: "water", label: "Water" },
  { kind: "clean", label: "Clean" },
  { kind: "check", label: "Check" },
  { kind: "med", label: "Medication" },
  { kind: "note", label: "Note" },
  { kind: "brush", label: "Brush" },
  { kind: "treat", label: "Give treat" },
  { kind: "exercise", label: "Exercise" },
] as const;

/**
 * Icon for a Log for many tile.
 * Walk, Feed, Water, Clean, Check, and Medication follow ActionIcons.defaultKey.
 * Brush, Give treat, and Exercise follow BulkLogKinds.suggestionIcon, except
 * Exercise: suggestionIcon returns dog_walk, which is already Walk, and the
 * care-action list keyword for exercise is kettlebell.
 * Note is not in defaultKey. The care-action list keyword "notes" is clipboard.
 */
const BULK_ICON: Record<string, string> = {
  note: "clipboard",
  brush: "brush",
  treat: "bone",
  exercise: "kettlebell",
};

export function bulkActionIcon(kind: string): string {
  const key = kind.trim().toLowerCase();
  return BULK_ICON[key] ?? defaultKey(key);
}

export function logManyWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  const scopes = input.key.scopes;
  if (scopes && ("care.log" in scopes || "care_log" in scopes)) {
    return scopes["care.log"] !== false && scopes.care_log !== false;
  }
  return input.key.kind.trim().toLowerCase() === "family";
}

export type BulkReason = "archived" | "gone" | "view" | null;

export function bulkReason(pet: { deceased?: boolean | null; archived?: boolean | null }, canLog: boolean): BulkReason {
  if (pet.deceased) return "gone";
  if (pet.archived) return "archived";
  if (!canLog) return "view";
  return null;
}

export function bulkReasonLabel(reason: BulkReason): string {
  if (reason === "gone") return "No longer with you";
  if (reason === "archived") return "Archived";
  if (reason === "view") return "View only";
  return "";
}

export function bulkCapMessage(petCount: number, kindCount: number): string {
  if (kindCount > BULK_MAX_KINDS) return "Choose 10 actions or fewer.";
  if (petCount > BULK_MAX_PETS) return "Choose 500 animals or fewer.";
  if (petCount * kindCount > BULK_MAX_ENTRIES) return "This would write more than 1,500 logs. Uncheck some animals or actions.";
  return "";
}
