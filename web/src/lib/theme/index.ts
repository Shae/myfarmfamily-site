import { DEFAULT_THEME_ID, themeById, type ThemeTokens } from "./catalog";

export { DEFAULT_THEME_ID, THEMES, themeById } from "./catalog";
export type { ThemeTokens } from "./catalog";

/** CSS variables screens use. A new theme fills the same names. */
const VAR_NAMES = {
  page: "--mff-page",
  card: "--mff-card",
  onCard: "--mff-on-card",
  ink: "--mff-ink",
  hint: "--mff-hint",
  bar: "--mff-bar",
  onBar: "--mff-on-bar",
  mark: "--mff-mark",
  accent: "--mff-accent",
  onAccent: "--mff-on-accent",
  leaf: "--mff-leaf",
  moss: "--mff-moss",
  stroke: "--mff-stroke",
  splash: "--mff-splash",
  fab: "--mff-fab",
  fabIcon: "--mff-fab-icon",
  track: "--mff-track",
  danger: "--mff-danger",
  warn: "--mff-warn",
  tint: "--mff-tint",
  sheet: "--mff-sheet",
  sheetHint: "--mff-sheet-hint",
  sheetLine: "--mff-sheet-line",
  sheetOn: "--mff-sheet-on",
  factSurface: "--mff-fact-surface",
  factStroke: "--mff-fact-stroke",
  factAccent: "--mff-fact-accent",
} as const satisfies Record<Exclude<keyof ThemeTokens, "id" | "title" | "free" | "sheetLight">, string>;

export function themeCssVars(theme: ThemeTokens): Record<string, string> {
  const style: Record<string, string> = {};
  for (const key of Object.keys(VAR_NAMES) as (keyof typeof VAR_NAMES)[]) {
    style[VAR_NAMES[key]] = theme[key];
  }
  return style;
}

export type ThemeChoice = {
  id: string;
  source: "default" | "saved";
};

/**
 * The phone keeps the chosen look in SharedPreferences (`ThemeStore` / ProfilePrefs),
 * not in `profiles`. `user_key_themes.theme_id` is the look pinned to a family-key
 * contract. `user_custom_themes` stores custom palette seeds, not which look is on.
 * Neither is the signed-in person's selected theme, so those rows are ignored.
 * A saved id is used only when one is actually stored for the person.
 */
export function chooseTheme(input: {
  profileThemeId?: string | null;
  keyThemeIds?: string[];
  customThemeIds?: string[];
}): ThemeChoice {
  const saved = input.profileThemeId?.trim() ?? "";
  if (saved && themeById(saved).id === saved) {
    return { id: saved, source: "saved" };
  }
  // Key-contract themes and custom palettes are not the person's selected look.
  void input.keyThemeIds;
  void input.customThemeIds;
  return { id: DEFAULT_THEME_ID, source: "default" };
}
