import { readPreview } from "../preview";
import { loadUserPrefs } from "../prefs";
import { readDb } from "../supabase";
import { chooseTheme, themeById, themeCssVars, type ThemeTokens } from "./index";
import { readSeeds, tokensFromSeeds } from "./seeds";
import { readVisitorThemeId } from "../visitor-theme";

/** The person's selected look, or Jungle when none is stored. */
export async function loadAppliedTheme(): Promise<ThemeTokens> {
  if (typeof window !== "undefined" && readPreview()) {
    const requested = new URLSearchParams(window.location.search).get("theme");
    return themeById(chooseTheme({ themeId: requested }).id);
  }
  const visitor = readVisitorThemeId();
  try {
    const prefs = await loadUserPrefs();
    const choice = chooseTheme({ themeId: prefs.themeId });
    if (choice.source === "saved") {
      if (choice.id.startsWith("custom:")) {
        const custom = await loadCustomTheme(choice.id.slice("custom:".length));
        if (custom) return custom;
      } else {
        return themeById(choice.id);
      }
    }
  } catch {
    /* signed out, or the account has no look yet */
  }
  return themeById(visitor ?? chooseTheme({}).id);
}

async function loadCustomTheme(id: string): Promise<ThemeTokens | null> {
  const { data, error } = await readDb()
    .from("user_custom_themes")
    .select("id,name,seeds,updated_at,deleted_at")
    .eq("id", id)
    .is("deleted_at", null)
    .limit(1);
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : null) as { name?: string; seeds?: unknown } | null;
  if (!row) return null;
  const seeds = readSeeds(row.seeds);
  if (!seeds) return null;
  return tokensFromSeeds(`custom:${id}`, row.name || "Custom", seeds);
}

export function applyTheme(theme: ThemeTokens): void {
  if (typeof document === "undefined") return;
  const root = document.querySelector<HTMLElement>("[data-screen='app']") ?? document.documentElement;
  root.dataset.theme = theme.id;
  for (const [name, value] of Object.entries(themeCssVars(theme))) root.style.setProperty(name, value);
  window.dispatchEvent(new CustomEvent("mff-theme", { detail: theme }));
}
