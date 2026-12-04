import type { CareCheckRow } from "./dashboard";

/** Pending rows, overdue first, then due time. Completed rows stay out of the Care sheet. */
export function sheetOrder(rows: CareCheckRow[], now: Date, hideDone: boolean): CareCheckRow[] {
  const pending = hideDone ? rows.filter((row) => row.doneIds.length < row.slots) : rows;
  return [...pending].sort((a, b) => {
    const late = Number(isOverdue(b, now)) - Number(isOverdue(a, now));
    if (late !== 0) return late;
    return a.dueAt.localeCompare(b.dueAt) || a.title.localeCompare(b.title);
  });
}

export function isOverdue(row: CareCheckRow, now: Date): boolean {
  return row.doneIds.length < row.slots && new Date(row.dueAt).getTime() < now.getTime();
}

/** Same title and kind across pets becomes one roll-up. */
export function rollUps(rows: CareCheckRow[]): Array<{ key: string; title: string; rows: CareCheckRow[] }> {
  const groups = new Map<string, CareCheckRow[]>();
  for (const row of rows) {
    const key = `${row.kind}::${row.title}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return [...groups.values()].map((group) => ({
    key: `${group[0]?.kind ?? ""}::${group[0]?.title ?? ""}`,
    title: group.length > 1 ? `${group[0]?.title ?? "Care"} · ${group.length}` : group[0]?.title ?? "Care",
    rows: group,
  }));
}
