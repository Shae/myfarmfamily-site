import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";

/** Cloud history choices from CloudHistoryCopy. Free accounts can keep 60 days. */
export const HISTORY_CHOICES = [
  { days: 60, label: "60 days" },
  { days: 180, label: "6 months" },
  { days: 365, label: "1 year" },
  { days: 730, label: "2 years" },
  { days: 1825, label: "5 years" },
  { days: 3650, label: "10 years" },
] as const;

export function historyLabel(days: number): string {
  return HISTORY_CHOICES.find((choice) => choice.days === days)?.label ?? `${days} days`;
}

export type BlockedPerson = { id: string; name: string };

export async function loadHistoryDays(): Promise<number> {
  if (readPreview()) return 60;
  const { data, error } = await getSupabase().auth.getSession();
  const userId = data.session?.user.id;
  if (error || !userId) return 60;
  const profile = await getSupabase().from("profiles").select("history_retention_days").eq("id", userId).maybeSingle();
  const days = profile.data?.history_retention_days;
  return typeof days === "number" ? days : 60;
}

export async function saveHistoryDays(days: number): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!HISTORY_CHOICES.some((choice) => choice.days === days)) {
    return { ok: false, message: "Choose 60 days, 6 months, 1 year, 2 years, 5 years, or 10 years." };
  }
  const { error } = await getSupabase().rpc("set_history_retention_days", { p_days: days });
  if (error) return { ok: false, message: historyError(error.message) };
  return { ok: true };
}

export async function loadBlocks(names: { id: string; name: string }[]): Promise<BlockedPerson[]> {
  if (readPreview()) return [{ id: "blocked-1", name: "Example person" }];
  const { data, error } = await getSupabase().from("user_blocks").select("blocked_id,created_at");
  if (error || !Array.isArray(data)) return [];
  const known = new Map(names.map((person) => [person.id, person.name]));
  return data.flatMap((row) => {
    const id = typeof row.blocked_id === "string" ? row.blocked_id : "";
    if (!id) return [];
    return [{ id, name: known.get(id) || "Blocked person" }];
  });
}

export async function blockPerson(userId: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const blockedId = userId.trim();
  if (!blockedId) return { ok: false, message: "Choose someone to block." };
  const session = await getSupabase().auth.getSession();
  const blockerId = session.data.session?.user.id;
  if (!blockerId) return { ok: false, message: "Sign in again, then try that." };
  const { error } = await getSupabase().from("user_blocks").insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error) return { ok: false, message: "Couldn't block that person." };
  return { ok: true };
}

export async function unblockPerson(userId: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const blockedId = userId.trim();
  if (!blockedId) return { ok: false, message: "Choose someone to unblock." };
  const { error } = await getSupabase().from("user_blocks").delete().eq("blocked_id", blockedId);
  if (error) return { ok: false, message: "Couldn't unblock that person." };
  return { ok: true };
}

function historyError(message: string): string {
  if (message.includes("upgrade_required")) return "More than 60 days of history needs a paid plan. Plans are bought in the My Farm Family app on a phone.";
  if (message.includes("invalid_days")) return "Choose 60 days, 6 months, 1 year, 2 years, 5 years, or 10 years.";
  if (/42501|permission|policy/i.test(message)) return "Your account can't change that.";
  return "Couldn't save how long history is kept.";
}
