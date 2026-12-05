/** Today's Progress from public.dashboard_today. The website does not count slots itself. */

import { kindLabel } from "./action-icons";

export type DialKey = "care" | "meds" | "events" | "garden";

export type TodayTodo = {
  dialKey: DialKey;
  kind: string;
  name: string;
  petId: string | null;
  petName: string;
  plantingId: string | null;
  areaId: string | null;
  plantTypeId: string | null;
  areaPlantingIds: string[];
  planId: string | null;
  eventId: string | null;
  location: string;
  slotDueAt: string | null;
  status: string;
  done: boolean;
  counts: boolean;
  later: boolean;
  daysLeft: number | null;
  nextDueAt: string | null;
  lastDoneAt: string | null;
  logId: string | null;
  doneAt: string | null;
  openLogId: string | null;
  assigneeUserId: string | null;
  assigneeKidKeyId: string | null;
  canLog: boolean;
  reviewOnComplete: boolean;
  nav: string;
};

export type TodayDial = { key: DialKey; label: string; done: number; total: number };

export type TodayBoard = {
  dials: TodayDial[];
  activePlantings: number;
  todos: TodayTodo[];
};

const DIALS: DialKey[] = ["care", "meds", "events", "garden"];

export function parseToday(raw: unknown): TodayBoard | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as { dials?: unknown; garden?: { active_plantings?: unknown }; todos?: unknown };
  const dials = Array.isArray(body.dials) ? body.dials.map(parseDial).filter((row): row is TodayDial => row != null) : [];
  const todos = Array.isArray(body.todos) ? body.todos.map(parseTodo).filter((row): row is TodayTodo => row != null) : [];
  const active = Number(body.garden?.active_plantings);
  return { dials, todos, activePlantings: Number.isFinite(active) ? active : 0 };
}

export function gardenDialVisible(gardenUnlocked: boolean, activePlantings: number): boolean {
  return gardenUnlocked && activePlantings > 0;
}

/** The signed-in person, or the kid profile that is acting. Chores.Me. */
export type MineActor = { userId?: string | null; kidKeyId?: string | null };

/**
 * Chores.isMine at 415d6522. A kid profile matches assignee_kid_key_id only.
 * A person matches assignee_user_id. Unassigned is not mine. Events stay.
 */
export function todoIsMine(todo: TodayTodo, actor: string | MineActor | null | undefined): boolean {
  if (todo.dialKey === "events") return true;
  const me: MineActor = typeof actor === "string" || actor == null ? { userId: actor ?? null } : actor;
  const kid = (me.kidKeyId ?? "").trim();
  const planKid = (todo.assigneeKidKeyId ?? "").trim();
  const planUser = (todo.assigneeUserId ?? "").trim();
  if (kid) return planKid.length > 0 && kid.toLowerCase() === planKid.toLowerCase();
  const user = (me.userId ?? "").trim();
  if (!user || !planUser) return false;
  return user.toLowerCase() === planUser.toLowerCase();
}

export function visibleTodos(todos: TodayTodo[], mineOnly: boolean, actor: string | MineActor | null | undefined): TodayTodo[] {
  if (!mineOnly) return todos;
  return todos.filter((todo) => todoIsMine(todo, actor));
}

export function dialNumbers(
  board: TodayBoard | null,
  options: { mineOnly: boolean; userId: string | MineActor | null | undefined; gardenUnlocked: boolean },
): TodayDial[] {
  const todos = visibleTodos(board?.todos ?? [], options.mineOnly, options.userId);
  const server = new Map((board?.dials ?? []).map((dial) => [dial.key, dial]));
  const showGarden = gardenDialVisible(options.gardenUnlocked, board?.activePlantings ?? 0);
  return DIALS.filter((key) => key !== "garden" || showGarden).map((key) => {
    const label = server.get(key)?.label ?? labelFor(key);
    if (!options.mineOnly && server.has(key)) {
      const row = server.get(key)!;
      return { key, label: row.label || label, done: row.done, total: row.total };
    }
    const rows = todos.filter((todo) => todo.dialKey === key && todo.counts);
    return { key, label, done: rows.filter((todo) => todo.done).length, total: rows.length };
  });
}

