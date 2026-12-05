import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./site";

/** RPCs the web app may call. All of them are read-only. keys_mine is already granted to authenticated. */
export const READ_RPCS = ["household_get", "plan_status", "family_powers", "keys_mine"] as const;

export type ReadRpc = (typeof READ_RPCS)[number];

const PET_PHOTO_BUCKET = "pet-photos";

let client: SupabaseClient | null = null;

export function supabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabase(): SupabaseClient {
  if (!supabaseConfigured()) {
    throw new Error("Supabase is not configured");
  }
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        flowType: "pkce",
        // Off so startup does not exchange a code that the callback also exchanges.
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
        storage: typeof window === "undefined" ? undefined : window.localStorage,
      },
    });
  }
  return client;
}

/** CloudHeaders.ACTING. Empty for My farm. The header is already how the app scopes a call. */
export function setActingKey(contractId: string): void {
  if (!supabaseConfigured() || !client) return;
  const headers = (client as unknown as { rest?: { headers?: Headers } }).rest?.headers;
  if (!headers) return;
  const id = contractId.trim();
  if (id) headers.set("x-acting-key", id);
  else headers.delete("x-acting-key");
}

/**
 * Phase 1 talks to PostgREST with select only, plus these read RPCs and
 * short-lived photo URLs. Insert, update, delete, and other RPCs are not exposed.
 */
export function readDb() {
  const db = getSupabase();
  return {
    auth: db.auth,
    rpc(fn: ReadRpc) {
      if (!(READ_RPCS as readonly string[]).includes(fn)) {
        return Promise.resolve({ data: null, error: { message: "read_only" } });
      }
      return db.rpc(fn);
    },
    from(table: string) {
      return {
        select(columns: string) {
          return db.from(table).select(columns);
        },
      };
    },
    async petPhotoUrl(path: string | null, expiresIn = 60 * 30): Promise<string | null> {
      if (!path) return null;
      const { data, error } = await db.storage.from(PET_PHOTO_BUCKET).createSignedUrl(path, expiresIn);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    },
  };
}
