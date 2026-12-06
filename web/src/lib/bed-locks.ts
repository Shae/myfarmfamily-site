import { copyShape, type BedShape } from "./bed-shape";
import type { BedPlacement } from "./bed-placement";

export const PLACE_DIM_ALPHA = 0.45;

export function areaLocked(area: BedShape | null | undefined): boolean {
  return Boolean(area?.locked);
}

export function bedLocked(bed: BedShape | null | undefined): boolean {
  return Boolean(bed?.locked);
}

export function plantLocked(area: BedShape | null | undefined, placementId: string | null | undefined): boolean {
  if (!area || !placementId) return false;
  return area.plantLocks.includes(placementId);
}

export function groupLocked(area: BedShape | null | undefined, members: BedPlacement[] | null | undefined): boolean {
  if (!area || !members?.length) return false;
  return members.some((row) => plantLocked(area, row.id));
}

export function blocksEdit(locked: boolean): boolean {
  return locked;
}

export function blocksDelete(locked: boolean): boolean {
  return locked;
}

export function setLocked(shape: BedShape, locked: boolean): BedShape {
  const next = copyShape(shape);
  next.locked = locked;
  next.lockExplicit = true;
  return next;
}

export function setPlantLocked(area: BedShape, placementId: string, locked: boolean): BedShape {
  const next = copyShape(area);
  const set = new Set(next.plantLocks);
  if (locked) set.add(placementId);
  else set.delete(placementId);
  next.plantLocks = [...set];
  return next;
}

export function placingLock(plantingId: string | null | undefined): boolean {
  return Boolean(plantingId);
}

export function placeLocked(placingPlantingId: string | null | undefined, editAll: boolean, row: BedPlacement | null): boolean {
  if (editAll || !placingLock(placingPlantingId) || !row) return false;
  return placingPlantingId !== row.plantingId;
}

export function placeAlpha(placingPlantingId: string | null | undefined, editAll: boolean, row: BedPlacement | null): number {
  return placeLocked(placingPlantingId, editAll, row) ? PLACE_DIM_ALPHA : 1;
}

export type AreaGuardSource = "AREA_STEP" | "BED_DELETE" | "REDRAW" | "WHOLE_AREA" | "REPAIR" | "UNDO" | "MEASURE" | "SEED" | "OTHER";

export function mayWriteAreaShape(source: AreaGuardSource, areaIsLocked: boolean): boolean {
  if (areaIsLocked) return false;
  return source === "AREA_STEP";
}

export function mayDeleteArea(fromAreaMenu: boolean, areaIsLocked: boolean, confirmed: boolean): boolean {
  return fromAreaMenu && !areaIsLocked && confirmed;
}

export function keepAreaAfterBedOp(area: BedShape | null): BedShape | null {
  return area ? copyShape(area) : null;
}

export function keyCanEdit(scopes: Record<string, unknown> | null | undefined, myFarm: boolean): boolean {
  if (myFarm) return true;
  if (!scopes) return false;
  return scopes.edit === true;
}
