"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrandButton } from "@/components/BrandMark";
import { NavIcon } from "@/components/NavIcon";
import { Splash } from "@/components/Splash";
import { webBlockReason } from "@/lib/gates";
import { themeCssVars, type ThemeTokens } from "@/lib/theme";
import { loadAppliedTheme } from "@/lib/theme/load";
import { DRAWER, DRAWER_ACCOUNT, DRAWER_FEEDBACK } from "@/lib/nav";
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
import { readDb, supabaseConfigured } from "@/lib/supabase";
import { applyTextStep, clearTextStep } from "@/lib/device-settings";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

type Phase = "loading" | "login" | "age" | "kid" | "free" | "ready" | "error";

export function AppGate({ children }: { children: React.ReactNode }) {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    applyTextStep();
    return () => clearTextStep();
  }, []);
  const [phase, setPhase] = useState<Phase>("loading");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [theme, setTheme] = useState<ThemeTokens | null>(null);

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
      const oauthError = params.get("error_description") || params.get("error");
      if (oauthError) {
        if (!cancel) {
          setMessage("Google sign-in didn't finish. Try again in a moment.");
          setPhase("login");
          window.history.replaceState({}, "", "/app/");
        }
        return;
      }
      const code = params.get("code");
      if (code && window.location.pathname.includes("/auth/callback")) {
        const exchanged = await db.auth.exchangeCodeForSession(code);
        if (exchanged.error) {
          if (!cancel) {
            setMessage("Google sign-in didn't finish. The redirect URL in Supabase has to allow this site.");
            setPhase("login");
          }
          return;
        }
        window.history.replaceState({}, "", "/app/");
      }
      const { data } = await db.auth.getSession();
      if (!data.session) {
        if (!cancel) setPhase("login");
        return;
      }
      try {
        const [profile, household, plan, powers] = await Promise.all([
          loadProfile(data.session.user.id),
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
        setName(profile.display_name || profile.first_name || profile.nickname || "");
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
    if (phone !== false || phase !== "ready") return;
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

  if (phone === false && readPreview() === "splash") {
    return <Splash />;
  }
  if (phone === null || (phone === false && phase === "loading")) {
    return <Splash label="Loading…" />;
  }
  if (phone) return <GetTheApp />;
  if (phase === "login") return <Login note={message} />;
  if (phase === "age") return <AgeScreen />;
  if (phase === "kid") return <KidScreen />;
  if (phase === "free") return <FreeScreen />;
  if (phase === "error") return <Centered title={message} />;

  return (
    <QueryClientProvider client={queryClient}>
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
            {DRAWER.map((item) => (
              <DrawerLink key={item.id} item={item} />
            ))}
            <div className="my-2 h-px bg-white/15" />
            {DRAWER_FEEDBACK.map((item) => (
              <DrawerLink key={item.id} item={item} />
            ))}
            <div className="my-2 h-px bg-white/15" />
            {DRAWER_ACCOUNT.map((item) => (
              <DrawerLink key={item.id} item={item} />
            ))}
            <button
              type="button"
              className="mt-3 rounded-xl px-3 py-2 text-left text-sm text-[#fafafa]"
              onClick={() => {
                void signOut();
              }}
            >
              Sign out
            </button>
          </nav>
        </aside>
        <div className="min-w-0 px-5 py-6 md:px-8">{children}</div>
      </div>
    </QueryClientProvider>
  );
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
  window.location.href = "/app/";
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
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">On your phone</p>
      <h1 className="serif text-4xl text-barn">Get the app</h1>
      <p>
        This layout is for a computer. On a phone, open My Farm Family from Google Play. It still works with no signal.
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

function Login({ note }: { note: string }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-16" data-screen="login">
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">My Farm Family</p>
      <h1 className="serif text-4xl text-barn">Log in</h1>
      <p>Use the same Google account. On a computer you can see your farm, and logging care stays off until the phone check is done.</p>
      {note ? <p className="card">{note}</p> : null}
      <BrandButton
        brand="google"
        label="Sign in with Google"
        onClick={() => {
          void readDb().auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: `${window.location.origin}/app/auth/callback/`,
              queryParams: { prompt: "select_account" },
            },
          });
        }}
      />
      <p className="text-sm text-muted">
        Web access needs a Cloud plan or higher. Free-plan records stay on the phone.
      </p>
      <p>
        <a href="/">Back to the home page</a>
      </p>
    </div>
  );
}

function AgeScreen() {
  return (
    <GateScreen screen="age" title="Confirm your age in the app">
      <p>
        My Farm Family on the web is for people who are 13 or older. The website doesn&apos;t change your
        account, so the age check happens in the app. Open My Farm Family on your phone, confirm your age,
        then come back and sign in.
      </p>
    </GateScreen>
  );
}

function KidScreen() {
  return (
    <GateScreen screen="kid" title="Open the app">
      <p>This account uses the phone app.</p>
    </GateScreen>
  );
}

function FreeScreen() {
  return (
    <GateScreen screen="free" title="The website needs Cloud or higher">
      <p>
        The website shows the copy of your farm that syncs to your account. On the Free plan, that copy
        isn&apos;t kept on the server, so there isn&apos;t a farm here to open. Your animals are still on
        your phone.
      </p>
      <p>Upgrade to Cloud, Plus, Family, or Business in the app. After the phone syncs, they&apos;ll show up here.</p>
    </GateScreen>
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
          Sign out
        </button>
      </p>
    </div>
  );
}
