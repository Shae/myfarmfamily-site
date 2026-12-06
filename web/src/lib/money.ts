import { isMyFarm, type KeyOption } from "./key-session";
import { harvestPeriodStart, type HarvestPeriod } from "./harvest";
import { zonedParts } from "./time";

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

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function runtimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Local calendar day of an instant, YYYY-MM-DD. Never `new Date("YYYY-MM-DD")`. */
export function localDateKey(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

/**
 * A YYYY-MM-DD string is a local calendar day and is compared to the period
 * start's local date. A timestamp is an instant.
 */
export function inMoneyPeriod(iso: string, start: Date, timeZone?: string | null): boolean {
  const raw = iso.trim();
  const zone = timeZone && timeZone.trim() ? timeZone.trim() : runtimeZone();
  if (DATE_ONLY.test(raw)) return raw >= localDateKey(start, zone);
  const at = new Date(raw);
  return !Number.isNaN(at.getTime()) && at >= start;
}

/** SaleRefundPopup: a positive amount, clamped to the remaining sale cents. */
export function refundCents(dollars: string, capCents: number): number | null {
  const value = Number(dollars);
  if (!Number.isFinite(value) || value <= 0) return null;
  const cents = Math.round(value * 100);
  const cap = Math.round(capCents);
  if (cents <= 0 || cap <= 0) return null;
  return Math.min(cents, cap);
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
