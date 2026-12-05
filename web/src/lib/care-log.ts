/**
 * A care log is one public.pet_logs row, the same shape CloudLogs.upsert writes.
 * The phone pulls every visible row and inserts any id it does not have.
 * It only pushes a row again when that row has no cloud id yet, or a batch
 * that never reached the server. A web row with a stable id is not written
 * back over, and it is not inserted a second time.
 *
 * Inserts run as the signed-in session. pet_logs.user_id and author_user_id
 * default to auth.uid(), and the insert policy only allows an owner, someone
 * with care_log.write, a medication giver, or the chore's assignee.
 * Set NEXT_PUBLIC_CARE_LOGS=0 to stop sending.
 * data.plan_id is the care plan id, data.action is given or skipped, and
 * data.due_at is the slot time. Phones mark Today's Progress Card done from that due time.
 */

export type CareAction = "given" | "skipped";

export type CareLogInput = {
  petId: string;
  kind: string;
  title: string;
  planCloudId?: string | null;
  action: CareAction;
  /** The slot this log fills. Always stored on data.due_at. */
  dueAt: string;
  happenedAt?: string;
  reviewStatus?: "pending" | null;
  /** Existing missed row to update instead of inserting. */
  existingId?: string | null;
};

export type CareLogRow = {
  id: string;
  pet_id: string;
  kind: string;
  body: string;
  happened_at: string;
  created_at: string;
  data: { plan_id?: string; action: CareAction; due_at: string };
  review_status?: "pending";
};

export function careLogsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CARE_LOGS !== "0";
}

/** A kid completing an assigned chore waits for a parent review. */
export function reviewOnComplete(
  plan: { assigneeId?: string | null; kidKeyId?: string | null },
  actor: { isChild: boolean },
): "pending" | null {
  if (!actor.isChild) return null;
  const assigned = Boolean((plan.assigneeId ?? "").trim() || (plan.kidKeyId ?? "").trim());
  return assigned ? "pending" : null;
}

/** writeDueLocked updates the missed row for this plan and due time. */
export function missedLogId(
  logs: Array<{ id: string; planId?: string | null; dueAt?: string | null; action?: string | null }>,
  planId: string,
  dueAt: string,
): string | null {
  const hit = logs.find(
    (log) => log.planId === planId && log.dueAt === dueAt && (log.action ?? "").trim().toLowerCase() === "missed",
  );
  return hit?.id ?? null;
}

export function buildCareLogRow(input: CareLogInput, id = input.existingId || cryptoRandom()): CareLogRow {
  const when = input.happenedAt ?? new Date().toISOString();
  const data: CareLogRow["data"] = { action: input.action, due_at: input.dueAt || when };
  if (input.planCloudId) data.plan_id = input.planCloudId;
  const review = input.reviewStatus ?? null;
  return {
    id,
    pet_id: input.petId,
    kind: input.kind || "feed",
    body: input.title || input.kind || "Care",
    happened_at: when,
    created_at: when,
    data,
    ...(review ? { review_status: review } : {}),
  };
}

async function findMissedLog(input: CareLogInput): Promise<string | null> {
  if (!input.planCloudId || !input.dueAt || !input.petId) return null;
  const { getSupabase } = await import("./supabase");
  const { data } = await getSupabase()
    .from("pet_logs")
    .select("id,data")
    .eq("pet_id", input.petId)
    .is("deleted_at", null)
    .limit(80);
  const rows = (data ?? []) as Array<{ id: string; data?: { plan_id?: string; due_at?: string; action?: string } | null }>;
  return missedLogId(
    rows.map((row) => ({
      id: row.id,
      planId: row.data?.plan_id,
      dueAt: row.data?.due_at,
      action: row.data?.action,
    })),
    input.planCloudId,
    input.dueAt,
  );
}

export async function restoreMissedLog(id: string, preview: boolean): Promise<CareLogResult> {
  if (!id) return { ok: false, reason: "error", message: "That log is missing." };
  if (preview) return { ok: false, reason: "preview", message: "This preview does not save a log." };
  const { getSupabase } = await import("./supabase");
  const { data } = await getSupabase().from("pet_logs").select("id,data").eq("id", id).maybeSingle();
  const current = data as { data?: { plan_id?: string; due_at?: string; action?: string } } | null;
  const next = { ...(current?.data ?? {}), action: "missed" };
  const { error } = await getSupabase().from("pet_logs").update({ data: next, review_status: null }).eq("id", id);
  if (error) return { ok: false, reason: "error", message: "Couldn't undo that log." };
  return { ok: true, id };
}

function cryptoRandom(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "00000000-0000-4000-8000-000000000000";
}

export type CareLogResult =
  | { ok: true; id: string; updatedMissed?: boolean }
  | { ok: false; reason: "off" | "preview" | "error"; message: string };

export async function saveCareLog(input: CareLogInput, preview: boolean): Promise<CareLogResult> {
  if (preview) {
    return { ok: false, reason: "preview", message: "This preview does not save a log." };
  }
  if (!careLogsEnabled()) {
    return {
      ok: false,
      reason: "off",
      message:
        "Logging from here is off until the new phone build is the one in use. Nothing was sent.",
    };
  }
  const existing = input.existingId || (await findMissedLog(input));
  const row = buildCareLogRow({ ...input, existingId: existing });
  const { getSupabase } = await import("./supabase");
  const { error } = await getSupabase().from("pet_logs").upsert(row, { onConflict: "id" });
  if (error) {
    const text = error.message ?? "";
    if (/42501|permission|policy/i.test(text)) {
      return { ok: false, reason: "error", message: "Your account can't log care for this animal." };
    }
    return { ok: false, reason: "error", message: "Couldn't save that log. Nothing else was changed." };
  }
  return { ok: true, id: row.id, updatedMissed: Boolean(existing) };
}

