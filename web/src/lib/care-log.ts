/**
 * A care log is one public.pet_logs row, the same shape CloudLogs.upsert writes.
 * The phone pulls every visible row and inserts any id it does not have.
 * It only pushes a row again when that row has no cloud id yet, or a batch
 * that never reached the server. A web row with a stable id is not written
 * back over, and it is not inserted a second time.
 *
 * Sending stays off unless NEXT_PUBLIC_CARE_LOGS=1. The phone's Today list
 * fills a slot from a local due time the pull does not set, so a log can
 * show in history before it checks off Today. That needs a device check
 * before the flag is turned on. No database change is required for the insert.
 */

export type CareAction = "given" | "skipped";

export type CareLogInput = {
  petId: string;
  kind: string;
  title: string;
  planCloudId?: string | null;
  action: CareAction;
  happenedAt?: string;
};

export type CareLogRow = {
  id: string;
  pet_id: string;
  kind: string;
  body: string;
  happened_at: string;
  created_at: string;
  data: { action: CareAction; plan_id?: string };
};

export function careLogsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CARE_LOGS === "1";
}

export function buildCareLogRow(input: CareLogInput, id = cryptoRandom()): CareLogRow {
  const when = input.happenedAt ?? new Date().toISOString();
  const data: CareLogRow["data"] = { action: input.action };
  if (input.planCloudId) data.plan_id = input.planCloudId;
  return {
    id,
    pet_id: input.petId,
    kind: input.kind || "feed",
    body: input.title || input.kind || "Care",
    happened_at: when,
    created_at: when,
    data,
  };
}

function cryptoRandom(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "00000000-0000-4000-8000-000000000000";
}

export type CareLogResult =
  | { ok: true; id: string }
  | { ok: false; reason: "off" | "preview" | "error"; message: string };

export async function saveCareLog(input: CareLogInput, preview: boolean): Promise<CareLogResult> {
  const row = buildCareLogRow(input);
  if (preview) {
    return { ok: false, reason: "preview", message: "This preview does not save a log." };
  }
  if (!careLogsEnabled()) {
    return {
      ok: false,
      reason: "off",
      message:
        "Logging from here is off until a phone confirms it keeps this row. Nothing was sent.",
    };
  }
  const { getSupabase } = await import("./supabase");
  const { error } = await getSupabase().from("pet_logs").upsert(row, { onConflict: "id" });
  if (error) {
    const text = error.message ?? "";
    if (/42501|permission|policy/i.test(text)) {
      return { ok: false, reason: "error", message: "Your account can't log care for this animal." };
    }
    return { ok: false, reason: "error", message: "Couldn't save that log. Nothing else was changed." };
  }
  return { ok: true, id: row.id };
}
