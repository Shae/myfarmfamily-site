/** NeedList stock vs free cap used by Build my season. Pure. */

import { METHOD_BOUGHT, METHOD_TRANSPLANT, nz } from "./season-dates";

export const FORM_SEEDS = "seeds";
export const FORM_STARTS = "starts";
export const MODE_STOCK = "stock";
export const MODE_FREE = "free";

export type StockLot = {
  form: string;
  unit?: string;
  qtyOnHand: number | null;
  archived?: boolean;
  removed?: boolean;
};

export function formForMethod(method: string | null | undefined): string {
  const m = nz(method);
  if (m === METHOD_BOUGHT || m === METHOD_TRANSPLANT) return FORM_STARTS;
  return FORM_SEEDS;
}

export function hasAnyStock(lots: StockLot[] | null | undefined, form: string): boolean {
  if (!lots) return false;
  for (const lot of lots) {
    if (!matches(lot, form)) continue;
    if (lot.qtyOnHand == null) return true;
    if (lot.qtyOnHand > 0) return true;
  }
  return false;
}

export function defaultMode(lots: StockLot[] | null | undefined, method: string | null | undefined): string {
  return hasAnyStock(lots, formForMethod(method)) ? MODE_STOCK : MODE_FREE;
}

export function trackedOnHand(lots: StockLot[] | null | undefined, form: string): number {
  if (!lots) return 0;
  let n = 0;
  for (const lot of lots) {
    if (!matches(lot, form) || lot.qtyOnHand == null) continue;
    if (lot.qtyOnHand > 0) n += Math.floor(lot.qtyOnHand);
  }
  return n;
}

export function untracked(lots: StockLot[] | null | undefined, form: string): boolean {
  if (!lots) return false;
  return lots.some((lot) => matches(lot, form) && lot.qtyOnHand == null);
}

export function capToStock(wanted: number, lots: StockLot[] | null | undefined, method: string | null | undefined): number {
  const want = Math.max(0, wanted);
  const form = formForMethod(method);
  if (untracked(lots, form)) return Math.max(1, want);
  const have = trackedOnHand(lots, form);
  if (have <= 0) return 0;
  return Math.min(want, have);
}

function resolvedForm(form: string, unit: string | undefined): string {
  const f = nz(form).toLowerCase();
  if (f) return f;
  const u = nz(unit).toLowerCase();
  if (u === "starts" || u === "each" || u === "plants") return FORM_STARTS;
  return FORM_SEEDS;
}

function matches(lot: StockLot, form: string): boolean {
  if (lot.archived || lot.removed) return false;
  const f = resolvedForm(lot.form, lot.unit);
  if (form === FORM_STARTS) return f === FORM_STARTS || f === "cuttings" || f === "bare_root";
  return f === FORM_SEEDS || f === "" || f === "seed";
}
