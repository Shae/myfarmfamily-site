import { DAY_MS, dayStart } from "./breeding-dates";

export const CARD_ROWS = 5;
export const SEARCH_MIN = 30;
export const BY_STATUS = 0;
export const BY_AREA = 1;
export const BY_KIND = 2;
export const BY_NONE = 3;
export const BY_TIME = 4;

export const STATUS_OVERDUE = 0;
export const STATUS_NOW = 1;
export const STATUS_LATER = 2;
export const STATUS_UNDATED = 3;
export const STATUS_DONE = 4;

export type ListEntry = {
  id: string;
  title: string;
  sub?: string;
  dueMillis?: number;
  done?: boolean;
  overdue?: boolean;
  kind?: string;
  area?: string;
  pet?: string;
  onOpen?: () => void;
};

export type ListLabels = {
  overdue: string;
  now: string;
  later: string;
  undated: string;
  done: string;
  noArea: string;
  noKind: string;
  noTime: string;
};

export const DEFAULT_LABELS: ListLabels = {
  overdue: "Overdue",
  now: "Due now",
  later: "Later",
  undated: "Other",
  done: "Done",
  noArea: "No area",
  noKind: "Other",
  noTime: "No time",
};

export type GroupRow =
  | { type: "header"; key: string; label: string; count: number; foldable: boolean; folded: boolean }
  | { type: "entry"; entry: ListEntry; group: string };

export function searchable(count: number): boolean {
  return count > SEARCH_MIN;
}

