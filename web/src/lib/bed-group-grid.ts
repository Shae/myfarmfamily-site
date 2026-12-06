import { copyPlacement, emptyPlacement, STATUS_PLAN, type BedPlacement } from "./bed-placement";
import { applyCell, clearGroup, stamp, unifyOrigin } from "./bed-groups";
import { visibleOnCanvas } from "./bed-planting";
import { containsPt, shapeHeight, shapeWidth, type BedShape } from "./bed-shape";

/** Re-flow a group grid. Port of BedGroupGrid.java. */

export const GRID_MAX_SIDE = 20;

export function clampGridSide(n: number): number {
  return Math.max(1, Math.min(GRID_MAX_SIDE, n));
}

export type Reflow = { keep: BedPlacement[]; add: BedPlacement[]; drop: BedPlacement[] };

export function reflow(
  members: BedPlacement[],
  rows: number,
  cols: number,
  pitchCol: number,
  pitchRow: number,
  newIdPrefix: string | null,
): Reflow {
  const gr = clampGridSide(rows);
  const gc = clampGridSide(cols);
  const out: Reflow = { keep: [], add: [], drop: [] };
  if (!members.length) return out;
  unifyOrigin(members);
  const sample = members[0];
  const gid = sample.groupId;
  const ox = sample.groupOriginXIn ?? sample.xIn;
  const oy = sample.groupOriginYIn ?? sample.yIn;
  const ang = sample.groupAngleDeg ?? 0;
  const sep = sample.groupSepPct ?? 0;
  const filled = Array.from({ length: gr }, () => Array(gc).fill(false));
  for (const row of members) {
    const r = row.groupRow ?? 0;
    const c = row.groupCol ?? 0;
    const inn = r >= 0 && c >= 0 && r < gr && c < gc;
    if (row.status === "planted") {
      if (inn) {
        stamp(row, gid, r, c, gr, gc, ox, oy, ang, sep);
        filled[r][c] = true;
        out.keep.push(row);
      } else {
        clearGroup(row);
        out.keep.push(row);
      }
      continue;
    }
    if (row.status !== STATUS_PLAN) {
      out.keep.push(row);
      continue;
    }
    if (inn) {
      stamp(row, gid, r, c, gr, gc, ox, oy, ang, sep);
      applyCell(row, pitchCol, pitchRow);
      filled[r][c] = true;
      out.keep.push(row);
    } else {
      out.drop.push(row);
    }
  }
  let n = 0;
  for (let r = 0; r < gr; r += 1) {
    for (let c = 0; c < gc; c += 1) {
      if (filled[r][c]) continue;
      const neu = emptyPlacement();
      neu.id = nextId(newIdPrefix, n);
      n += 1;
      neu.userId = sample.userId;
      neu.areaId = sample.areaId;
      neu.seasonYear = sample.seasonYear;
      neu.layoutId = sample.layoutId;
      neu.plantTypeId = sample.plantTypeId;
      neu.status = STATUS_PLAN;
      neu.spacingIn = sample.spacingIn;
      stamp(neu, gid, r, c, gr, gc, ox, oy, ang, sep);
      applyCell(neu, pitchCol, pitchRow);
      out.add.push(neu);
    }
  }
  return out;
}

export function rotateTo(members: BedPlacement[], angleDeg: number, pitchCol: number, pitchRow: number): void {
  unifyOrigin(members);
  for (const row of members) {
    row.groupAngleDeg = angleDeg;
    if (row.status === STATUS_PLAN) applyCell(row, pitchCol, pitchRow);
  }
}

export function rotateBy(members: BedPlacement[], deltaDeg: number, pitchCol: number, pitchRow: number): void {
  let now = 0;
  for (const row of members) {
    if (row.groupAngleDeg != null) {
      now = row.groupAngleDeg;
      break;
    }
  }
  rotateTo(members, now + deltaDeg, pitchCol, pitchRow);
}

export function dropSpot(shape: BedShape | null, occupied: BedPlacement[] | null): [number, number] {
  if (!shape) return [6, 6];
  const cx = shapeWidth(shape) / 2;
  const cy = shapeHeight(shape) / 2;
  if (containsPt(shape, cx, cy) && free(cx, cy, occupied)) return [cx, cy];
  const w = Math.max(6, shapeWidth(shape));
  const h = Math.max(6, shapeHeight(shape));
  for (let y = 6; y <= h; y += 6) {
    for (let x = 6; x <= w; x += 6) {
      if (containsPt(shape, x, y) && free(x, y, occupied)) return [x, y];
    }
  }
  if (containsPt(shape, 6, 6)) return [6, 6];
  return [cx, cy];
}

function free(x: number, y: number, occupied: BedPlacement[] | null): boolean {
  if (!occupied) return true;
  for (const row of occupied) {
    if (!visibleOnCanvas(row)) continue;
    if (Math.hypot(row.xIn - x, row.yIn - y) < 3) return false;
  }
  return true;
}

function nextId(prefix: string | null, n: number): string {
  if (!prefix) return crypto.randomUUID();
  return `${prefix}${n}`;
}

export function copyForGrid(row: BedPlacement): BedPlacement {
  return copyPlacement(row);
}
