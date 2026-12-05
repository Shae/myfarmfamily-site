import { isMyFarm, type KeyOption } from "./key-session";
import { harvestPeriodStart, type HarvestPeriod } from "./harvest";

export type MoneyScope = "all" | "farm" | "personal" | "mixed";
export type MoneyShow = "all" | "costs" | "sales";

export const MONEY_PERIODS: { value: HarvestPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export const MONEY_SCOPES: { value: MoneyScope; label: string }[] = [
  { value: "all", label: "All" },
  { value: "farm", label: "Farm" },
  { value: "personal", label: "Personal" },
  { value: "mixed", label: "Mixed" },
];

export const MONEY_SHOW: { value: MoneyShow; label: string }[] = [
  { value: "all", label: "Costs and sales" },
  { value: "costs", label: "Costs" },
  { value: "sales", label: "Sales" },
];

export const COST_CATEGORIES = [
  { value: "feed", label: "Feed" },
  { value: "vet", label: "Vet" },
  { value: "meds", label: "Meds" },
  { value: "supplies", label: "Supplies" },
  { value: "equipment", label: "Equipment" },
  { value: "bedding", label: "Bedding" },
  { value: "grooming", label: "Grooming" },
  { value: "boarding", label: "Boarding" },
  { value: "other", label: "Other" },
];

export function moneyWriteAllowed(input: {
  preview: boolean;
  kidRestricted: boolean;
  key: KeyOption | null | undefined;
}): boolean {
  if (input.preview || input.kidRestricted) return false;
  if (!input.key || isMyFarm(input.key)) return true;
  const scopes = input.key.scopes;
  if (scopes && ("money.view" in scopes || "money_view" in scopes)) {
    return scopes["money.view"] === true || scopes.money_view === true;
  }
  return input.key.kind.trim().toLowerCase() === "family";
}

export function inMoneyPeriod(iso: string, start: Date): boolean {
  const at = new Date(iso);
  return !Number.isNaN(at.getTime()) && at >= start;
}

export function moneyPeriodStart(now: Date, period: HarvestPeriod, timeZone: string): Date {
  return harvestPeriodStart(now, period, timeZone);
}

export function matchesScope(scope: string, wanted: MoneyScope): boolean {
  if (wanted === "all") return true;
  return (scope || "farm").trim().toLowerCase() === wanted;
}

export function saleUnpaid(status: string): boolean {
  const value = status.trim().toLowerCase();
  return value === "unpaid" || value === "partial" || value === "due";
}
