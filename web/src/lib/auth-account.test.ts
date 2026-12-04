import assert from "node:assert/strict";
import test from "node:test";
import {
  authCallbackUrl,
  createEmailAccount,
  oldEnoughForAccount,
  passwordResetUrl,
  profileNamePatch,
  PROFILE_WRITABLE,
  sendPasswordReset,
  signInWithEmail,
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
