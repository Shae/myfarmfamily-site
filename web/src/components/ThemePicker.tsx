"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QueryState } from "@/components/QueryState";
import { readPreview } from "@/lib/preview";
import { saveTheme } from "@/lib/prefs";
import { THEMES, themeById, type ThemeTokens } from "@/lib/theme";
import { applyTheme } from "@/lib/theme/load";
import { persistVisitorTheme } from "@/lib/visitor-theme";


type Choice = { id: string; title: string; theme: ThemeTokens };

export function ThemePicker({ bare = false }: { bare?: boolean }) {
  const client = useQueryClient();
  const looks = useQuery({ queryKey: ["themes"], queryFn: loadChoices });
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");

  async function pick(choice: Choice) {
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
      void client.invalidateQueries({ queryKey: ["user-prefs"] });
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
                onClick={() => void pick(choice)}
              >
                <span className="inline-block h-8 w-8 rounded-full" style={{ background: choice.theme.bar }} />
                {choice.title}
              </button>
            </li>
          ))}
        </ul>
        {message ? <p className="mb-0 mt-3 text-sm text-muted">{message}</p> : null}
      </article>
    </div>
  );
}

async function loadChoices(): Promise<Choice[]> {
  return THEMES.filter((theme) => theme.id !== "kids").map((theme) => ({
    id: theme.id,
    title: theme.title,
    theme,
  }));
}