/** Today's Logs uses the server rows that already have a log, newest first. */
export function logCards(todos: TodayTodo[]): { id: string; title: string; detail: string; petId: string | null }[] {
  return todos
    .filter((todo) => todo.logId)
    .slice()
    .sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""))
    .map((todo) => ({
      id: todo.logId!,
      title: todo.name,
      detail: [todo.petName, clock(todo.doneAt ?? todo.slotDueAt)].filter(Boolean).join(" · "),
      petId: todo.petId,
    }));
}

/** Line 2. Coming up is "<Pet> · due <Mon d>". The raw status is never printed. */
export function todoDetail(todo: TodayTodo): string {
  const who = todo.petName || todo.location;
  if (todo.status === "coming_up") {
    const due = monthDay(todo.nextDueAt);
    return [who, due ? `due ${due}` : ""].filter(Boolean).join(" · ");
  }
  return [who, clock(todo.slotDueAt)].filter(Boolean).join(" · ");
}

/** Early check-off of a plan that is still resting. Null when there is no last done time. */
export function earlyLogQuestion(todo: TodayTodo, now: Date): string | null {
  if (todo.status !== "coming_up" || !todo.lastDoneAt) return null;
  const then = new Date(todo.lastDoneAt).getTime();
  if (Number.isNaN(then)) return null;
  const days = Math.max(0, Math.floor((now.getTime() - then) / 86_400_000));
  return `You did this ${days} ${days === 1 ? "day" : "days"} ago. Log it again?`;
}

/** Stable row identity. Index keys reuse `written` after a refetch reorders the list. */
export function todoRowKey(todo: TodayTodo): string {
  return [todo.planId ?? "", todo.slotDueAt ?? "", todo.petId ?? "", todo.openLogId ?? "", todo.plantingId ?? "", todo.areaId ?? "", todo.eventId ?? "", todo.kind].join("\u001f");
}

/**
 * Garden dial unlock. feature_garden is an exact product id.
 * A paid effective plan, or the Family plan, also unlocks it.
 */
export function gardenAccess(effectivePlan: string | null | undefined, productIds: readonly string[]): boolean {
  const plan = (effectivePlan ?? "").trim().toLowerCase();
  if (plan === "family") return true;
  if (plan && plan !== "free") return true;
  return productIds.some((id) => id === "feature_garden");
}

export type SheetGroupBy = "none" | "status" | "time" | "area" | "kind";

/** ListGroups.SEARCH_MIN. Search shows only once the list is longer than this. */
export const SEARCH_MIN = 30;

export function sheetSearchable(count: number): boolean {
  return count > SEARCH_MIN;
}

export function groupStorageKey(dial: string): string {
  return `mff-group-todo_${dial}`;
}

/** A saved Group by choice stays only while the list still offers it. */
export function keptGroup(saved: string | null, offered: readonly SheetGroupBy[]): SheetGroupBy {
  if (saved && offered.includes(saved as SheetGroupBy)) return saved as SheetGroupBy;
  return "none";
}

/**
 * ListGroups.offers. No grouping and Status are always offered.
 * Time, Area and Kind appear only when the rows have two different values.
 */
export function groupOffers(rows: readonly Pick<TodayTodo, "kind" | "location" | "areaId" | "slotDueAt">[]): SheetGroupBy[] {
  const modes: SheetGroupBy[] = ["none", "status"];
  if (moreThanOne(rows, (row) => groupTimeKey(row.slotDueAt))) modes.push("time");
  if (moreThanOne(rows, (row) => areaValue(row))) modes.push("area");
  if (moreThanOne(rows, (row) => row.kind || "")) modes.push("kind");
  return modes;
}

