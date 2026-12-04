import { readPreview } from "../preview";
import { readDb } from "../supabase";
import { chooseTheme, themeById, type ThemeTokens } from "./index";

/** Jungle, unless a selected theme id is actually stored for this person. */
export async function loadAppliedTheme(): Promise<ThemeTokens> {
  if (typeof window !== "undefined" && readPreview()) {
    const requested = new URLSearchParams(window.location.search).get("theme");
    return themeById(chooseTheme({ profileThemeId: requested }).id);
  }
  let keyThemeIds: string[] = [];
  let customThemeIds: string[] = [];
  try {
    const db = readDb();
    const [keys, custom] = await Promise.all([
      db.from("user_key_themes").select("theme_id").limit(20),
      db.from("user_custom_themes").select("id").is("deleted_at", null).limit(20),
    ]);
    if (!keys.error) {
      keyThemeIds = (keys.data ?? []).map((row) => String((row as { theme_id?: string }).theme_id ?? ""));
    }
    if (!custom.error) {
      customThemeIds = (custom.data ?? []).map((row) => String((row as { id?: string }).id ?? ""));
    }
  } catch {
    /* The selected look is not on the server. Stay on Jungle. */
  }
  return themeById(chooseTheme({ keyThemeIds, customThemeIds }).id);
}
