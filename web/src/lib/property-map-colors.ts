/** Named map colors stored as tokens; CSS is always theme tokens or color-mix. */

export const MAP_COLOR_AUTO = "";
export const MAP_COLOR_ACCENT = "accent";
export const MAP_COLOR_MARK = "mark";
export const MAP_COLOR_LEAF = "leaf";
export const MAP_COLOR_HIGHLIGHT = "highlight";
export const MAP_COLOR_WARN = "warn";
export const MAP_COLOR_MOSS = "moss";

export const MAP_HUES = [
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "purple",
  "magenta",
  "pink",
  "brown",
] as const;

export const MAP_NEUTRALS = ["white", "gray", "black"] as const;

const LEGACY: Record<string, string> = {
  accent_leaf: "leaf",
  mark_moss: "moss",
  accent_mark: "mark",
  mark_leaf: "leaf",
  highlight_warn: "warn",
  warn_moss: "moss",
};

const CSS: Record<string, string> = {
  accent: "var(--mff-accent)",
  mark: "var(--mff-mark)",
  leaf: "var(--mff-leaf)",
  highlight: "var(--mff-accent)",
  warn: "var(--mff-warn)",
  moss: "var(--mff-moss)",
  red: "color-mix(in srgb, var(--mff-danger) 85%, var(--mff-accent))",
  orange: "color-mix(in srgb, var(--mff-warn) 80%, var(--mff-accent))",
  amber: "color-mix(in srgb, var(--mff-accent) 70%, var(--mff-warn))",
  yellow: "color-mix(in srgb, var(--mff-accent) 85%, var(--mff-card))",
  lime: "color-mix(in srgb, var(--mff-leaf) 55%, var(--mff-accent))",
  green: "var(--mff-leaf)",
  teal: "color-mix(in srgb, var(--mff-leaf) 70%, var(--mff-mark))",
  cyan: "color-mix(in srgb, var(--mff-leaf) 45%, var(--mff-card))",
  sky: "color-mix(in srgb, var(--mff-mark) 40%, var(--mff-card))",
  blue: "color-mix(in srgb, var(--mff-mark) 75%, var(--mff-ink))",
  indigo: "color-mix(in srgb, var(--mff-mark) 60%, var(--mff-ink))",
  purple: "color-mix(in srgb, var(--mff-warn) 40%, var(--mff-mark))",
  magenta: "color-mix(in srgb, var(--mff-danger) 55%, var(--mff-mark))",
  pink: "color-mix(in srgb, var(--mff-danger) 45%, var(--mff-card))",
  brown: "color-mix(in srgb, var(--mff-warn) 65%, var(--mff-ink))",
  white: "var(--mff-card)",
  gray: "var(--mff-hint)",
  black: "var(--mff-ink)",
};

export function normalizeMapColor(raw: string | null | undefined): string {
  const text = (raw ?? "").trim().toLowerCase();
  if (!text) return MAP_COLOR_AUTO;
  const shaded = /^([a-z_]+)_s[0-9]$/.exec(text);
  const base = shaded ? shaded[1] : text;
  if (LEGACY[base]) return LEGACY[base];
  if (CSS[base]) return base;
  return MAP_COLOR_AUTO;
}

export function mapColorCss(raw: string | null | undefined): string {
  const token = normalizeMapColor(raw);
  if (!token) return "var(--mff-accent)";
  return CSS[token] ?? "var(--mff-accent)";
}

export function mapColorOptions(): { value: string; label: string }[] {
  const named = [
    MAP_COLOR_AUTO,
    MAP_COLOR_ACCENT,
    MAP_COLOR_MARK,
    MAP_COLOR_LEAF,
    MAP_COLOR_HIGHLIGHT,
    MAP_COLOR_WARN,
    MAP_COLOR_MOSS,
    ...MAP_HUES,
    ...MAP_NEUTRALS,
  ];
  return named.map((value) => ({
    value,
    label: value ? value.replaceAll("_", " ") : "Automatic",
  }));
}
