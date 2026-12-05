import { getSupabase, supabaseConfigured } from "./supabase";

/** Tables LiveSync listens to on the phone. A change here is a change the web should redraw. */
export const LIVE_TABLES = [
  "pets",
  "pet_shares",
  "location_shares",
  "pet_access_grants",
  "pet_relations",
  "pet_gallery",
  "pet_transfers",
  "pet_transfer_batches",
  "pet_photo_requests",
  "care_plans",
  "pet_logs",
  "medications",
  "notes",
  "note_links",
  "pet_documents",
  "pet_document_links",
  "pet_expenses",
  "sales",
  "pet_health_records",
  "calendar_events",
  "calendar_event_links",
  "contacts",
  "connect_requests",
  "locations",
  "areas",
  "tags",
  "pet_tags",
  "area_stays",
  "pet_breedings",
  "harvest_entries",
  "harvest_items",
  "account_seats",
  "seat_contracts",
  "seat_transfers",
  "email_invites",
  "household_exits",
  "messages",
  "feedback_replies",
  "store_wallets",
  "store_entitlements",
  "account_subscriptions",
  "token_gifts",
  "profiles",
  "board_layouts",
  "supply_items",
  "plant_types",
  "plantings",
  "seed_lots",
  "favorites",
  "gallery_viewers",
  "shared_gallery_settings",
] as const;

/**
 * Staff-widened tables. A subscription without this filter delivers other people's rows.
 * profiles is owned by id. messages is owned by recipient_id. The rest use user_id.
 */
export const STAFF_REALTIME: Record<string, string> = {
  messages: "recipient_id",
  feedback_replies: "user_id",
  store_wallets: "user_id",
  store_entitlements: "user_id",
  profiles: "id",
};

/** undefined = no owner filter. null = skip the table until we know who is signed in. */
export function realtimeFilter(table: string, userId: string): string | null | undefined {
  const column = STAFF_REALTIME[table];
  if (!column) return undefined;
  if (!userId) return null;
  return `${column}=eq.${userId}`;
}

/** Refetch after a server change, and again when the tab is focused. */
export function watchFarm(userId: string, onChange: () => void): () => void {
  if (!supabaseConfigured() || typeof window === "undefined") return () => {};
  const db = getSupabase();
  let timer = 0;
  const ping = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(onChange, 800);
  };
  let channel = db.channel("mff-live");
  for (const table of LIVE_TABLES) {
    const filter = realtimeFilter(table, userId);
    if (filter === null) continue;
    const spec = filter
      ? { event: "*" as const, schema: "public", table, filter }
      : { event: "*" as const, schema: "public", table };
    channel = channel.on("postgres_changes", spec, ping);
  }
  channel.subscribe();
  const onFocus = () => onChange();
  window.addEventListener("focus", onFocus);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("focus", onFocus);
    void db.removeChannel(channel);
  };
}
