/** Harvest home from HarvestFragment: one cell per item with its total, then recent rows. */

export type HarvestEntry = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string;
  source: string;
  at: string;
};

export type HarvestCell = { name: string; total: string; unit: string };
export type HarvestRecent = { id: string; name: string; qty: string; source: string; at: string };

export function harvestBoard(rows: HarvestEntry[]): { cells: HarvestCell[]; recent: HarvestRecent[] } {
  const totals = new Map<string, { total: number; unit: string; any: boolean }>();
  for (const row of rows) {
    const name = row.name.trim() || "Harvest";
    const bucket = totals.get(name) ?? { total: 0, unit: row.unit, any: false };
    if (row.quantity != null && Number.isFinite(row.quantity)) {
      bucket.total += row.quantity;
      bucket.any = true;
    }
    if (!bucket.unit && row.unit) bucket.unit = row.unit;
    totals.set(name, bucket);
  }
  const cells = [...totals.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { sensitivity: "base" }))
    .map(([name, bucket]) => ({
      name,
      total: bucket.any ? formatQty(bucket.total) : "",
      unit: bucket.unit,
    }));
  const recent = rows.map((row) => ({
    id: row.id,
    name: row.name.trim() || "Harvest",
    qty: row.quantity == null ? "" : `${formatQty(row.quantity)} ${row.unit}`.trim(),
    source: row.source,
    at: row.at,
  }));
  return { cells, recent };
}

/** Sunday-start week that contains `now`, ending at the next Sunday. */
export function harvestWeekWindow(now: Date): { start: Date; end: Date } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

/** One total per item for rows whose time falls in this week. */
export function harvestThisWeek(rows: HarvestEntry[], now: Date): HarvestCell[] {
  const { start, end } = harvestWeekWindow(now);
  const week = rows.filter((row) => {
    const at = new Date(row.at);
    return !Number.isNaN(at.getTime()) && at >= start && at < end;
  });
  return harvestBoard(week).cells.filter((cell) => cell.total !== "");
}

function formatQty(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}
