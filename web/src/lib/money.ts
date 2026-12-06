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

/** SaleMath.refundCap: what is left of the sale after refunds already saved. */
export function refundCap(amountCents: number, alreadyRefunded: number): number {
  const amount = Number.isFinite(amountCents) ? amountCents : 0;
  const already = Number.isFinite(alreadyRefunded) ? alreadyRefunded : 0;
  return Math.max(0, amount - Math.max(0, already));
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

/**
 * CloudMoney.refund → sale_refund.
 * A blank line id is the whole sale (the app sends JsonNull).
 */
export function saleRefundArgs(
  saleId: string,
  amountCents: number,
  refundedOn: string,
  reason: string,
  lineId: string,
): {
  p_sale_id: string;
  p_amount_cents: number;
  p_refunded_on: string | null;
  p_reason: string;
  p_line_id: string | null;
} {
  const when = refundedOn.trim();
  const line = lineId.trim();
  return {
    p_sale_id: saleId,
    p_amount_cents: Math.round(amountCents),
    p_refunded_on: when ? when : null,
    p_reason: reason.trim(),
    p_line_id: line ? line : null,
  };
}

/** CloudMoney.refundDelete → sale_refund_delete. */
export function saleRefundDeleteArgs(refundId: string): { p_refund_id: string } {
  return { p_refund_id: refundId };
}

/** CloudMoney.markUnpaid → sale_mark_unpaid. A blank due date is JsonNull. */
export function saleMarkUnpaidArgs(saleId: string, dueOn: string): { p_sale_id: string; p_due_on: string | null } {
  const due = dueOn.trim();
  return { p_sale_id: saleId, p_due_on: due || null };
}

/** CloudMoney.saveSaleTrace → save_sale_trace. p_trace is the trace object. */
export function saleTraceArgs(
  saleId: string,
  trace: { sale_line_id?: string; pet_id?: string; lot_code?: string; slaughtered_on?: string; processor?: string; packaged_on?: string; note?: string },
): { p_sale_id: string; p_trace: Record<string, string> } {
  const body: Record<string, string> = {};
  for (const key of ["sale_line_id", "pet_id", "lot_code", "slaughtered_on", "processor", "packaged_on", "note"] as const) {
    const value = (trace[key] ?? "").trim();
    if (value) body[key] = value;
  }
  return { p_sale_id: saleId, p_trace: body };
}

/** MoneyDates.ymd: the device's local calendar day. */
export function moneyToday(now = new Date()): string {
  return localDateKey(now, runtimeZone());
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
