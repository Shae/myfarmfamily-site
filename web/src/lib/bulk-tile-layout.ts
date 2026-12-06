/** Order and hidden flags for Log for many action tiles. BulkTileLayout. Phone prefs, no new table. */

import { excluded, type BulkChoice } from "./bulk-log-kinds";

export const TILE = 0;
export const ADD = 1;
export const SHOW_HIDDEN = 2;

export type Snapshot = { order: string[]; hidden: string[] };

export type Row = { type: typeof TILE | typeof ADD | typeof SHOW_HIDDEN; choice: BulkChoice | null };

export function emptySnapshot(): Snapshot {
  return { order: [], hidden: [] };
}

export function key(kind: string | null | undefined): string {
  return (kind ?? "").trim().toLowerCase();
}

export function parse(orderCsv: string | null | undefined, hiddenCsv: string | null | undefined): Snapshot {
  return snapshotOf(split(orderCsv), split(hiddenCsv));
}

export function orderCsv(stored: Snapshot): string {
  return join(stored.order);
}

export function hiddenCsv(stored: Snapshot): string {
  return join(stored.hidden);
}

export function merge(stored: Snapshot, all: BulkChoice[] | null | undefined): Snapshot {
  const order: string[] = [];
  const seen = new Set<string>();
  const known = new Set<string>();
  if (all) {
    for (const choice of all) {
      const name = key(choice.kind);
      if (name) known.add(name);
    }
  }
  for (const name of stored.order) {
    if (known.has(name) && !seen.has(name)) {
      seen.add(name);
      order.push(name);
    }
  }
  for (const name of known) {
    if (!seen.has(name)) {
      seen.add(name);
      order.push(name);
    }
  }
  const hidden: string[] = [];
  const hiddenSeen = new Set<string>();
  for (const name of stored.hidden) {
    if (known.has(name) && !hiddenSeen.has(name)) {
      hiddenSeen.add(name);
      hidden.push(name);
    }
  }
  return { order, hidden };
}

export function ordered(all: BulkChoice[] | null | undefined, stored: Snapshot): BulkChoice[] {
  const merged = merge(stored, all);
  if (!all) return [];
  const out: BulkChoice[] = [];
  for (const name of merged.order) {
    const choice = find(all, name);
    if (choice) out.push(choice);
  }
  return out;
}

export function rows(all: BulkChoice[] | null | undefined, stored: Snapshot, editing: boolean): Row[] {
  const out: Row[] = [];
  let hiddenCount = 0;
  const hidden = new Set(stored.hidden);
  for (const choice of ordered(all, stored)) {
    const hide = hidden.has(key(choice.kind));
    if (hide) hiddenCount += 1;
    if (editing || !hide) out.push(tile(choice));
  }
  if (!editing && hiddenCount > 0) out.push(showHidden());
  out.push(add());
  return out;
}

export function hidden(stored: Snapshot, kind: string | null | undefined): boolean {
  return stored.hidden.includes(key(kind));
}

export function hide(stored: Snapshot, kind: string | null | undefined): Snapshot {
  const name = key(kind);
  if (!name) return stored;
  const order = stored.order.includes(name) ? stored.order.slice() : [...stored.order, name];
  const nextHidden = stored.hidden.includes(name) ? stored.hidden.slice() : [...stored.hidden, name];
  return { order, hidden: nextHidden };
}

export function show(stored: Snapshot, kind: string | null | undefined): Snapshot {
  const name = key(kind);
  return { order: stored.order.slice(), hidden: stored.hidden.filter((item) => item !== name) };
}

export function remove(stored: Snapshot, kind: string | null | undefined): Snapshot {
  const name = key(kind);
  return {
    order: stored.order.filter((item) => item !== name),
    hidden: stored.hidden.filter((item) => item !== name),
  };
}

export function moveRows(
  stored: Snapshot,
  all: BulkChoice[] | null | undefined,
  editing: boolean,
  from: number,
  to: number,
): Snapshot {
  const list = rows(all, stored, editing);
  if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return stored;
  const moving = list[from];
  const target = list[to];
  if (moving.type !== TILE || target.type !== TILE || !moving.choice) return stored;
  const order: string[] = [];
  for (const row of list) {
    if (row.type === TILE && row.choice) order.push(key(row.choice.kind));
  }
  const name = key(moving.choice.kind);
  const fromKey = order.indexOf(name);
  const toKey = target.choice ? order.indexOf(key(target.choice.kind)) : -1;
  if (fromKey < 0 || toKey < 0 || fromKey === toKey) return stored;
  order.splice(fromKey, 1);
  order.splice(toKey, 0, name);
  return merge({ order, hidden: stored.hidden.slice() }, all);
}

export function catalogChoices(builtins: readonly BulkChoice[], stored: Snapshot): BulkChoice[] {
  const out: BulkChoice[] = [];
  const seen = new Set<string>();
  for (const row of builtins) {
    const name = key(row.kind);
    if (!name || excluded(name) || seen.has(name)) continue;
    seen.add(name);
    out.push({ kind: row.kind, label: row.label });
  }
  for (const name of [...stored.order, ...stored.hidden]) {
    if (!name || excluded(name) || seen.has(name)) continue;
    seen.add(name);
    out.push({ kind: name, label: titleCase(name) });
  }
  return out;
}

function tile(choice: BulkChoice): Row {
  return { type: TILE, choice };
}

function add(): Row {
  return { type: ADD, choice: null };
}

function showHidden(): Row {
  return { type: SHOW_HIDDEN, choice: null };
}

function find(all: BulkChoice[], name: string): BulkChoice | null {
  return all.find((choice) => choice && key(choice.kind) === name) ?? null;
}

function split(csv: string | null | undefined): string[] {
  if (!csv || !csv.trim()) return [];
  const out: string[] = [];
  for (const part of csv.split(",")) {
    const name = key(part);
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

function join(keys: string[]): string {
  const out: string[] = [];
  for (const item of keys) {
    const name = key(item);
    if (name) out.push(name);
  }
  return out.join(",");
}

function snapshotOf(order: string[], hiddenKeys: string[]): Snapshot {
  const nextOrder: string[] = [];
  for (const item of order) {
    const name = key(item);
    if (name && !nextOrder.includes(name)) nextOrder.push(name);
  }
  const nextHidden: string[] = [];
  for (const item of hiddenKeys) {
    const name = key(item);
    if (name && !nextHidden.includes(name)) nextHidden.push(name);
  }
  return { order: nextOrder, hidden: nextHidden };
}

function titleCase(name: string): string {
  return name
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
