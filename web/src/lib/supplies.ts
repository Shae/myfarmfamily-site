import { isMyFarm, type KeyOption } from "./key-session";

export const SUPPLY_KINDS = [
  { value: "food", label: "Food" },
  { value: "breeding", label: "Breeding" },
  { value: "medicine", label: "Medicine cabinet" },
  { value: "other", label: "Other" },
] as const;

export const SUPPLY_STATUSES = [
  { value: "all", label: "All" },
  { value: "out", label: "Out" },
  { value: "low", label: "Running low" },
] as const;

export function suppliesUnlocked(input: { productIds: string[]; unlockAll: boolean }): boolean {
  if (input.unlockAll) return true;
  return input.productIds.includes("feature_supplies") || input.productIds.includes("supplies");
}

export function suppliesWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  return input.key.kind.trim().toLowerCase() === "family";
}

export function supplyKind(category: string): string {
  const key = category.trim().toLowerCase();
  if (!key || key === "food") return "food";
  if (key === "meds" || key === "medicine") return "medicine";
  if (key === "breeding") return "breeding";
  return "other";
}

export function supplyIsOut(amount: number | null): boolean {
  return amount != null && Number.isFinite(amount) && amount <= 0;
}

export function supplyIsLow(amount: number | null, lowValue: number | null): boolean {
  if (amount == null || lowValue == null || !Number.isFinite(amount) || !Number.isFinite(lowValue)) return false;
  return amount > 0 && amount <= lowValue;
}

export function supplyMatches(
  item: { category: string; amount: number | null; lowValue: number | null; name: string },
  status: string,
  kinds: string[],
  search: string,
): boolean {
  if (status === "out" && !supplyIsOut(item.amount)) return false;
  if (status === "low" && !supplyIsLow(item.amount, item.lowValue)) return false;
  if (kinds.length && !kinds.includes(supplyKind(item.category))) return false;
  const q = search.trim().toLowerCase();
  if (q && !item.name.toLowerCase().includes(q)) return false;
  return true;
}