export function groupTimeKey(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const day = Math.round((new Date(year, date.getMonth(), date.getDate()).getTime() - new Date(year, 0, 1).getTime()) / 86_400_000) + 1;
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${String(day).padStart(3, "0")}-${hour}:${minute}`;
}

function areaValue(row: { location: string; areaId: string | null }): string {
  return row.location.trim() || (row.areaId ?? "");
}

function moreThanOne(rows: readonly { kind: string; location: string; areaId: string | null; slotDueAt: string | null }[], value: (row: (typeof rows)[number]) => string): boolean {
  let first: string | null = null;
  for (const row of rows) {
    const next = value(row);
    if (first == null) first = next;
    else if (first !== next) return true;
  }
  return false;
}

/** Overdue, then time, then pet. Done rows stay off the Care dial. Coming up is last. */
export function orderedTodos(rows: TodayTodo[], dial: DialKey): TodayTodo[] {
  const visible = rows.filter((row) => {
    if (dial === "care" && (row.done || row.status === "done" || row.status === "skipped")) return false;
    return true;
  });
  const coming = visible.filter((row) => row.status === "coming_up");
  const rest = visible.filter((row) => row.status !== "coming_up");
  rest.sort(byDue);
  coming.sort((a, b) => (a.nextDueAt ?? "").localeCompare(b.nextDueAt ?? "") || a.petName.localeCompare(b.petName));
  return [...rest, ...coming];
}

export function rollupTodos(rows: TodayTodo[]): Array<{ key: string; title: string; rows: TodayTodo[] }> {
  const groups = new Map<string, TodayTodo[]>();
  for (const row of rows) {
    const key = `${row.kind}::${row.name}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return [...groups.values()].map((group) => ({
    key: `${group[0]?.kind ?? ""}::${group[0]?.name ?? ""}`,
    title: group[0]?.name || "Care",
    rows: group,
  }));
}

export function groupTodos(rows: TodayTodo[], by: SheetGroupBy): Array<{ key: string; title: string; rows: TodayTodo[] }> {
  if (by === "none") return [{ key: "all", title: "", rows }];
  const groups = new Map<string, TodayTodo[]>();
  for (const row of rows) {
    const key = groupKey(row, by);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, list]) => ({
    key,
    title: by === "kind" ? kindLabel(key) : key,
    rows: list,
  }));
}

export function todoHref(todo: TodayTodo): string | null {
  if (todo.nav === "event" || todo.eventId) return "/app/calendar/";
  if (todo.nav === "new_planting") return "/app/section/plants/";
  if ((todo.nav === "planting" || todo.plantingId) && todo.plantingId && todo.nav !== "pet") {
    return `/app/section/plants/?id=${encodeURIComponent(todo.plantingId)}`;
  }
  if (todo.nav === "area" && todo.areaId) return `/app/section/places/?area=${encodeURIComponent(todo.areaId)}`;
  if (todo.petId) return `/app/animals/${todo.petId}/`;
  return null;
}

function byDue(a: TodayTodo, b: TodayTodo): number {
  const late = Number(b.status === "overdue") - Number(a.status === "overdue");
  if (late !== 0) return late;
  const time = (a.slotDueAt ?? "").localeCompare(b.slotDueAt ?? "");
  if (time !== 0) return time;
  return a.petName.localeCompare(b.petName) || a.name.localeCompare(b.name);
}

function groupKey(row: TodayTodo, by: SheetGroupBy): string {
  if (by === "kind") return row.kind || "Other";
  if (by === "time") return clock(row.slotDueAt) || "No time";
  if (by === "area") return row.location.trim() || "No area";
  if (row.status === "coming_up") return "Coming up";
  if (row.status === "overdue") return "Overdue";
  if (row.done || row.status === "done" || row.status === "skipped") return "Done";
  return "Due";
}

export type TodoLogRow = {
  id: string;
  pet_id: string | null;
  planting_id?: string | null;
  area_id?: string | null;
  kind: string;
  body: string;
  happened_at: string;
  created_at: string;
  data: Record<string, unknown>;
  review_status: string;
  review_note: string;
};

