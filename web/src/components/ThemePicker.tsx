"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { QueryState } from "@/components/QueryState";
import { readPreview, withPreview } from "@/lib/preview";
import { saveTheme } from "@/lib/prefs";
import { loadPlan } from "@/lib/queries";
import { loadStoreWallet } from "@/lib/store-wallet";
import { THEMES, themeById, type ThemeTokens } from "@/lib/theme";
import { applyTheme, loadAppliedTheme } from "@/lib/theme/load";
import { lookUnlocked } from "@/lib/theme/unlock";
import { persistVisitorTheme } from "@/lib/visitor-theme";
import { readDb } from "@/lib/supabase";
import { readSeeds, tokensFromSeeds } from "@/lib/theme/seeds";

type Choice = { id: string; title: string; theme: ThemeTokens; free: boolean };

export function ThemePicker({ bare = false }: { bare?: boolean }) {
  const router = useRouter();
  const looks = useQuery({ queryKey: ["themes"], queryFn: loadChoices });
  const applied = useQuery({ queryKey: ["applied-theme"], queryFn: () => loadAppliedTheme() });
  const wallet = useQuery({ queryKey: ["store-wallet"], queryFn: loadStoreWallet });
  const plan = useQuery({ queryKey: ["plan-status"], queryFn: loadPlan });
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");
  const currentId = applied.data?.id ?? "";

  function unlocked(choice: Choice): boolean {
    if (choice.id === currentId) return true;
    return lookUnlocked(choice.id, choice.free, {
      productIds: wallet.data?.productIds ?? [],
      plan: plan.data?.plan ?? "",
    });
  }

  async function pick(choice: Choice) {
    if (!unlocked(choice)) {
      if (!plan.isFetched || !wallet.isFetched) return;
      router.push(withPreview("/app/section/store/"));
      return;
    }
    setPending(choice.id);
    setMessage("");
    try {
      if (!readPreview()) {
        const saved = await saveTheme(choice.id);
        const theme = saved.themeId.startsWith("custom:") ? choice.theme : themeById(saved.themeId);
        applyTheme(saved.themeId.startsWith("custom:") ? { ...theme, id: saved.themeId } : theme);
        persistVisitorTheme(saved.themeId);
      } else {
        applyTheme(choice.theme);
        persistVisitorTheme(choice.id);
      }
      setMessage(choice.title);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't save that look.");
    } finally {
      setPending("");
    }
  }

  return (
    <div data-screen={bare ? undefined : "settings"}>
      {bare ? null : <h1 className="mt-0 text-3xl font-bold text-ink">Settings</h1>}
      <article className="card">
        <h2 className="mt-0 text-lg">Look</h2>
        <QueryState query={looks} label="looks" />
        <ul className="m-0 grid list-none gap-2 p-0">
          {(looks.data ?? []).map((choice) => (
            <li key={choice.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left"
                style={{ borderColor: choice.theme.stroke, background: choice.theme.card, color: choice.theme.ink }}
                disabled={pending === choice.id}
                aria-current={choice.id === currentId ? "true" : undefined}
                onClick={() => void pick(choice)}
              >
                <span className="inline-block h-8 w-8 rounded-full" style={{ background: choice.theme.bar }} />
                <span className="min-w-0 flex-1">
                  {choice.title}
                  {choice.id === currentId ? <span className="text-sm"> · In use</span> : null}
                </span>
                {unlocked(choice) ? null : <LockMark />}
              </button>
            </li>
          ))}
        </ul>
        {message ? <p className="mb-0 mt-3 text-sm text-muted">{message}</p> : null}
      </article>
    </div>
  );
}

function LockMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-label="Locked">
      <path fill="currentColor" d="M12,17a2,2 0 1 0 0-4 2 2 0 0 0 0,4zM18,8h-1V6a5,5 0 0 0-10,0v2H6a2,2 0 0 0-2,2v10a2,2 0 0 0 2,2h12a2,2 0 0 0 2-2V10a2,2 0 0 0-2-2zM9,6a3,3 0 0 1 6,0v2H9z" />
    </svg>
  );
}

async function loadChoices(): Promise<Choice[]> {
  const catalog = THEMES.filter((theme) => theme.id !== "kids").map((theme) => ({
    id: theme.id,
    title: theme.title,
    theme,
    free: theme.free,
  }));
  if (readPreview()) return catalog;
  const { data, error } = await readDb().from("user_custom_themes").select("id,name,seeds").is("deleted_at", null).limit(40);
  if (error || !Array.isArray(data)) return catalog;
  const custom = data.flatMap((row) => {
    const item = row as { id?: string; name?: string; seeds?: unknown };
    const seeds = readSeeds(item.seeds);
    if (!item.id || !seeds) return [];
    const id = `custom:${item.id}`;
    return [{ id, title: item.name || "Custom", theme: tokensFromSeeds(id, item.name || "Custom", seeds), free: true }];
  });
  const current = await loadAppliedTheme().catch(() => null);
  void current;
  return [...catalog, ...custom];
}
