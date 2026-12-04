import { contrast } from "./contrast";
import { THEMES, type ThemeTokens } from "./theme/catalog";

/** Looks the public pages may wear. Every pair below has to clear WCAG AA. */
export function themeIsPublicSafe(theme: ThemeTokens): boolean {
  const pairs: [string, string, number][] = [
    [theme.ink, theme.page, 4.5],
    [theme.ink, theme.card, 4.5],
    [theme.ink, theme.tint, 4.5],
    [theme.hint, theme.page, 4.5],
    [theme.hint, theme.card, 4.5],
    [theme.onCard, theme.card, 4.5],
    [theme.onBar, theme.bar, 4.5],
    [theme.onAccent, theme.accent, 4.5],
    [theme.fabIcon, theme.fab, 4.5],
    [theme.factAccent, theme.factSurface, 4.5],
  ];
  return pairs.every(([fg, bg, min]) => contrast(fg, bg) >= min);
}

export const PUBLIC_THEMES: ThemeTokens[] = THEMES.filter(themeIsPublicSafe);
