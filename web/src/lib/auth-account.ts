/** Account creation and the 13+ check. Birth date is never sent. */

export const PROFILE_WRITABLE = ["display_name", "first_name", "last_name", "nickname"] as const;

export function oldEnoughForAccount(year: number, month: number, today = new Date()): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return false;
  const nowYear = today.getFullYear();
  const nowMonth = today.getMonth() + 1;
  let age = nowYear - year;
  if (nowMonth <= month) age -= 1;
  return age >= 13;
}

export function authCallbackUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/app/auth/callback/`;
}

export function passwordResetUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/app/auth/reset/`;
}

export function profileNamePatch(input: {
  display_name?: string;
  first_name?: string;
  last_name?: string;
  nickname?: string;
}): Record<string, string> {
  const patch: Record<string, string> = {};
  for (const key of PROFILE_WRITABLE) {
    if (input[key] != null) patch[key] = input[key].trim();
  }
  return patch;
}

type AuthResult = { data: { session: unknown }; error: { message: string } | null };

export type AccountAuth = {
  signUp: (args: {
    email: string;
    password: string;
    options: { emailRedirectTo: string };
  }) => Promise<AuthResult>;
  signInWithPassword: (args: { email: string; password: string }) => Promise<AuthResult>;
  resetPasswordForEmail: (email: string, opts: { redirectTo: string }) => Promise<{ error: { message: string } | null }>;
  signInWithOAuth: (args: {
    provider: "google";
    options: { redirectTo: string; queryParams: { prompt: string } };
  }) => Promise<{ error: { message: string } | null }>;
  updateUser: (args: { password: string }) => Promise<{ error: { message: string } | null }>;
};

export async function createEmailAccount(
  auth: AccountAuth,
  email: string,
  password: string,
  origin: string,
): Promise<{ ok: true; confirm: boolean } | { ok: false; message: string }> {
  const { data, error } = await auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: authCallbackUrl(origin) },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, confirm: !data.session };
}

export async function signInWithEmail(
  auth: AccountAuth,
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function sendPasswordReset(
  auth: AccountAuth,
  email: string,
  origin: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: passwordResetUrl(origin) });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}