/** One pet_logs row per animal, the same shape as a single Given or Skip. */
export async function saveCareLogBatch(inputs: CareLogInput[], preview: boolean): Promise<CareLogResult> {
  if (inputs.length === 0) return { ok: false, reason: "error", message: "Choose at least one animal." };
  if (preview) return { ok: false, reason: "preview", message: "This preview does not save a log." };
  if (!careLogsEnabled()) {
    return {
      ok: false,
      reason: "off",
      message: "Logging from here is off until the new phone build is the one in use. Nothing was sent.",
    };
  }
  const rows = inputs.map((input) => buildCareLogRow(input));
  const { getSupabase } = await import("./supabase");
  const { error } = await getSupabase().from("pet_logs").upsert(rows, { onConflict: "id" });
  if (error) {
    const text = error.message ?? "";
    if (/42501|permission|policy/i.test(text)) {
      return { ok: false, reason: "error", message: "Your account can't log care for one of these animals." };
    }
    return { ok: false, reason: "error", message: "Couldn't save that batch. Nothing else was changed." };
  }
  return { ok: true, id: rows[0]?.id ?? "" };
}

/** One all-or-nothing batch. pet_log_bulk is security invoker, so the same RLS applies. */
export async function saveCareLogBulk(
  petIds: string[],
  kind: string,
  body: string,
  happenedAt: string,
  label: string,
  preview: boolean,
): Promise<CareLogResult> {
  if (petIds.length === 0) return { ok: false, reason: "error", message: "Choose at least one animal." };
  if (preview) return { ok: false, reason: "preview", message: "This preview does not save a log." };
  if (!careLogsEnabled()) {
    return { ok: false, reason: "off", message: "Logging from here is turned off. Nothing was sent." };
  }
  const { getSupabase } = await import("./supabase");
  const { data, error } = await getSupabase().rpc("pet_log_bulk", {
    p_pet_ids: petIds,
    p_kind: kind || "feed",
    p_body: body || kind || "Care",
    p_happened_at: happenedAt,
    p_batch_label: label || body || "Care",
  });
  if (error) return logError(error.message);
  return { ok: true, id: typeof data === "string" ? data : "" };
}

/** CloudLogs.bulkMulti. One batch id for every action. */
export async function saveCareLogBulkMulti(
  petIds: string[],
  kinds: string[],
  body: string,
  happenedAt: string,
  label: string,
  preview: boolean,
): Promise<CareLogResult> {
  if (petIds.length === 0) return { ok: false, reason: "error", message: "Choose at least one animal." };
  if (kinds.length === 0) return { ok: false, reason: "error", message: "Choose at least one action." };
  if (preview) return { ok: false, reason: "preview", message: "This preview does not save a log." };
  if (!careLogsEnabled()) {
    return { ok: false, reason: "off", message: "Logging from here is turned off. Nothing was sent." };
  }
  const { getSupabase } = await import("./supabase");
  const { data, error } = await getSupabase().rpc("pet_log_bulk_multi", {
    p_pet_ids: petIds,
    p_kinds: kinds,
    p_body: body || kinds.join(", ") || "Care",
    p_happened_at: happenedAt,
    p_batch_label: label || body || "Care",
  });
  if (error) return logError(error.message);
  if (typeof data === "string") return { ok: true, id: data };
  if (data && typeof data === "object") {
    const row = data as Record<string, unknown>;
    const id = String(row.batch_id ?? row.id ?? row.pet_log_bulk_multi ?? "");
    return { ok: true, id };
  }
  return { ok: true, id: "" };
}

/** Undo. The delete policy allows the author or the animal's owner. */
export async function deleteCareLog(id: string, preview: boolean): Promise<CareLogResult> {
  if (!id) return { ok: false, reason: "error", message: "That log is already gone." };
  if (preview) return { ok: false, reason: "preview", message: "This preview does not change a log." };
  if (!careLogsEnabled()) {
    return { ok: false, reason: "off", message: "Logging from here is turned off. Nothing was changed." };
  }
  const { getSupabase } = await import("./supabase");
  const { error } = await getSupabase().from("pet_logs").delete().eq("id", id);
  if (error) return logError(error.message);
  return { ok: true, id };
}

export async function undoCareBatch(batchId: string, preview: boolean): Promise<CareLogResult> {
  if (!batchId) return { ok: false, reason: "error", message: "That batch isn't here." };
  if (preview) return { ok: false, reason: "preview", message: "This preview does not change a log." };
  if (!careLogsEnabled()) {
    return { ok: false, reason: "off", message: "Logging from here is turned off. Nothing was changed." };
  }
  const { getSupabase } = await import("./supabase");
  const { error } = await getSupabase().from("pet_logs").delete().eq("batch_id", batchId);
  if (error) return logError(error.message);
  return { ok: true, id: batchId };
}

function logError(text: string): CareLogResult {
  if (/42501|permission|policy/i.test(text)) {
    return { ok: false, reason: "error", message: "Your account can't change care for this animal." };
  }
  return { ok: false, reason: "error", message: "Couldn't save that log. Nothing else was changed." };
}
