import { todoInserts, type TodayTodo } from "./dashboard-today";
import type { CareLogResult } from "./care-log";

export type TodoWrite = CareLogResult & {
  ids?: string[];
  openId?: string | null;
  previousData?: Record<string, unknown> | null;
  previousReview?: string | null;
};

export async function checkTodo(todo: TodayTodo, action: "given" | "skipped", preview: boolean): Promise<TodoWrite> {
  if (preview) return { ok: false, reason: "preview", message: "This preview does not save a log." };
  if (!todo.canLog || todo.nav === "event" || todo.nav === "new_planting") {
    return { ok: false, reason: "error", message: "That item can't be checked off." };
  }
  const { getSupabase } = await import("./supabase");
  const db = getSupabase();
  const nowIso = new Date().toISOString();
  if (todo.openLogId) {
    const { data } = await db.from("pet_logs").select("data,review_status").eq("id", todo.openLogId).maybeSingle();
    const row = data as { data?: Record<string, unknown>; review_status?: string | null } | null;
    const current = row?.data ?? {};
    const review = todo.reviewOnComplete;
    const next = {
      ...current,
      action,
      ...(review ? { review_status: "pending", review_note: "" } : {}),
    };
    const { error } = await db
      .from("pet_logs")
      .update({ data: next, happened_at: nowIso, review_status: review ? "pending" : "", review_note: "" })
      .eq("id", todo.openLogId);
    if (error) return fail(error.message);
    return { ok: true, id: todo.openLogId, openId: todo.openLogId, previousData: current, previousReview: row?.review_status ?? "" };
  }
  const count = Math.max(todo.areaPlantingIds.length, 1);
  const ids = Array.from({ length: count }, () => crypto.randomUUID());
  const rows = todoInserts(todo, action, nowIso, ids).filter((row) => row.id);
  if (rows.length === 0) return { ok: false, reason: "error", message: "That item can't be checked off." };
  const { error } = await db.from("pet_logs").insert(rows);
  if (error) return fail(error.message);
  return { ok: true, id: rows[0]!.id, ids: rows.map((row) => row.id) };
}

export async function undoTodo(
  todo: TodayTodo,
  written: { ids?: string[]; openId?: string | null; previousData?: Record<string, unknown> | null; previousReview?: string | null } | null,
  preview: boolean,
): Promise<CareLogResult> {
  if (preview) return { ok: false, reason: "preview", message: "This preview does not change a log." };
  const { getSupabase } = await import("./supabase");
  const db = getSupabase();
  if (written?.openId && written.previousData) {
    const { error } = await db
      .from("pet_logs")
      .update({ data: written.previousData, review_status: written.previousReview ?? "" })
      .eq("id", written.openId);
    if (error) return fail(error.message);
    return { ok: true, id: written.openId };
  }
  const ids = undoDeleteIds(todo, written);
  if (!ids) return { ok: false, reason: "error", message: "That area log can't be undone from here." };
  if (ids.length > 1) {
    const { error } = await db.from("pet_logs").delete().in("id", ids);
    if (error) return fail(error.message);
    return { ok: true, id: ids[0]! };
  }
  const id = ids[0];
  if (!id) return { ok: false, reason: "error", message: "That log is already gone." };
  const { error } = await db.from("pet_logs").delete().eq("id", id);
  if (error) return fail(error.message);
  return { ok: true, id };
}

export type NearbyLog = { id: string; authorUserId?: string | null; happenedAt?: string | null; dueAt?: string | null };

/**
 * Ids this undo may delete. An area check-off only deletes the ids written in
 * this session. A reload does not search pet_logs by area_id, so another
 * person's log, an older row, or a second check-off of the same slot stays.
 * `nearby` is accepted so tests can prove those rows are never selected.
 */
export function undoDeleteIds(
  todo: TodayTodo,
  written: { ids?: string[] | null; openId?: string | null } | null,
  nearby: readonly NearbyLog[] = [],
): string[] | null {
  void nearby;
  const ids = (written?.ids ?? []).filter(Boolean);
  const area = Boolean(todo.areaId) || todo.areaPlantingIds.length > 1;
  if (!area) {
    const id = ids[0] || todo.logId;
    return id ? [id] : null;
  }
  const needed = Math.max(todo.areaPlantingIds.length, 1);
  if (ids.length < needed || !todo.slotDueAt) return null;
  return ids;
}

function fail(text: string): CareLogResult {
  if (/42501|permission|policy/i.test(text)) {
    return { ok: false, reason: "error", message: "Your account can't log that." };
  }
  return { ok: false, reason: "error", message: "Couldn't save that log. Nothing else was changed." };
}
