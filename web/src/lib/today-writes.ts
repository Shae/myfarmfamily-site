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
  const ids = (written?.ids ?? []).filter(Boolean);
  const fan = todo.areaPlantingIds.length;
  if (todo.areaId && fan > 1 && ids.length < fan) {
    const swept = await areaSlotIds(db, todo);
    const all = [...new Set([...ids, ...swept])];
    if (all.length > 1) {
      const { error } = await db.from("pet_logs").delete().in("id", all);
      if (error) return fail(error.message);
      return { ok: true, id: all[0]! };
    }
  }
  if (ids.length > 1) {
    const { error } = await db.from("pet_logs").delete().in("id", ids);
    if (error) return fail(error.message);
    return { ok: true, id: ids[0]! };
  }
  const id = ids[0] || todo.logId;
  if (!id) return { ok: false, reason: "error", message: "That log is already gone." };
  const { error } = await db.from("pet_logs").delete().eq("id", id);
  if (error) return fail(error.message);
  return { ok: true, id };
}

async function areaSlotIds(db: unknown, todo: TodayTodo): Promise<string[]> {
  const client = db as {
    from(table: string): {
      select(cols: string): {
        eq(col: string, value: string): PromiseLike<{ data: unknown; error: { message: string } | null }>;
      };
    };
  };
  const { data, error } = await client.from("pet_logs").select("id,data,planting_id").eq("area_id", todo.areaId ?? "");
  if (error || !Array.isArray(data)) return [];
  const wanted = new Set(todo.areaPlantingIds);
  const ids: string[] = [];
  for (const row of data as Array<{ id?: string; planting_id?: string | null; data?: Record<string, unknown> | null }>) {
    if (!row.id) continue;
    const payload = row.data ?? {};
    const due = typeof payload.due_at === "string" ? payload.due_at : "";
    if (todo.slotDueAt && due !== todo.slotDueAt) continue;
    if (todo.planId && payload.plan_id && payload.plan_id !== todo.planId) continue;
    if (wanted.size > 0 && row.planting_id && !wanted.has(String(row.planting_id))) continue;
    ids.push(row.id);
  }
  return ids;
}

function fail(text: string): CareLogResult {
  if (/42501|permission|policy/i.test(text)) {
    return { ok: false, reason: "error", message: "Your account can't log that." };
  }
  return { ok: false, reason: "error", message: "Couldn't save that log. Nothing else was changed." };
}
