import { THEMES, themeById, type ThemeTokens } from "./catalog";
import { lookUnlocked } from "./unlock";

/** strings_settings.xml theme_in_use / themes_* */
export const THEME_IN_USE = "In use";
export const THEMES_USE_SYSTEM = "Use System Color";
export const THEMES_SYSTEM_PICK = "Jungle, Dark, or Metal. All free.";
export const THEMES_SYSTEM_SHEET_TITLE = "System colors";
export const THEMES_SYSTEM_SHEET_BODY = "Built-in looks. All free.";
export const LOOK_STORE_PATH = "/app/section/store/";
export const LOOK_LOCKED_COPY = "This look is locked. Unlock it in Store.";

/** ThemeCatalog.SYSTEM_IDS. Paid looks live in Store, not on Themes. */
export const SYSTEM_THEME_IDS = [
  "jungle",
  "clean_forest",
  "clean_barn",
  "clean_lake",
  "clean_plum",
  "clean_slate",
  "clean_navy",
  "clean_moss",
  "dark",
  "metal",
] as const;

export type SystemThemeId = (typeof SYSTEM_THEME_IDS)[number];

/** SystemThemeSheet swatches: farmBar, farmPage, farmCard, farmFabBackground, farmAccent, farmInk. */
export const SYSTEM_SWATCH_KEYS = ["bar", "page", "card", "fab", "accent", "ink"] as const;

export type LookPickAction = "apply" | "store" | "noop";

export function isSystemThemeId(id: string | null | undefined): id is SystemThemeId {
  return (SYSTEM_THEME_IDS as readonly string[]).includes((id ?? "").trim());
}

/** ThemeCatalog.systemThemes() */
export function systemThemes(): ThemeTokens[] {
  const byId = new Map(THEMES.map((theme) => [theme.id, theme]));
  return SYSTEM_THEME_IDS.flatMap((id) => {
    const theme = byId.get(id);
    return theme ? [theme] : [];
  });
}

/** ThemesFragment.paintSystemRow */
export function systemRowCaption(appliedId: string | null | undefined): string {
  const id = (appliedId ?? "").trim();
  if (!isSystemThemeId(id)) return THEMES_SYSTEM_PICK;
  return `Now using ${themeById(id).title}`;
}

export function lookNameWithInUse(name: string, id: string, appliedId: string | null | undefined): string {
  return id === (appliedId ?? "").trim() ? `${name} · ${THEME_IN_USE}` : name;
}

/**
 * Pick a catalog look. Unlocked looks apply. Locked looks never save; they go to Store.
 * Already-applied looks are a no-op (ThemesFragment.apply).
 */
export function pickLook(input: {
  themeId: string;
  appliedId: string | null | undefined;
  free: boolean;
  productIds: readonly string[];
  plan: string;
}): LookPickAction {
  const themeId = input.themeId.trim();
  if (!themeId) return "noop";
  if (themeId === (input.appliedId ?? "").trim()) return "noop";
  if (!lookUnlocked(themeId, input.free, { productIds: input.productIds, plan: input.plan })) return "store";
  return "apply";
}
