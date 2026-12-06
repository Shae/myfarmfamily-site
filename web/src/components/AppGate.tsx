"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { holdAppShell } from "@/lib/app-shell";
import { BrandButton } from "@/components/BrandMark";
import { NavIcon } from "@/components/NavIcon";
import { SelectField } from "@/components/SelectField";
import { Splash } from "@/components/Splash";
import { FreeAccount, storageFallback, type FreeAccountInfo } from "@/components/FreeAccount";
import { LiveFarm } from "@/components/LiveFarm";
import {
  createEmailAccount,
  finishAuthReturn,
  isAuthReturnPath,
  oldEnoughForAccount,
  sendPasswordReset,
  signInWithEmail,
  startGoogleSignIn,
} from "@/lib/auth-account";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { webBlockReason } from "@/lib/gates";
import { allPass, RULES, ruleMet } from "@/lib/password-rules";
import { themeCssVars, type ThemeTokens } from "@/lib/theme";
import { loadAppliedTheme } from "@/lib/theme/load";
import { DRAWER, DRAWER_ACCOUNT, DRAWER_FEEDBACK } from "@/lib/nav";
import { ensureFreshSession } from "@/lib/auth-ready";
import { loadHousehold, loadPlan, loadPowers, loadProfile } from "@/lib/queries";
import { isPhoneSized, readPhoneSignals } from "@/lib/phone";
import {
  previewHousehold,
  previewPlan,
  previewPowers,
  previewProfile,
  readPreview,
  withPreview,
} from "@/lib/preview";
import { PLAY_STORE_URL } from "@/lib/site";
import { getSupabase, readDb, supabaseConfigured } from "@/lib/supabase";
import { applyTextStep, clearTextStep } from "@/lib/device-settings";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

type Phase = "loading" | "login" | "age" | "young" | "reset" | "kid" | "free" | "ready" | "error";

