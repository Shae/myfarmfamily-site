import { copyPlacement, emptyPlacement, nz, STATUS_PLAN, type BedPlacement } from "./bed-placement";
import { DEFAULT_SPACING_R_IN } from "./bed-rules";

/** Rows×cols group layout. Port of BedGroups.java. */

export const SEP_MIN = -50;
export const SEP_MAX = 100;
export const MAX_SIDE = 30;
export const MAX_PLANTS = 300;
export const TIGHT_IN_ROW_IN = 6;
export const DEFAULT_IN_ROW_IN = DEFAULT_SPACING_R_IN * 2;

export function clampSep(sepPct: number): number {
  return Math.max(SEP_MIN, Math.min(SEP_MAX, sepPct));
}

export function clampSide(n: number): number {
  return Math.max(1, Math.min(MAX_SIDE, n));
}

export function defaultGrid(inRowIn: number | null): [number, number] {
  if (inRowIn != null && inRowIn > 0 && inRowIn < TIGHT_IN_ROW_IN) return [1, 10];
  return [2, 3];
}

export function inRowPitch(inRowIn: number | null, spreadMaxIn: number | null): number {
  if (inRowIn != null && inRowIn > 0) return inRowIn;
  const r = inRowIn != null && inRowIn > 0 ? inRowIn / 2 : spreadMaxIn != null && spreadMaxIn > 0 ? spreadMaxIn / 2 : DEFAULT_SPACING_R_IN;
  return r * 2;
}

export function rowPitch(spacingRowsIn: number | null, inRow: number): number {
  if (spacingRowsIn != null && spacingRowsIn > 0) return spacingRowsIn;
  return inRow;
}

export function applySep(pitch: number, sepPct: number): number {
  return pitch * (1 + clampSep(sepPct) / 100);
}

export function cellX(originX: number, originY: number, angleDeg: number, row: number, col: number, pitchCol: number, pitchRow: number): number {
  const a = (angleDeg * Math.PI) / 180;
  return originX + col * pitchCol * Math.cos(a) - row * pitchRow * Math.sin(a);
}

export function cellY(originX: number, originY: number, angleDeg: number, row: number, col: number, pitchCol: number, pitchRow: number): number {
  const a = (angleDeg * Math.PI) / 180;
  return originY + col * pitchCol * Math.sin(a) + row * pitchRow * Math.cos(a);
}

export function originX(centerX: number, cols: number, pitchCol: number): number {
  const c = Math.max(1, cols);
  return centerX - ((c - 1) * pitchCol) / 2;
}

export function originY(centerY: number, rows: number, pitchRow: number): number {
  const r = Math.max(1, rows);
  return centerY - ((r - 1) * pitchRow) / 2;
}

export function isGrouped(row: BedPlacement): boolean {
  return Boolean(row.groupId);
}

export function stamp(
  row: BedPlacement,
  groupId: string,
  groupRow: number,
  groupCol: number,
  groupRows: number,
  groupCols: number,
  ox: number,
  oy: number,
  angleDeg: number,
  sepPct: number,
): void {
  row.groupId = groupId;
  row.groupRow = groupRow;
  row.groupCol = groupCol;
  row.groupRows = groupRows;
  row.groupCols = groupCols;
  row.groupOriginXIn = ox;
  row.groupOriginYIn = oy;
  row.groupAngleDeg = angleDeg;
  row.groupSepPct = clampSep(sepPct);
}

export function clearGroup(row: BedPlacement): void {
  row.groupId = "";
  row.groupRow = null;
  row.groupCol = null;
  row.groupRows = null;
  row.groupCols = null;
  row.groupOriginXIn = null;
  row.groupOriginYIn = null;
  row.groupAngleDeg = null;
  row.groupSepPct = null;
}

export function applyCell(row: BedPlacement, pitchCol: number, pitchRow: number): void {
  if (!isGrouped(row) || row.groupRow == null || row.groupCol == null) return;
  const ox = row.groupOriginXIn ?? row.xIn;
  const oy = row.groupOriginYIn ?? row.yIn;
  const ang = row.groupAngleDeg ?? 0;
  row.xIn = cellX(ox, oy, ang, row.groupRow, row.groupCol, pitchCol, pitchRow);
  row.yIn = cellY(ox, oy, ang, row.groupRow, row.groupCol, pitchCol, pitchRow);
}

export function membersOf(rows: BedPlacement[], groupId: string): BedPlacement[] {
  if (!groupId) return [];
  return rows.filter((row) => row.groupId === groupId);
}

export function shiftGroup(members: BedPlacement[], dx: number, dy: number): void {
  for (const row of members) {
    row.xIn += dx;
    row.yIn += dy;
    if (row.groupOriginXIn != null) row.groupOriginXIn += dx;
    if (row.groupOriginYIn != null) row.groupOriginYIn += dy;
  }
}

export function unifyOrigin(members: BedPlacement[]): void {
  const counts = new Map<string, { n: number; row: BedPlacement }>();
  let best: BedPlacement | null = null;
  let bestN = 0;
  for (const row of members) {
    if (row.groupOriginXIn == null || row.groupOriginYIn == null) continue;
    const key = `${Math.round(row.groupOriginXIn * 100)}:${Math.round(row.groupOriginYIn * 100)}`;
    const cur = (counts.get(key)?.n ?? 0) + 1;
    counts.set(key, { n: cur, row });
    if (cur > bestN) {
      bestN = cur;
      best = row;
    }
  }
  if (!best) return;
  for (const row of members) {
    row.groupOriginXIn = best.groupOriginXIn;
    row.groupOriginYIn = best.groupOriginYIn;
  }
}

export function reform(members: BedPlacement[], pitchCol: number, pitchRow: number): void {
  unifyOrigin(members);
  for (const row of members) applyCell(row, pitchCol, pitchRow);
}

export function setSep(members: BedPlacement[], sepPct: number, baseCol: number, baseRow: number): void {
  const sep = clampSep(sepPct);
  const pitchCol = applySep(baseCol, sep);
  const pitchRow = applySep(baseRow, sep);
  unifyOrigin(members);
  for (const row of members) {
    row.groupSepPct = sep;
    applyCell(row, pitchCol, pitchRow);
  }
}

export function product(rows: number, cols: number): number {
  return clampSide(rows) * clampSide(cols);
}

export function makeGroup(
  sample: BedPlacement,
  rows: number,
  cols: number,
  originXIn: number,
  originYIn: number,
  pitchCol: number,
  pitchRow: number,
  ids: () => string,
): BedPlacement[] {
  const gr = clampSide(rows);
  const gc = clampSide(cols);
  const gid = ids();
  const out: BedPlacement[] = [];
  for (let r = 0; r < gr; r += 1) {
    for (let c = 0; c < gc; c += 1) {
      const row = copyPlacement(sample);
      row.id = ids();
      row.status = STATUS_PLAN;
      row.plantingId = "";
      row.plantedOn = "";
      row.removedOn = "";
      stamp(row, gid, r, c, gr, gc, originXIn, originYIn, 0, 0);
      applyCell(row, pitchCol, pitchRow);
      out.push(row);
    }
  }
  return out;
}

export function blankFrom(sample: BedPlacement): BedPlacement {
  const row = emptyPlacement();
  row.userId = sample.userId;
  row.areaId = sample.areaId;
  row.seasonYear = sample.seasonYear;
  row.layoutId = nz(sample.layoutId);
  row.plantTypeId = sample.plantTypeId;
  row.status = STATUS_PLAN;
  row.spacingIn = sample.spacingIn;
  return row;
}
