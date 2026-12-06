import { copyPlacement, nz, placementLive, type BedPlacement } from "./bed-placement";

/** Command/snapshot undo. Port of BedHistory.java. */

export const HISTORY_MAX = 50;
export const HISTORY_OK = 0;
export const HISTORY_EMPTY = 1;
export const HISTORY_PLANTED = 2;
export const HISTORY_CONFLICT = 3;

export type HistoryStep = {
  before: BedPlacement[];
  after: BedPlacement[];
  shapeBefore: string | null;
  shapeAfter: string | null;
  plantingChange: boolean;
};

export type HistoryApply = {
  save: BedPlacement[];
  removeIds: string[];
  shapeJson: string | null;
};

export class BedHistory {
  undo: HistoryStep[] = [];
  redo: HistoryStep[] = [];

  clear(): void {
    this.undo = [];
    this.redo = [];
  }

  canUndo(): boolean {
    return this.undo.length > 0;
  }

  canRedo(): boolean {
    return this.redo.length > 0;
  }

  undoSize(): number {
    return this.undo.length;
  }

  redoSize(): number {
    return this.redo.length;
  }

  push(before: BedPlacement[] | null, after: BedPlacement[] | null, shapeBefore: string | null, shapeAfter: string | null, plantingChange: boolean): boolean {
    const step = makeStep(before, after, shapeBefore, shapeAfter, plantingChange);
    if (!step) return false;
    this.undo.push(step);
    while (this.undo.length > HISTORY_MAX) this.undo.shift();
    this.redo = [];
    return true;
  }

  takeUndo(): HistoryStep | null {
    const step = this.undo.pop();
    if (!step) return null;
    this.redo.push(step);
    return step;
  }

  takeRedo(): HistoryStep | null {
    const step = this.redo.pop();
    if (!step) return null;
    this.undo.push(step);
    return step;
  }

  dropUndo(): HistoryStep | null {
    return this.undo.pop() ?? null;
  }

  dropRedo(): HistoryStep | null {
    return this.redo.pop() ?? null;
  }
}

export function makeStep(
  before: BedPlacement[] | null,
  after: BedPlacement[] | null,
  shapeBefore: string | null,
  shapeAfter: string | null,
  plantingChange: boolean,
): HistoryStep | null {
  const b = copies(before);
  const a = copies(after);
  const shape = shapeBefore != null || shapeAfter != null;
  if (!b.length && !a.length && !shape && !plantingChange) return null;
  return { before: b, after: a, shapeBefore, shapeAfter, plantingChange };
}

export function checkHistory(step: HistoryStep | null, current: BedPlacement[] | null, shapeJson: string | null, undo = true): number {
  if (!step) return HISTORY_EMPTY;
  const expectPresent = undo ? step.after : step.before;
  const expectGone = undo ? step.before : step.after;
  const now = byId(current);
  for (const row of expectPresent) {
    const live = now.get(row.id);
    if (!live || !sameContent(live, row)) return HISTORY_CONFLICT;
  }
  for (const row of expectGone) {
    if (findPlacement(expectPresent, row.id)) continue;
    const live = now.get(row.id);
    if (live && placementLive(live)) return HISTORY_CONFLICT;
  }
  const want = undo ? step.shapeAfter : step.shapeBefore;
  if (want != null) {
    const have = shapeJson ?? "";
    if (want !== have) return HISTORY_CONFLICT;
  }
  return HISTORY_OK;
}

export function undoApply(step: HistoryStep): HistoryApply {
  const save: BedPlacement[] = [];
  const remove: string[] = [];
  for (const after of step.after) {
    if (!findPlacement(step.before, after.id)) remove.push(after.id);
  }
  for (const before of step.before) save.push(copyPlacement(before));
  return { save, removeIds: remove, shapeJson: step.shapeBefore };
}

export function redoApply(step: HistoryStep): HistoryApply {
  const save: BedPlacement[] = [];
  const remove: string[] = [];
  for (const before of step.before) {
    if (!findPlacement(step.after, before.id)) remove.push(before.id);
  }
  for (const after of step.after) save.push(copyPlacement(after));
  return { save, removeIds: remove, shapeJson: step.shapeAfter };
}

export function sameContent(a: BedPlacement | null, b: BedPlacement | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.areaId === b.areaId &&
    a.seasonYear === b.seasonYear &&
    nz(a.layoutId) === nz(b.layoutId) &&
    a.plantTypeId === b.plantTypeId &&
    nz(a.plantingId) === nz(b.plantingId) &&
    a.status === b.status &&
    eq(a.xIn, b.xIn) &&
    eq(a.yIn, b.yIn) &&
    nz(a.groupId) === nz(b.groupId) &&
    objEq(a.groupRow, b.groupRow) &&
    objEq(a.groupCol, b.groupCol) &&
    objEq(a.groupRows, b.groupRows) &&
    objEq(a.groupCols, b.groupCols) &&
    objEq(a.groupOriginXIn, b.groupOriginXIn) &&
    objEq(a.groupOriginYIn, b.groupOriginYIn) &&
    objEq(a.groupAngleDeg, b.groupAngleDeg) &&
    objEq(a.groupSepPct, b.groupSepPct) &&
    objEq(a.spacingIn, b.spacingIn) &&
    nz(a.label) === nz(b.label) &&
    nz(a.note) === nz(b.note) &&
    nz(a.plantedOn) === nz(b.plantedOn) &&
    nz(a.removedOn) === nz(b.removedOn) &&
    a.deletedAt === b.deletedAt
  );
}

export function copies(rows: BedPlacement[] | null | undefined): BedPlacement[] {
  return (rows ?? []).filter(Boolean).map(copyPlacement);
}

export function findPlacement(rows: BedPlacement[] | null | undefined, id: string | null | undefined): BedPlacement | null {
  if (!rows || !id) return null;
  return rows.find((row) => row.id === id) ?? null;
}

function byId(rows: BedPlacement[] | null | undefined): Map<string, BedPlacement> {
  const map = new Map<string, BedPlacement>();
  for (const row of rows ?? []) if (row?.id) map.set(row.id, row);
  return map;
}

function eq(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-6;
}

function objEq(a: unknown, b: unknown): boolean {
  return a == null ? b == null : a === b;
}