export function AppGate({ children }: { children: React.ReactNode }) {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    applyTextStep();
    return () => clearTextStep();
  }, []);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [kid, setKid] = useState(false);
  const [account, setAccount] = useState<FreeAccountInfo | null>(null);
  const [theme, setTheme] = useState<ThemeTokens | null>(null);
  const path = usePathname() || "";
  const heldRef = useRef(false);
  const held = holdAppShell(heldRef.current, phone, phase);
  if (held) heldRef.current = true;

  useEffect(() => {
    const update = () => setPhone(isPhoneSized(readPhoneSignals()) || readPreview() === "phone");
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (phone !== false) return;
    let cancel = false;
    (async () => {
      const preview = readPreview();
      if (preview && preview !== "phone") {
        const profile = previewProfile(preview);
        const block = webBlockReason(
          profile,
          { ...previewHousehold(preview), can_manage: previewPowers().can_manage === true },
          previewPlan(preview),
        );
        if (!cancel) {
          setName(profile.display_name ?? "");
          setKid(kidSessionRestricted(profile, { can_manage: previewPowers().can_manage === true }));
          if (block === "free") {
            const home = previewHousehold(preview);
            setAccount({
              id: profile.id,
              displayName: profile.display_name ?? "",
              firstName: profile.first_name ?? "",
              lastName: "",
              nickname: profile.nickname ?? "",
              memberNumber: profile.member_number,
              avatarPath: "",
              email: "",
              plan: home.plan,
              effectivePlan: home.effective_plan,
              cloudSync: home.cloud_sync,
              storedLabel: storageFallback(home),
              preview: true,
              token: "",
            });
          }
          setPhase(block ?? "ready");
        }
        return;
      }
      if (!supabaseConfigured()) {
        if (!cancel) {
          setMessage("This build is missing the public Supabase key.");
          setPhase("error");
        }
        return;
      }
      const db = readDb();
      const params = new URLSearchParams(window.location.search);
      const arriving = params.get("code") || params.get("error_description") || params.get("error");
      if (arriving && !isAuthReturnPath(window.location.pathname)) {
        window.location.replace(`/app/auth/callback/${window.location.search}`);
        return;
      }
      const handoff = await finishAuthReturn(db.auth, window.location);
      if (cancel) return;
      if (!handoff.ok) {
        setMessage(handoff.message);
        setPhase("login");
        window.history.replaceState({}, "", "/app/");
        return;
      }
      if (handoff.handled && window.location.pathname.includes("/auth/reset")) {
        window.history.replaceState({}, "", "/app/auth/reset/");
      } else if (handoff.handled) {
        window.location.replace("/app/");
        return;
      }
      const session = await ensureFreshSession(db.auth);
      if (!session?.user?.id) {
        if (!cancel) setPhase("login");
        return;
      }
      try {
        const [profile, household, plan, powers] = await Promise.all([
          loadProfile(session.user.id),
          loadHousehold(),
          loadPlan(),
          loadPowers(),
        ]);
        if (cancel) return;
        const block = webBlockReason(
          profile,
          { ...household, can_manage: powers.can_manage === true },
          plan,
        );
        const shown = profile.display_name || profile.first_name || profile.nickname || "";
        setName(shown);
        setKid(kidSessionRestricted(profile, { can_manage: powers.can_manage === true }));
        if (window.location.pathname.includes("/auth/reset")) {
          setPhase("reset");
          return;
        }
        if (block === "free") {
          setAccount({
            id: profile.id,
            displayName: profile.display_name ?? "",
            firstName: profile.first_name ?? "",
            lastName: profile.last_name ?? "",
            nickname: profile.nickname ?? "",
            memberNumber: profile.member_number,
            avatarPath: profile.avatar_path ?? "",
            email: session.user.email ?? "",
            plan: household.plan || plan.plan || "free",
            effectivePlan: household.effective_plan || plan.plan || "free",
            cloudSync: Boolean(household.cloud_sync),
            storedLabel: storageFallback(household),
            preview: false,
            token: session.access_token ?? "",
          });
        }
        setPhase(block ?? "ready");
      } catch (error) {
        if (!cancel) {
          setMessage(error instanceof Error ? error.message : "Couldn't open your account.");
          setPhase("error");
        }
      }
    })();
    return () => {
      cancel = true;
    };
  }, [phone]);

  useEffect(() => {
    if (phone !== false || (phase !== "ready" && phase !== "free")) return;
    let cancel = false;
    loadAppliedTheme().then((next) => {
      if (!cancel) setTheme(next);
    });
    function onTheme(event: Event) {
      const detail = (event as CustomEvent<ThemeTokens>).detail;
      if (detail) setTheme(detail);
    }
    window.addEventListener("mff-theme", onTheme);
    return () => {
      cancel = true;
      window.removeEventListener("mff-theme", onTheme);
    };
  }, [phone, phase]);

  const shell = (
    <QueryClientProvider client={queryClient}>
      <LiveFarm />
      <div
        className="min-h-screen bg-cream md:grid md:grid-cols-[280px_1fr]"
        data-screen="app"
        data-theme={theme?.id}
        style={theme ? themeCssVars(theme) : undefined}
      >
        <aside className="flex flex-col" style={{ background: "var(--mff-bar)", color: "var(--mff-on-bar)" }}>
          <div className="px-4 py-5">
            <Link href={withPreview("/app/")} className="text-xl font-bold no-underline">
              My Farm Family
            </Link>
            <p className="m-0 mt-1 text-sm opacity-80">{name || "Signed in"}</p>
          </div>
          <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-4" aria-label="Menu" data-screen="drawer">
            {phase === "free" ? (
              <DrawerLink item={{ id: "account", href: "/app/", label: "Account" }} />
            ) : (
              <>
                {DRAWER.filter((item) => item.id !== "plants" || !kid).map((item) => (
                  <DrawerLink key={item.id} item={item} />
                ))}
                <div className="my-2 h-px bg-white/15" />
                {DRAWER_FEEDBACK.map((item) => (
                  <DrawerLink key={item.id} item={item} />
                ))}
                <div className="my-2 h-px bg-white/15" />
                {DRAWER_ACCOUNT.filter((item) => item.id !== "misc" || process.env.NODE_ENV !== "production").map((item) => (
                  <DrawerLink key={item.id} item={item} />
                ))}
              </>
            )}
            <Link href="/" className="mt-3 rounded-xl px-3 py-2 text-sm text-[var(--mff-on-bar)] no-underline">
              Home
            </Link>
            <button
              type="button"
              className="rounded-xl px-3 py-2 text-left text-sm font-bold text-[var(--mff-on-bar)]"
              onClick={() => {
                void signOut();
              }}
            >
              Log out
            </button>
          </nav>
        </aside>
        <div className="mff-container min-w-0 py-6">
          {phase === "free" && account ? <FreeAccount info={account} /> : children}
        </div>
      </div>
    </QueryClientProvider>
  );

  if (held) {
    return (
      <>
        <div hidden={phone === true} aria-hidden={phone === true ? true : undefined}>
          {shell}
        </div>
        {phone === true ? <GetTheApp /> : null}
      </>
    );
  }
  if (phone === false && readPreview() === "splash") {
    return <Splash />;
  }
  if (phone === null || (phone === false && phase === "loading")) {
    return <Splash label="Loading…" />;
  }
  if (phone) return <GetTheApp />;
  if (phase === "login" && path.includes("/sign-up")) return <SignUpScreen />;
  if (phase === "login" && path.includes("/forgot")) return <ForgotScreen />;
  if (phase === "login") return <Login note={message} />;
  if (phase === "reset") return <ResetScreen />;
  if (phase === "young") return <YoungScreen />;
  if (phase === "age") return <AgeScreen onDone={() => { window.location.href = "/app/"; }} onYoung={() => setPhase("young")} />;
  if (phase === "kid") return <KidScreen />;
  if (phase === "error") return <Centered title={message} />;
  return shell;
}

