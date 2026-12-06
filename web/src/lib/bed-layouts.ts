import { copyPlacement, nz, STATUS_PLAN, STATUS_REMOVED, type BedPlacement } from "./bed-placement";
import { isGrouped } from "./bed-groups";

export const LAYOUT_NAME_MAX = 80;
export const LAYOUT_NOTE_MAX = 2000;

export type BedLayoutRow = {
  id: string;
  userId: string;
  areaId: string;
  seasonYear: number;
  name: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string;
};

export function clipLayoutName(raw: string | null | undefined): string {
  return nz(raw).trim().slice(0, LAYOUT_NAME_MAX);
}

export function clipLayoutNote(raw: string | null | undefined): string {
  return nz(raw).trim().slice(0, LAYOUT_NOTE_MAX);
}

export function sameLayout(row: BedPlacement | null, layoutId: string | null | undefined): boolean {
  return Boolean(row && nz(row.layoutId) === nz(layoutId));
}

export function isActiveLayout(row: BedPlacement): boolean {
  return !nz(row.layoutId);
}

export function parseLayout(row: Record<string, unknown>): BedLayoutRow | null {
  const id = typeof row.id === "string" ? row.id : "";
  if (!id) return null;
  return {
    id,
    userId: text(row.user_id),
    areaId: text(row.area_id),
    seasonYear: Number(row.season_year) || 0,
    name: clipLayoutName(text(row.name)),
    note: clipLayoutNote(text(row.note)),
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
    deletedAt: text(row.deleted_at),
  };
}

export function draftCopies(source: BedPlacement[], layoutId: string, copyPlan: boolean, ids: () => string): BedPlacement[] {
  const groups = new Map<string, string>();
  const out: BedPlacement[] = [];
  for (const row of source) {
    if (!row || row.deletedAt || row.status === STATUS_REMOVED) continue;
    if (row.status === STATUS_PLAN && !copyPlan) continue;
    const copy = copyPlacement(row);
    copy.id = ids();
    copy.layoutId = layoutId;
    if (isGrouped(row)) {
      const gid = groups.get(row.groupId) ?? ids();
      groups.set(row.groupId, gid);
      copy.groupId = gid;
    }
    out.push(copy);
  }
  return out;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}
