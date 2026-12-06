import { copyPlacement, STATUS_PLAN, STATUS_REMOVED, type BedPlacement } from "./bed-placement";
import { isGrouped } from "./bed-groups";

export function seasonYears(currentYear: number, have: Iterable<number> | null | undefined): number[] {
  const out = new Set<number>([currentYear, currentYear + 1]);
  if (have) for (const y of have) out.add(y);
  return [...out].sort((a, b) => a - b);
}

export function previousYear(selected: number, have: Iterable<number> | null | undefined): number {
  let best = Number.NEGATIVE_INFINITY;
  if (have) {
    for (const y of have) {
      if (y < selected && y > best) best = y;
    }
  }
  return best === Number.NEGATIVE_INFINITY ? selected - 1 : best;
}

export function copyAsPlan(source: BedPlacement[], toYear: number, ids: () => string): BedPlacement[] {
  const groups = new Map<string, string>();
  const out: BedPlacement[] = [];
  for (const row of source) {
    if (!row || row.deletedAt || row.status === STATUS_REMOVED) continue;
    const copy = copyPlacement(row);
    copy.id = ids();
    copy.seasonYear = toYear;
    copy.layoutId = "";
    copy.plantingId = "";
    copy.status = STATUS_PLAN;
    copy.plantedOn = "";
    copy.removedOn = "";
    copy.deletedAt = "";
    if (isGrouped(row)) {
      const gid = groups.get(row.groupId) ?? ids();
      groups.set(row.groupId, gid);
      copy.groupId = gid;
    }
    out.push(copy);
  }
  return out;
}