function DrawerLink({ item }: { item: { id: string; href: string; label: string } }) {
  const path = usePathname() || "/";
  const target = item.href.replace(/\/$/, "") || "/";
  const current = path.replace(/\/$/, "") || "/";
  const on = current === target || (target !== "/app" && current.startsWith(target));
  return (
    <Link
      href={withPreview(item.href)}
      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] no-underline ${on ? "bg-white/15 font-bold" : "hover:bg-white/10"}`}
      aria-current={on ? "page" : undefined}
    >
      <NavIcon id={item.id} />
      {item.label}
    </Link>
  );
}

async function signOut() {
  if (readPreview()) {
    window.sessionStorage.removeItem("mff_preview");
    window.location.href = "/";
    return;
  }
  await readDb().auth.signOut();
  window.location.href = "/";
}

function Centered({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-20">
      <h1 className="serif text-3xl text-barn">{title}</h1>
      <p>
        <a href="/">Back to the home page</a>
      </p>
    </div>
  );
}

function GetTheApp() {
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen="get-the-app">
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">Mobile app</p>
      <h1 className="serif text-4xl text-barn">Get the app</h1>
      <p>
        This layout is for a computer. Open the My Farm Family mobile app from Google Play. It still works with no signal.
      </p>
      <p className="flex flex-wrap items-center gap-2">
        <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
        <BrandButton brand="apple" label="App Store coming soon" disabled />
      </p>
      <p>
        <a href="/">Back to the home page</a>
      </p>
    </div>
  );
}

function googleSignIn(setMessage: (message: string) => void) {
  void startGoogleSignIn(getSupabase().auth, window.location.origin).then((result) => {
    if (!result.ok) setMessage(result.message);
  });
}

function Login({ note }: { note: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(note);
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen="login">
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">My Farm Family</p>
      <h1 className="serif text-4xl text-barn">Log in</h1>
      <p>Use the same Google account or email you use in the app.</p>
      {message ? <p className="card">{message}</p> : null}
      <BrandButton brand="google" label="Sign in with Google" onClick={() => googleSignIn(setMessage)} />
      <form
        className="card mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          void signInWithEmail(getSupabase().auth, email, password).then((result) => {
            if (!result.ok) setMessage(result.message);
            else window.location.href = "/app/";
          });
        }}
      >
        <label className="block">
          Email
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" autoComplete="email" />
        </label>
        <label className="mt-3 block">
          Password
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" autoComplete="current-password" />
        </label>
        <button type="submit" className="btn mt-3">Sign in</button>
      </form>
      <p>
        <Link href="/app/forgot/">Forgot password</Link>
        {" · "}
        <Link href="/app/sign-up/">Create an account</Link>
      </p>
      <p>
        <a href="/">Back to the home page</a>
      </p>
    </div>
  );
}

function AgeScreen({ onDone, onYoung }: { onDone: () => void; onYoung: () => void }) {
  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear() - 30));
  const [message, setMessage] = useState("");
  const years = Array.from({ length: 100 }, (_, index) => now.getFullYear() - index);
  return (
    <GateScreen screen="age" title="How old are you?">
      <p>My Farm Family on the web is for people who are 13 or older. Pick a month and a year. The date itself is not saved.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!oldEnoughForAccount(Number(year), Number(month))) {
            onYoung();
            return;
          }
          void getSupabase().rpc("confirm_age_13plus").then(({ error }) => {
            if (error) setMessage(error.message);
            else onDone();
          });
        }}
      >
        <SelectField
          label="Month"
          value={month}
          onChange={setMonth}
          options={Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))}
        />
        <SelectField
          label="Year"
          value={year}
          onChange={setYear}
          options={years.map((value) => ({ value: String(value), label: String(value) }))}
        />
        <button type="submit" className="btn mt-3">Continue</button>
        {message ? <p>{message}</p> : null}
      </form>
    </GateScreen>
  );
}

function YoungScreen() {
  return (
    <GateScreen screen="young" title="Ask a parent">
      <p>Ask a parent. My Farm Family on the web is for people who are 13 or older.</p>
    </GateScreen>
  );
}

function ForgotScreen() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen="forgot">
      <h1 className="serif text-4xl text-barn">Reset your password</h1>
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          void sendPasswordReset(getSupabase().auth, email, window.location.origin).then((result) => {
            setMessage(result.ok ? "Check your email for the reset link." : result.message);
          });
        }}
      >
        <label className="block">
          Email
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <button type="submit" className="btn mt-3">Send reset link</button>
        {message ? <p>{message}</p> : null}
      </form>
      <p><Link href="/app/">Back to log in</Link></p>
    </div>
  );
}

function ResetScreen() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen="reset">
      <h1 className="serif text-4xl text-barn">Choose a new password</h1>
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          if (!allPass(password)) {
            setMessage("Your password doesn’t meet every rule yet.");
            return;
          }
          if (password !== confirm) {
            setMessage("Passwords do not match.");
            return;
          }
          void getSupabase().auth.updateUser({ password }).then(({ error }) => {
            if (error) setMessage(error.message);
            else window.location.href = "/app/";
          });
        }}
      >
        <label className="block">
          New password
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mff-input" autoComplete="new-password" />
        </label>
        <PasswordRules password={password} />
        <label className="mt-3 block">
          Confirm password
          <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mff-input" autoComplete="new-password" />
        </label>
        <button type="submit" className="btn mt-3" disabled={!allPass(password) || password !== confirm}>Save password</button>
        {message ? <p>{message}</p> : null}
      </form>
    </div>
  );
}

function KidScreen() {
  return (
    <GateScreen screen="kid" title="Open the app">
      <p>Not on the web yet. Use the My Farm Family mobile app for now.</p>
    </GateScreen>
  );
}

function SignUpScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen="sign-up">
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">My Farm Family</p>
      <h1 className="serif text-4xl text-barn">Create an account</h1>
      <p>Use Google, or an email and password. Email sign-ups need a confirmation before the account opens.</p>
      {message ? <p className="card">{message}</p> : null}
      <BrandButton brand="google" label="Continue with Google" onClick={() => googleSignIn(setMessage)} />
      <form
        className="card mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!allPass(password)) {
            setMessage("Your password doesn’t meet every rule yet.");
            return;
          }
          if (password !== confirm) {
            setMessage("Passwords do not match.");
            return;
          }
          void createEmailAccount(getSupabase().auth, email, password, window.location.origin).then((result) => {
            if (!result.ok) setMessage(result.message);
            else if (result.confirm) setMessage("Check your email to confirm.");
            else window.location.href = "/app/";
          });
        }}
      >
        <label className="block">
          Email
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mff-input" autoComplete="email" />
        </label>
        <label className="mt-3 block">
          Password
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mff-input" autoComplete="new-password" />
        </label>
        <PasswordRules password={password} />
        <label className="mt-3 block">
          Confirm password
          <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mff-input" autoComplete="new-password" />
        </label>
        <button type="submit" className="btn mt-3" disabled={!allPass(password)}>Create account</button>
      </form>
      <p>
        <Link href="/app/">Already have an account? Log in</Link>
      </p>
    </div>
  );
}

function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="mt-2 text-sm">
      {RULES.map((rule) => (
        <li key={rule.id}>{ruleMet(rule.id, password) ? "✓" : "○"} {rule.label}</li>
      ))}
    </ul>
  );
}

function GateScreen({ screen, title, children }: { screen: string; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen={screen}>
      <h1 className="serif text-4xl text-barn">{title}</h1>
      {children}
      <p>
        <BrandButton brand="play" label="Get it on Google Play" href={PLAY_STORE_URL} />
      </p>
      <p>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            void signOut();
          }}
        >
          Log out
        </button>
      </p>
    </div>
  );
}
