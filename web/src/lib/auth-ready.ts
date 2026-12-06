/** A Place (or any) read may run once we know who is signed in, or in preview. */
export function sessionReady(userId: string | null | undefined, preview: boolean): boolean {
  return preview || Boolean(userId);
}

/** True when the stored access token is missing an expiry or is within the skew of expiring. */
export function accessTokenStale(expiresAt: number | null | undefined, nowMs: number, skewMs = 5_000): boolean {
  if (expiresAt == null || !Number.isFinite(expiresAt)) return true;
  const ms = expiresAt > 10_000_000_000 ? expiresAt : expiresAt * 1000;
  return ms <= nowMs + skewMs;
}

export type AuthSnapshot = {
  access_token?: string | null;
  expires_at?: number | null;
  user?: { id?: string | null; email?: string | null } | null;
} | null;

type AuthEvents = {
  getSession: () => Promise<{ data: { session: AuthSnapshot } }>;
  refreshSession: () => Promise<{ data: { session: AuthSnapshot } }>;
  onAuthStateChange: (
    callback: (event: string, session: AuthSnapshot) => void,
  ) => { data: { subscription: { unsubscribe: () => void } } };
};

/** Wait until GoTrue reports the restored session, then stop. */
export function waitForInitialSession(auth: Pick<AuthEvents, "onAuthStateChange">, timeoutMs: number): Promise<AuthSnapshot> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (session: AuthSnapshot) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      subscription.unsubscribe();
      resolve(session);
    };
    const { data } = auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED") finish(session);
    });
    const subscription = data.subscription;
    const timer = setTimeout(() => finish(null), timeoutMs);
  });
}

/**
 * household_get and the Place reads need a live access token.
 * A stored session can still be expired for a moment after the page loads.
 */
export async function ensureFreshSession(auth: AuthEvents, nowMs = Date.now()): Promise<AuthSnapshot> {
  const first = await auth.getSession();
  let session = first.data.session;
  if (!session) session = await waitForInitialSession(auth, 2000);
  if (session && accessTokenStale(session.expires_at, nowMs)) {
    const refreshed = await auth.refreshSession();
    session = refreshed.data.session ?? null;
  }
  return session;
}
