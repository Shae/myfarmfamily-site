import { copyPlacement, emptyPlacement, nz, STATUS_PLAN, STATUS_PLANTED, STATUS_REMOVED, type BedPlacement } from "./bed-placement";
import { clearGroup } from "./bed-groups";

/** Plan → planted helpers. Port of BedPlanting.java. */

export const VIEW_PLAN = "plan";
export const VIEW_PLANTED = "planted";
export const REASON_DIED = "died";
export const REASON_HARVESTED = "harvested_out";
export const REASON_THINNED = "thinned";
export const ALPHA_SOLID = 1;
export const ALPHA_PLAN = 0.4;
export const ALPHA_GHOST = 0.15;

export function defaultCount(selected: number): number {
  return Math.max(1, selected);
}

export function selectablePlant(row: BedPlacement | null): boolean {
  return Boolean(row && !row.deletedAt && row.status === STATUS_PLAN);
}

export function sameType(selected: BedPlacement[] | null, candidate: BedPlacement | null): boolean {
  if (!selectablePlant(candidate)) return false;
  if (!selected?.length) return true;
  return nz(selected[0].plantTypeId) === nz(candidate!.plantTypeId);
}

export function applyPlanted(row: BedPlacement, plantingId: string, plantedOn: string): void {
  row.status = STATUS_PLANTED;
  row.plantingId = plantingId;
  row.plantedOn = plantedOn;
  row.removedOn = "";
}

export function applyRemoved(row: BedPlacement, removedOn: string): void {
  row.status = STATUS_REMOVED;
  row.removedOn = removedOn;
  row.deletedAt = "";
}

export function logsLoss(reason: string | null | undefined): boolean {
  const r = (reason ?? "").trim();
  return r === REASON_DIED || r === REASON_THINNED;
}

export function splitTransplant(planted: BedPlacement, xIn: number, yIn: number, removedOn: string, newId: string): { oldRow: BedPlacement; newRow: BedPlacement } {
  const oldX = planted.xIn;
  const oldY = planted.yIn;
  planted.status = STATUS_REMOVED;
  planted.removedOn = removedOn;
  planted.xIn = oldX;
  planted.yIn = oldY;
  planted.deletedAt = "";
  const next = emptyPlacement();
  next.id = newId;
  next.userId = planted.userId;
  next.areaId = planted.areaId;
  next.seasonYear = planted.seasonYear;
  next.plantTypeId = planted.plantTypeId;
  next.layoutId = planted.layoutId;
  next.plantingId = planted.plantingId;
  next.status = STATUS_PLANTED;
  next.xIn = xIn;
  next.yIn = yIn;
  next.spacingIn = planted.spacingIn;
  next.label = planted.label;
  next.note = planted.note;
  next.plantedOn = planted.plantedOn;
  next.removedOn = "";
  clearGroup(next);
  return { oldRow: planted, newRow: next };
}

export function visibleOnCanvas(row: BedPlacement | null): boolean {
  return Boolean(row && !row.deletedAt && row.status !== STATUS_REMOVED);
}

export function plantingAlpha(row: BedPlacement | null, view: string | null): number {
  if (!row || row.status === STATUS_PLANTED) return ALPHA_SOLID;
  if (view === VIEW_PLANTED) return ALPHA_GHOST;
  return ALPHA_PLAN;
}

export function copyPlanted(row: BedPlacement): BedPlacement {
  return copyPlacement(row);
}
