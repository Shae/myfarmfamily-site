import { placementLive, placementPlanted, type BedPlacement } from "./bed-placement";
import { sameLayout } from "./bed-layouts";

export type UnplacedPlanting = {
  id: string;
  areaId: string;
  plantTypeId: string;
  label: string;
  status: string;
  method: string;
  stage: string;
  countNow: number;
  countStart: number;
  startedOn: string;
  archivedAt?: string | null;
  removedAt?: string | null;
};

export type UnplacedRow = {
  plantingId: string;
  plantTypeId: string;
  name: string;
  variety: string;
  remaining: number;
  expected: number;
  placed: number;
  date: string;
};

export function plantingHidden(row: UnplacedPlanting | null): boolean {
  if (!row) return true;
  if (row.archivedAt || row.removedAt) return true;
  const stage = row.stage;
  const status = row.status;
  return stage === "Done" || stage === "Failed" || status === "done" || status === "failed";
}

export function expectedCount(planting: UnplacedPlanting | null): number {
  if (!planting || plantingHidden(planting)) return 0;
  if ((planting.status || "active") !== "active") return 0;
  let now = Math.round(planting.countNow);
  if (now <= 0) now = Math.round(planting.countStart);
  if (now > 0) return now;
  if (planting.method === "existing" || planting.stage === "Established" || planting.stage === "Planned") return 1;
  return 0;
}

export function placedCount(plantingId: string | null, areaId: string | null, layoutId: string | null, placements: BedPlacement[] | null): number {
  const id = (plantingId ?? "").trim();
  if (!id || !placements) return 0;
  const area = (areaId ?? "").trim();
  let n = 0;
  for (const row of placements) {
    if (!placementLive(row) || !placementPlanted(row)) continue;
    if (row.plantingId !== id) continue;
    if (area && row.areaId !== area) continue;
    if (!sameLayout(row, layoutId)) continue;
    n += 1;
  }
  return n;
}

export function remaining(planting: UnplacedPlanting | null, layoutId: string | null, placements: BedPlacement[] | null): number {
  const want = expectedCount(planting);
  if (want <= 0 || !planting) return 0;
  return Math.max(0, want - placedCount(planting.id, planting.areaId, layoutId, placements));
}

export function unplacedList(
  areaId: string,
  layoutId: string | null,
  plantings: UnplacedPlanting[],
  placements: BedPlacement[],
  typeNames: Map<string, string>,
): UnplacedRow[] {
  const rows: UnplacedRow[] = [];
  for (const planting of plantings) {
    if (planting.areaId !== areaId) continue;
    const rem = remaining(planting, layoutId, placements);
    if (rem <= 0) continue;
    let name = typeNames.get(planting.plantTypeId) ?? "";
    let variety = "";
    if (!name) {
      const label = planting.label;
      name = label.includes(" · ") ? label.split(" · ")[0] : label;
    } else if (planting.label && planting.label.toLowerCase() !== name.toLowerCase() && !planting.label.includes(" · ")) {
      variety = planting.label;
    }
    rows.push({
      plantingId: planting.id,
      plantTypeId: planting.plantTypeId,
      name: name || planting.id,
      variety,
      remaining: rem,
      expected: expectedCount(planting),
      placed: placedCount(planting.id, planting.areaId, layoutId, placements),
      date: planting.startedOn,
    });
  }
  return groupUnplaced(rows);
}

export function groupUnplaced(rows: UnplacedRow[]): UnplacedRow[] {
  const map = new Map<string, UnplacedRow>();
  for (const row of rows) {
    const key = `${row.plantTypeId}|${row.name}|${row.variety}|${row.date}`;
    const cur = map.get(key);
    if (!cur) {
      map.set(key, { ...row });
    } else {
      cur.remaining += row.remaining;
      cur.expected += row.expected;
      cur.placed += row.placed;
    }
  }
  return [...map.values()];
}

export function cardTitle(name: string, variety: string): string {
  if (!name) return variety;
  if (!variety || variety.toLowerCase() === name.toLowerCase() || variety.includes(" · ")) return name;
  return `${name} · ${variety}`;
}