/** Insert rows for a check or skip. An open log is updated instead, so this returns none. */
export function todoInserts(todo: TodayTodo, action: "given" | "skipped", nowIso: string, ids: string[]): TodoLogRow[] {
  if (!todo.canLog || todo.nav === "new_planting" || todo.nav === "event" || todo.openLogId) return [];
  const review = todo.reviewOnComplete;
  if (todo.planId) {
    const targets = todo.areaId && todo.areaPlantingIds.length > 0 ? todo.areaPlantingIds : [todo.plantingId];
    return targets.map((plantingId, index) => ({
      id: ids[index] ?? ids[0] ?? "",
      pet_id: todo.petId,
      planting_id: plantingId,
      area_id: todo.areaId,
      kind: todo.kind || "feed",
      body: todo.name,
      happened_at: nowIso,
      created_at: nowIso,
      data: {
        plan_id: todo.planId,
        action,
        due_at: todo.slotDueAt,
        ...(review ? { review_status: "pending", review_note: "" } : {}),
      },
      review_status: review ? "pending" : "",
      review_note: "",
    }));
  }
  const plantings = todo.areaId && todo.areaPlantingIds.length > 0 ? todo.areaPlantingIds : todo.plantingId ? [todo.plantingId] : [];
  return plantings.map((plantingId, index) => ({
    id: ids[index] ?? ids[0] ?? "",
    pet_id: null,
    planting_id: plantingId,
    area_id: todo.areaId,
    kind: todo.kind || "water",
    body: todo.name,
    happened_at: nowIso,
    created_at: nowIso,
    data: { action: "given" },
    review_status: "",
    review_note: "",
  }));
}

function labelFor(key: DialKey): string {
  if (key === "meds") return "Meds";
  if (key === "events") return "Events";
  if (key === "garden") return "Garden";
  return "Care";
}

function parseDial(raw: unknown): TodayDial | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as { key?: unknown; label?: unknown; done?: unknown; total?: unknown };
  const key = String(row.key ?? "") as DialKey;
  if (!DIALS.includes(key)) return null;
  return { key, label: String(row.label ?? labelFor(key)), done: numberOf(row.done), total: numberOf(row.total) };
}

function parseTodo(raw: unknown): TodayTodo | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const key = String(row.dial_key ?? "") as DialKey;
  if (!DIALS.includes(key)) return null;
  return {
    dialKey: key,
    kind: String(row.kind ?? ""),
    name: String(row.name ?? ""),
    petId: text(row.pet_id),
    petName: String(row.pet_name ?? ""),
    plantingId: text(row.planting_id),
    areaId: text(row.area_id),
    plantTypeId: text(row.plant_type_id),
    areaPlantingIds: Array.isArray(row.area_planting_ids) ? row.area_planting_ids.map((id) => String(id)) : [],
    planId: text(row.plan_id),
    eventId: text(row.event_id),
    location: String(row.location ?? ""),
    slotDueAt: text(row.slot_due_at),
    status: String(row.status ?? ""),
    done: row.done === true,
    counts: row.counts !== false,
    later: row.later === true,
    daysLeft: row.days_left == null || row.days_left === "" ? null : numberOf(row.days_left),
    nextDueAt: text(row.next_due_at),
    lastDoneAt: text(row.last_done_at),
    logId: text(row.log_id),
    doneAt: text(row.done_at),
    openLogId: text(row.open_log_id),
    assigneeUserId: text(row.assignee_user_id),
    assigneeKidKeyId: text(row.assignee_kid_key_id),
    canLog: row.can_log === true,
    reviewOnComplete: row.review_on_complete === true,
    nav: String(row.nav ?? ""),
  };
}

function text(value: unknown): string | null {
  if (value == null || value === "") return null;
  return String(value);
}

function numberOf(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function clock(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function monthDay(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
