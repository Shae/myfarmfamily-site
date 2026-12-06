import { nzDate } from "./breeding-dates";
import { nz, type BreedingLike } from "./stork-watch";

export type GroupCounts = {
  waiting: number;
  pregnant: number;
  open: number;
  delivered: number;
};

export function isGroup(row: BreedingLike | null | undefined): boolean {
  return Boolean(row && nz(row.batch_id));
}

/** Group size saved with the row; 0 when not a group or not known. */
export function groupSize(row: BreedingLike | null | undefined): number {
  if (!row || !isGroup(row)) return 0;
  const n = Number.parseInt(nz(row.batch_label), 10);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function deleted(row: BreedingLike): boolean {
  return Boolean(row.deleted_at);
}

function key(name: string | null | undefined): string {
  return nz(name).toLowerCase();
}

function idOf(row: BreedingLike): string {
  return nz(row.id);
}

/** Rows of this batch (not deleted), sorted by female name then row id. */
export function members(
  rows: BreedingLike[],
  batchId: string | null | undefined,
  nameOf: (row: BreedingLike) => string,
): BreedingLike[] {
  const batch = nz(batchId);
  if (!batch) return [];
  const out = rows.filter((row) => row && !deleted(row) && nz(row.batch_id) === batch);
  out.sort((a, b) => {
    const byName = key(nameOf(a)).localeCompare(key(nameOf(b)));
    return byName !== 0 ? byName : idOf(a).localeCompare(idOf(b));
  });
  return out;
}

export function countMembers(list: BreedingLike[]): GroupCounts {
  const c: GroupCounts = { waiting: 0, pregnant: 0, open: 0, delivered: 0 };
  for (const row of list) {
    const status = nz(row.status).toLowerCase();
    if (status === "confirmed") c.pregnant += 1;
    else if (status === "lost") c.open += 1;
    else if (status === "delivered") c.delivered += 1;
    else c.waiting += 1;
  }
  return c;
}

export function indexOf(list: BreedingLike[], breedingId: string | null | undefined): number {
  const id = nz(breedingId);
  return list.findIndex((row) => idOf(row) === id);
}

/** The row {@code delta} steps from {@code breedingId} (no wrap), or null at either end. */
export function step(
  list: BreedingLike[],
  breedingId: string | null | undefined,
  delta: number,
): BreedingLike | null {
  const at = indexOf(list, breedingId);
  if (at < 0) return null;
  const next = at + delta;
  return next < 0 || next >= list.length ? null : list[next];
}

/** The male's display name from the first row that has one. */
export function sire(list: BreedingLike[]): string {
  for (const row of list) {
    const name = displaySire(row);
    if (name) return name;
  }
  return "";
}

export function displaySire(row: BreedingLike | null | undefined): string {
  if (!row) return "";
  const name = nz(row.sire_name);
  if (name) return name;
  return nz(row.method).toLowerCase() === "ai" ? "AI" : "";
}

function earlier(a: string, b: string): string {
  if (!a) return b;
  return !b || a <= b ? a : b;
}

function later(a: string, b: string): string {
  if (!a) return b;
  return !b || a >= b ? a : b;
}

export function exposureStart(list: BreedingLike[]): string {
  let best = "";
  for (const row of list) best = earlier(best, nzDate(row.bred_start));
  return best;
}

/** Latest date out, or "" while any row is still open (no date out). */
export function exposureEnd(list: BreedingLike[]): string {
  let best = "";
  for (const row of list) {
    const end = nzDate(row.bred_end);
    if (!end) return "";
    best = later(best, end);
  }
  return best;
}

export function dueStart(list: BreedingLike[]): string {
  let best = "";
  for (const row of list) best = earlier(best, nzDate(row.due_start));
  return best;
}

export function dueEnd(list: BreedingLike[]): string {
  let best = "";
  for (const row of list) {
    const end = nzDate(row.due_end);
    best = later(best, end || nzDate(row.due_start));
  }
  return best;
}

export function groupLine(list: BreedingLike[], row: BreedingLike): string {
  const name = sire(list);
  const size = Math.max(list.length, groupSize(row));
  return name ? `Part of group with ${name} (${size})` : `Part of a group of ${size}`;
}

export const CARD_ROWS = 5;
export const BY_NONE = 3;
export const BY_KIND = 2;
export const BY_STATUS = 0;

export type ListEntry = {
  id: string;
  title: string;
  sub?: string;
  dueMillis?: number;
  done?: boolean;
  overdue?: boolean;
  onOpen?: () => void;
};

function statusOf(entry: ListEntry, now: number): number {
  if (entry.done) return 4;
  if (entry.overdue) return 0;
  const due = entry.dueMillis ?? 0;
  if (due <= 0) return 3;
  const tomorrow = now - (now % 86_400_000) + 86_400_000;
  return due < tomorrow ? 1 : 2;
}

/** Most urgent first: overdue, due now/later, undated, done (newest first). */
export function topEntries(all: ListEntry[], cap: number, now: number): ListEntry[] {
  const sorted = [...all].sort((a, b) => {
    const sa = statusOf(a, now);
    const sb = statusOf(b, now);
    if (sa !== sb) return sa - sb;
    if (sa === 4) return (b.dueMillis ?? 0) - (a.dueMillis ?? 0);
    if (sa === 3) return 0;
    return (a.dueMillis ?? 0) - (b.dueMillis ?? 0);
  });
  return sorted.length > cap ? sorted.slice(0, cap) : sorted;
}

export function seeAllCount(count: number): string {
  return `See all (${count})`;
}
