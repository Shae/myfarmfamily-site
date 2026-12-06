import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { accessTokenStale, ensureFreshSession, sessionReady, waitForInitialSession, type AuthSnapshot } from "./auth-ready";

test("place reads wait until a session user id exists", () => {
  assert.equal(sessionReady(undefined, false), false);
  assert.equal(sessionReady(null, false), false);
  assert.equal(sessionReady("user-1", false), true);
  assert.equal(sessionReady(null, true), true);
});

test("an access token at or past expiry is stale", () => {
  const now = Date.parse("2026-12-06T00:00:00Z");
  assert.equal(accessTokenStale(undefined, now), true);
  assert.equal(accessTokenStale(Math.floor(now / 1000) - 10, now), true);
  assert.equal(accessTokenStale(Math.floor(now / 1000) + 60, now), false);
});

test("the first session event is the restored session", async () => {
  const session = { access_token: "live", expires_at: 9_999_999_999, user: { id: "user-1" } };
  const found = await waitForInitialSession(
    {
      onAuthStateChange(callback) {
        queueMicrotask(() => callback("INITIAL_SESSION", session));
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    50,
  );
  assert.equal(found?.user?.id, "user-1");
});

test("a stale session is refreshed before a household read would run", async () => {
  const calls: string[] = [];
  const live: AuthSnapshot = { access_token: "new", expires_at: 9_999_999_999, user: { id: "user-1" } };
  const session = await ensureFreshSession(
    {
      async getSession() {
        calls.push("get");
        return { data: { session: { access_token: "old", expires_at: 1, user: { id: "user-1" } } } };
      },
      async refreshSession() {
        calls.push("refresh");
        return { data: { session: live } };
      },
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    Date.now(),
  );
  assert.deepEqual(calls, ["get", "refresh"]);
  assert.equal(session?.access_token, "new");
});

test("Places wait for the session the way other reads do", () => {
  const source = readFileSync(new URL("../components/PlacesView.tsx", import.meta.url), "utf8");
  const gate = readFileSync(new URL("./queries.ts", import.meta.url), "utf8");
  assert.match(source, /sessionReady\(me\.data/);
  assert.match(source, /enabled: ready/);
  assert.match(gate, /ensureFreshSession/);
});
