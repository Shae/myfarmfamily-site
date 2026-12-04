import assert from "node:assert/strict";
import test from "node:test";
import {
  authCallbackUrl,
  createEmailAccount,
  finishAuthReturn,
  isAuthReturnPath,
  oldEnoughForAccount,
  passwordResetUrl,
  profileNamePatch,
  PROFILE_WRITABLE,
  sendPasswordReset,
  signInWithEmail,
  startGoogleSignIn,
  type AccountAuth,
} from "./auth-account";

test("thirteen uses month and year and never needs a day", () => {
  const today = new Date(2026, 11, 4);
  assert.equal(oldEnoughForAccount(2013, 11, today), true);
  assert.equal(oldEnoughForAccount(2013, 12, today), false);
  assert.equal(oldEnoughForAccount(2014, 1, today), false);
  assert.equal(oldEnoughForAccount(2013, 0, today), false);
});

test("email sign-up asks for confirmation and does not invent a session", async () => {
  let redirect = "";
  const auth = {
    async signUp(args: { email: string; password: string; options: { emailRedirectTo: string } }) {
      redirect = args.options.emailRedirectTo;
      assert.equal(args.email, "farmer@example.com");
      return { data: { session: null }, error: null };
    },
  } as unknown as AccountAuth;
  const result = await createEmailAccount(auth, "farmer@example.com", "a long passphrase", "https://myfarmfamily.pages.dev");
  assert.deepEqual(result, { ok: true, confirm: true });
  assert.equal(redirect, "https://myfarmfamily.pages.dev/app/auth/callback/");
  assert.equal(passwordResetUrl("https://myfarmfamily.org"), "https://myfarmfamily.org/app/auth/reset/");
  assert.equal(authCallbackUrl("https://myfarmfamily.org/"), "https://myfarmfamily.org/app/auth/callback/");
});

test("password sign-in and reset use the mock and never a live project", async () => {
  const auth = {
    async signInWithPassword() {
      return { data: { session: {} }, error: null };
    },
    async resetPasswordForEmail(_email: string, opts: { redirectTo: string }) {
      assert.match(opts.redirectTo, /\/app\/auth\/reset\/$/);
      return { error: null };
    },
  } as unknown as AccountAuth;
  assert.deepEqual(await signInWithEmail(auth, "farmer@example.com", "secret"), { ok: true });
  assert.deepEqual(await sendPasswordReset(auth, "farmer@example.com", "https://myfarmfamily.org"), { ok: true });
});

test("a saved session is success and the code is not exchanged again", async () => {
  let exchanges = 0;
  const auth = {
    async getSession() {
      return { data: { session: { user: { id: "grainsofyou" } } } };
    },
    async exchangeCodeForSession() {
      exchanges += 1;
      return { error: { message: "PKCE code verifier not found in storage." } };
    },
  };
  const result = await finishAuthReturn(auth, {
    pathname: "/app/auth/callback/",
    search: "?code=already-used",
  });
  assert.deepEqual(result, { ok: true, handled: true });
  assert.equal(exchanges, 0);
  assert.equal(isAuthReturnPath("/app/auth/callback"), true);
  assert.equal(isAuthReturnPath("/"), false);
});

test("a failed second exchange still succeeds when the first one saved the session", async () => {
  let reads = 0;
  const auth = {
    async getSession() {
      reads += 1;
      return { data: { session: reads === 1 ? null : { user: { id: "grainsofyou" } } } };
    },
    async exchangeCodeForSession() {
      return { error: { message: "code challenge already used" } };
    },
  };
  const result = await finishAuthReturn(auth, {
    pathname: "/app/auth/callback/",
    search: "?code=from-google",
  });
  assert.deepEqual(result, { ok: true, handled: true });
});

test("a real sign-in failure keeps the server message", async () => {
  const auth = {
    async getSession() {
      return { data: { session: null } };
    },
    async exchangeCodeForSession() {
      return { error: { message: "Invalid code" } };
    },
  };
  const exchanged = await finishAuthReturn(auth, {
    pathname: "/app/auth/callback/",
    search: "?code=bad",
  });
  assert.deepEqual(exchanged, { ok: false, message: "Invalid code" });
  const described = await finishAuthReturn(auth, {
    pathname: "/app/auth/callback/",
    search: "?error=server_error&error_description=Sign-in%20was%20cancelled",
  });
  assert.deepEqual(described, { ok: false, message: "Sign-in was cancelled" });
});

test("a code on the home page is not exchanged", async () => {
  let exchanges = 0;
  const auth = {
    async getSession() {
      return { data: { session: null } };
    },
    async exchangeCodeForSession() {
      exchanges += 1;
      return { error: null };
    },
  };
  const result = await finishAuthReturn(auth, { pathname: "/", search: "?code=from-google" });
  assert.deepEqual(result, { ok: true, handled: false });
  assert.equal(exchanges, 0);
});

test("Google sign-in names the callback and returns the provider error", async () => {
  let redirect = "";
  const auth = {
    async signInWithOAuth(args: { options: { redirectTo: string } }) {
      redirect = args.options.redirectTo;
      return { error: { message: "Provider is disabled" } };
    },
  } as unknown as AccountAuth;
  const result = await startGoogleSignIn(auth, "https://myfarmfamily.pages.dev/");
  assert.equal(redirect, "https://myfarmfamily.pages.dev/app/auth/callback/");
  assert.deepEqual(result, { ok: false, message: "Provider is disabled" });
});

test("a profile save only sends the columns the guard allows", () => {
  const patch = profileNamePatch({
    display_name: " Shae ",
    first_name: "Shae",
    last_name: "",
    nickname: "S",
  });
  assert.deepEqual(Object.keys(patch).sort(), [...PROFILE_WRITABLE].sort());
  assert.equal(patch.display_name, "Shae");
  assert.equal("plan" in patch, false);
  assert.equal("age_confirmed_at" in patch, false);
  assert.equal("is_staff" in patch, false);
});