export function filterEntries(all: ListEntry[], query: string | null | undefined): ListEntry[] {
  const q = (query ?? "").trim().toLowerCase();
  if (!q) return [...all];
  return all.filter((entry) => {
    const hay = `${entry.title}\n${entry.sub ?? ""}\n${entry.area ?? ""}\n${entry.pet ?? ""}\n${entry.kind ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
}

export function entryStatus(entry: ListEntry, now: number): number {
  if (entry.done) return STATUS_DONE;
  if (entry.overdue) return STATUS_OVERDUE;
  const due = entry.dueMillis ?? 0;
  if (due <= 0) return STATUS_UNDATED;
  return due < dayStart(now) + DAY_MS ? STATUS_NOW : STATUS_LATER;
}

export function urgency(a: ListEntry, b: ListEntry, now: number): number {
  const sa = entryStatus(a, now);
  const sb = entryStatus(b, now);
  if (sa !== sb) return sa - sb;
  if (sa === STATUS_DONE) return (b.dueMillis ?? 0) - (a.dueMillis ?? 0);
  if (sa === STATUS_UNDATED) return 0;
  return (a.dueMillis ?? 0) - (b.dueMillis ?? 0);
}

export function topEntries(all: ListEntry[], cap: number, now: number): ListEntry[] {
  const sorted = [...all].sort((a, b) => urgency(a, b, now));
  return sorted.length > cap ? sorted.slice(0, cap) : sorted;
}

export function seeAllCount(count: number): string {
  return `See all (${count})`;
}

function fieldOf(entry: ListEntry, by: number, labels: ListLabels, now: number): string {
  if (by === BY_AREA) return (entry.area ?? "").trim() || labels.noArea;
  if (by === BY_KIND) return (entry.kind ?? "").trim() || labels.noKind;
  if (by === BY_TIME) return timeLabel(entry.dueMillis ?? 0, now, labels);
  return statusLabel(entryStatus(entry, now), labels);
}

export function offers(all: ListEntry[], by: number): boolean {
  if (by === BY_STATUS || by === BY_NONE) return true;
  let first: string | null = null;
  for (const entry of all) {
    const v = by === BY_AREA ? entry.area ?? "" : by === BY_TIME ? timeKey(entry.dueMillis ?? 0) : entry.kind ?? "";
    if (first == null) first = v;
    else if (first !== v) return true;
  }
  return false;
}

export function groupModeLabel(by: number): string {
  if (by === BY_STATUS) return "Status";
  if (by === BY_TIME) return "Time";
  if (by === BY_AREA) return "Area";
  if (by === BY_KIND) return "Kind";
  return "No grouping";
}

/** Modes the See all Group-by field offers. Empty when the host uses BY_NONE (no Group by). */
export function availableGroupModes(entries: ListEntry[], groupChips: boolean): number[] {
  if (!groupChips) return [];
  const modes = [BY_NONE, BY_STATUS, BY_TIME];
  for (const extra of [BY_AREA, BY_KIND]) {
    if (offers(entries, extra)) modes.push(extra);
  }
  return modes;
}

export function groupRows(
  all: ListEntry[],
  by: number,
  query: string,
  doneOpen: boolean,
  labels: ListLabels,
  now: number,
): GroupRow[] {
  const shown = filterEntries(all, query).sort((a, b) => urgency(a, b, now));
  if (by === BY_NONE) return shown.map((entry) => ({ type: "entry" as const, entry, group: "" }));
  const groups = new Map<string, ListEntry[]>();
  const order = new Map<string, number>();
  let anyOpen = false;
  for (const entry of shown) {
    const status = entryStatus(entry, now);
    if (status !== STATUS_DONE) anyOpen = true;
    const key = fieldOf(entry, by, labels, now);
    if (by === BY_TIME) order.set(key, timeOrder(entry.dueMillis ?? 0));
    else if (by === BY_STATUS) order.set(key, status);
    const list = groups.get(key) ?? [];
    list.push(entry);
    groups.set(key, list);
  }
  const keys = [...groups.keys()];
  if (by === BY_STATUS || by === BY_TIME) {
    keys.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  } else {
    const none = by === BY_AREA ? labels.noArea : labels.noKind;
    keys.sort((a, b) => {
      if (a === none && b !== none) return 1;
      if (b === none && a !== none) return -1;
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
  }
  const headers = keys.length > 1;
  const out: GroupRow[] = [];
  for (const key of keys) {
    const list = groups.get(key) ?? [];
    const foldable = by === BY_STATUS && order.get(key) === STATUS_DONE && anyOpen;
    const folded = foldable && !doneOpen;
    if (headers || foldable) {
      out.push({ type: "header", key, label: key, count: list.length, foldable, folded });
    }
    if (folded) continue;
    for (const entry of list) out.push({ type: "entry", entry, group: headers ? key : "" });
  }
  return out;
}

export function statusLabel(status: number, labels: ListLabels): string {
  if (status === STATUS_OVERDUE) return labels.overdue;
  if (status === STATUS_NOW) return labels.now;
  if (status === STATUS_LATER) return labels.later;
  if (status === STATUS_DONE) return labels.done;
  return labels.undated;
}

export function timeLabel(dueMillis: number, now: number, labels: ListLabels): string {
  if (dueMillis <= 0) return labels.noTime;
  const clock = new Date(dueMillis).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (dayStart(dueMillis) === dayStart(now)) return clock;
  const day = new Date(dueMillis);
  return `${day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} ${clock}`;
}

function timeOrder(dueMillis: number): number {
  if (dueMillis <= 0) return Number.MAX_SAFE_INTEGER;
  const d = new Date(dueMillis);
  return d.getFullYear() * 400000 + dayIndex(d) * 2000 + d.getHours() * 60 + d.getMinutes();
}

function timeKey(dueMillis: number): string {
  if (dueMillis <= 0) return "";
  const d = new Date(dueMillis);
  return `${d.getFullYear()}-${dayIndex(d)}-${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function dayIndex(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.floor((dayStart(d.getTime()) - start.getTime()) / DAY_MS) + 1;
}

export function readGroupPref(listKey: string, fallback: number): number {
  if (!listKey || typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`mff.see_all.group_${listKey}`);
    if (raw == null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

export function writeGroupPref(listKey: string, by: number): void {
  if (!listKey || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`mff.see_all.group_${listKey}`, String(by));
  } catch {
    /* ignore */
  }
}
