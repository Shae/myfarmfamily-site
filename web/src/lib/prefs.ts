import { parseLayout, type DashLayout } from "./layout";
import { getSupabase } from "./supabase";

export type UserPrefs = {
  themeId: string | null;
  themeUpdatedAt: string | null;
  layout: DashLayout | null;
  layoutUpdatedAt: string | null;
};

export type EventsRing = { done: number; total: number; tz: string };

type RpcError = { message: string };

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<{ data: T | null; error: RpcError | null }> {
  const allowed = new Set(["user_prefs_get", "today_events_ring", "user_prefs_dashboard_set", "key_theme_set"]);
  if (!allowed.has(name)) return { data: null, error: { message: "not_allowed" } };
  const result = await getSupabase().rpc(name, args ?? {});
  return {
    data: (result.data ?? null) as T | null,
    error: result.error ? { message: result.error.message } : null,
  };
}

export function parseUserPrefs(raw: unknown): UserPrefs {
  const empty: UserPrefs = { themeId: null, themeUpdatedAt: null, layout: null, layoutUpdatedAt: null };
  if (!raw || typeof raw !== "object") return empty;
  const obj = raw as Record<string, unknown>;
  const themeId = typeof obj.theme_id === "string" && obj.theme_id.trim() ? obj.theme_id.trim() : null;
  const themeUpdatedAt = typeof obj.theme_updated_at === "string" ? obj.theme_updated_at : null;
  const layoutUpdatedAt = typeof obj.dashboard_layout_updated_at === "string" ? obj.dashboard_layout_updated_at : null;
  const layout = obj.dashboard_layout && typeof obj.dashboard_layout === "object" ? parseLayout(obj.dashboard_layout) : null;
  return { themeId, themeUpdatedAt, layout, layoutUpdatedAt };
}

export function parseEventsRing(raw: unknown): EventsRing | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const done = Number(obj.done);
  const total = Number(obj.total);
  if (!Number.isFinite(done) || !Number.isFinite(total)) return null;
  return { done, total, tz: typeof obj.tz === "string" ? obj.tz : "UTC" };
}

export async function loadUserPrefs(): Promise<UserPrefs> {
  const { data, error } = await rpc<unknown>("user_prefs_get");
  if (error) return parseUserPrefs(null);
  return parseUserPrefs(data);
}

export async function loadEventsRing(timeZone: string): Promise<EventsRing | null> {
  const { data, error } = await rpc<unknown>("today_events_ring", { p_tz: timeZone || "UTC" });
  if (error) return null;
  return parseEventsRing(data);
}

export async function saveDashboardLayout(
  layout: DashLayout,
  clientAt = new Date().toISOString(),
): Promise<{ applied: boolean; layout: DashLayout }> {
  const { data, error } = await rpc<Record<string, unknown>>("user_prefs_dashboard_set", {
    p_layout: layout,
    p_client_at: clientAt,
  });
  if (error || !data) throw new Error(error?.message || "Couldn't save the dashboard.");
  const returned = data.dashboard_layout ? parseLayout(data.dashboard_layout) : layout;
  return { applied: data.applied !== false, layout: returned };
}

export async function saveTheme(themeId: string, clientAt = new Date().toISOString()): Promise<{ applied: boolean; themeId: string }> {
  const { data, error } = await rpc<Record<string, unknown>>("key_theme_set", {
    p_contract_id: null,
    p_theme_id: themeId,
    p_client_at: clientAt,
  });
  if (error || !data) throw new Error(error?.message || "Couldn't save that look.");
  const id = typeof data.theme_id === "string" ? data.theme_id : themeId;
  return { applied: data.applied !== false, themeId: id };
}
