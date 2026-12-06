import type { ThemeTokens } from "./catalog";

/** Six seeds from user_custom_themes.seeds, expanded the way SeedPalette.toDraft does. */
export type ThemeSeeds = {
  background: string;
  cards: string;
  bar: string;
  primary: string;
  accent: string;
  text: string;
};

export const STEP_MAIN = 0;
export const STEP_BACKGROUND = 1;
export const STEP_CARDS = 2;
export const STEP_PRIMARY = 3;
export const STEP_ACCENT = 4;
export const STEP_TEXT = 5;

export const SEED_STEPS = [
  { key: "bar", name: "Main", hint: "Top bar, bottom navigation, status bar, and splash" },
  { key: "background", name: "Background", hint: "The page" },
  { key: "cards", name: "Cards", hint: "Cards and list rows" },
  { key: "primary", name: "Primary", hint: "Buttons, chips, FAB, selected segment and list-row icons" },
  { key: "accent", name: "Accent", hint: "Back arrows, the ⋮ menu, chevrons, switches, progress bars and links" },
  { key: "text", name: "Text", hint: "All text (the pick is used only where it stays readable)" },
] as const;

export const CUSTOM_COLOR_PRESETS = ["#0D3B2E", "#6B2B1F", "#D4A054", "#4A90D9", "#4A5158", "#F4EFE2", "#121212", "#FFFFFF"] as const;

const NEAR_WHITE = 0xfafafa;
const NEAR_BLACK = 0x121212;
const WHITE = 0xffffff;
const LEAF_LIGHT = 0x2e7d32;
const LEAF_DARK = 0x7a9e86;
const WARN_LIGHT = 0xb15a14;
const WARN_DARK = 0xf0a04a;
const DANGER_LIGHT = 0xb71c1c;
const DANGER_DARK = 0xf07878;

function parseHex(raw: string): number | null {
  let text = raw.trim();
  if (text.startsWith("#")) text = text.slice(1);
  if (text.length === 3) text = text.split("").map((ch) => ch + ch).join("");
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(text)) return null;
  const value = Number.parseInt(text.slice(0, 6), 16);
  return Number.isFinite(value) ? value : null;
}

function hex(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, "0")}`;
}

/** Stored seed hex matches ThemeDraft.hex: #RRGGBB. */
export function seedHex(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, "0").toUpperCase()}`;
}

function channel(color: number, shift: number): number {
  return (color >> shift) & 0xff;
}

export function mix(base: number, overlay: number, amount: number): number {
  const t = Math.max(0, Math.min(1, amount));
  const blend = (shift: number) => Math.round(channel(base, shift) + (channel(overlay, shift) - channel(base, shift)) * t);
  return (blend(16) << 16) | (blend(8) << 8) | blend(0);
}

function linearize(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(color: number): number {
  return 0.2126 * linearize(channel(color, 16)) + 0.7152 * linearize(channel(color, 8)) + 0.0722 * linearize(channel(color, 0));
}

export function contrastRatio(a: number, b: number): number {
  const left = luminance(a);
  const right = luminance(b);
  const lighter = Math.max(left, right);
  const darker = Math.min(left, right);
  return (lighter + 0.05) / (darker + 0.05);
}

export function onFill(fill: number): number {
  return contrastRatio(NEAR_WHITE, fill) >= contrastRatio(NEAR_BLACK, fill) ? NEAR_WHITE : NEAR_BLACK;
}

/** Readable.on: keep preferred when it reads on the fill, else near-black or near-white. */
export function readableOn(bg: number, preferred: number): number {
  if (contrastRatio(composite(preferred, 1, bg), bg) >= 4.5) return preferred;
  return onFill(bg);
}

function ensureContrast(color: number, surface: number, minRatio: number): number {
  if (contrastRatio(color, surface) >= minRatio) return color;
  let best = color;
  let bestC = contrastRatio(color, surface);
  for (const target of [NEAR_BLACK, NEAR_WHITE, 0x000000, 0xffffff]) {
    let cur = color;
    for (let i = 0; i < 40; i += 1) {
      cur = mix(cur, target, 0.07);
      const score = contrastRatio(cur, surface);
      if (score > bestC) {
        best = cur;
        bestC = score;
      }
      if (score >= minRatio) return cur;
    }
  }
  return best;
}

export function ensureWhiteFill(fill: number): number {
  if (contrastRatio(WHITE, fill) >= 4.5) return fill;
  let best = fill;
  let bestC = contrastRatio(WHITE, fill);
  for (const target of [NEAR_BLACK, 0x000000]) {
    let cur = fill;
    for (let i = 0; i < 40; i += 1) {
      cur = mix(cur, target, 0.07);
      const score = contrastRatio(WHITE, cur);
      if (score > bestC) {
        best = cur;
        bestC = score;
      }
      if (score >= 4.5) return cur;
    }
  }
  return best;
}

function composite(fg: number, alpha: number, bg: number): number {
  return mix(bg, fg, alpha);
}

export function deriveSheet(page: number, card: number, bar: number): number {
  let sheet = mix(mix(card, page, 0.3), bar, 0.05);
  if (contrastRatio(sheet, page) < 1.15) sheet = mix(sheet, card, 0.35);
  return sheet;
}

export function seedAt(seeds: ThemeSeeds, step: number): string {
  if (step === STEP_BACKGROUND) return seeds.background;
  if (step === STEP_CARDS) return seeds.cards;
  if (step === STEP_PRIMARY) return seeds.primary;
  if (step === STEP_ACCENT) return seeds.accent;
  if (step === STEP_TEXT) return seeds.text;
  return seeds.bar;
}

export function withSeed(seeds: ThemeSeeds, step: number, color: string): ThemeSeeds {
  const next = parseHex(color);
  const hexed = next == null ? color : seedHex(next);
  if (step === STEP_BACKGROUND) return { ...seeds, background: hexed };
  if (step === STEP_CARDS) return { ...seeds, cards: hexed };
  if (step === STEP_PRIMARY) return { ...seeds, primary: hexed };
  if (step === STEP_ACCENT) return { ...seeds, accent: hexed };
  if (step === STEP_TEXT) return { ...seeds, text: hexed };
  return { ...seeds, bar: hexed };
}

export function seedsFromTokens(theme: { page: string; card: string; bar: string; fab: string; accent: string; ink: string }): ThemeSeeds {
  return {
    background: seedHex(parseHex(theme.page) ?? 0),
    cards: seedHex(parseHex(theme.card) ?? 0),
    bar: seedHex(parseHex(theme.bar) ?? 0),
    primary: seedHex(parseHex(theme.fab) ?? 0),
    accent: seedHex(parseHex(theme.accent) ?? 0),
    text: seedHex(parseHex(theme.ink) ?? 0),
  };
}

export function clipName(name: string | null | undefined): string {
  let trimmed = (name ?? "").trim();
  if (trimmed.length > 24) trimmed = trimmed.slice(0, 24).trim();
  return trimmed;
}

export function nextDefaultName(existing: readonly string[]): string {
  let n = existing.length + 1;
  let name = `My colors ${n}`;
  const taken = new Set(existing.map((item) => item.toLowerCase()));
  while (taken.has(name.toLowerCase())) {
    n += 1;
    name = `My colors ${n}`;
  }
  return name;
}

export function seedsJson(seeds: ThemeSeeds): Record<string, string> {
  return {
    bar: seeds.bar,
    background: seeds.background,
    cards: seeds.cards,
    primary: seeds.primary,
    accent: seeds.accent,
    text: seeds.text,
  };
}

export function hardToRead(seeds: ThemeSeeds): boolean {
  const background = parseHex(seeds.background) ?? 0;
  const cards = parseHex(seeds.cards) ?? 0;
  const bar = parseHex(seeds.bar) ?? 0;
  const primary = parseHex(seeds.primary) ?? 0;
  const text = parseHex(seeds.text) ?? 0;
  const ink = readableOn(cards, text);
  const hint = ink;
  const sheet = deriveSheet(background, cards, bar);
  const fab = ensureWhiteFill(primary);
  return (
    contrastRatio(ink, cards) < 4.5 ||
    contrastRatio(ink, background) < 4.5 ||
    contrastRatio(ink, sheet) < 4.5 ||
    contrastRatio(hint, cards) < 4.5 ||
    contrastRatio(hint, background) < 4.5 ||
    contrastRatio(hint, sheet) < 4.5 ||
    contrastRatio(WHITE, fab) < 4.5
  );
}

export function parseSeedColor(raw: string): number | null {
  return parseHex(raw);
}

export function readSeeds(raw: unknown): ThemeSeeds | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const background = parseHex(String(obj.background ?? ""));
  const cards = parseHex(String(obj.cards ?? ""));
  const bar = parseHex(String(obj.bar ?? obj.main ?? ""));
  let primary = parseHex(String(obj.primary ?? ""));
  let accent = parseHex(String(obj.accent ?? ""));
  const text = parseHex(String(obj.text ?? ""));
  if (primary == null) {
    primary = accent;
    accent = parseHex(String(obj.highlight ?? ""));
  }
  if (background == null || cards == null || bar == null || primary == null || accent == null || text == null) return null;
  return {
    background: seedHex(background),
    cards: seedHex(cards),
    bar: seedHex(bar),
    primary: seedHex(primary),
    accent: seedHex(accent),
    text: seedHex(text),
  };
}

export function tokensFromSeeds(id: string, title: string, seeds: ThemeSeeds): ThemeTokens {
  const background = parseHex(seeds.background) ?? 0;
  const cards = parseHex(seeds.cards) ?? 0;
  const bar = parseHex(seeds.bar) ?? 0;
  const primary = parseHex(seeds.primary) ?? 0;
  const accent = parseHex(seeds.accent) ?? 0;
  const text = parseHex(seeds.text) ?? 0;
  const preferred = readableOn(cards, text);
  const hint = composite(preferred, 0.72, cards);
  const stroke = composite(text, 0.2, cards);
  const onBar = onFill(bar);
  const onAccent = onFill(accent);
  const onCard = onFill(cards);
  const fab = ensureWhiteFill(primary);
  const moss = mix(accent, text, 0.18);
  const toward = onFill(cards) === NEAR_WHITE ? background : cards;
  const tint = mix(fab, toward, 0.85);
  const track = mix(accent, cards, 0.85);
  const lightCard = luminance(cards) > 0.45;
  const leaf = ensureContrast(lightCard ? LEAF_LIGHT : LEAF_DARK, cards, 3);
  const warn = ensureContrast(lightCard ? WARN_LIGHT : WARN_DARK, cards, 4.5);
  const danger = ensureContrast(lightCard ? DANGER_LIGHT : DANGER_DARK, cards, 4.5);
  const sheet = deriveSheet(background, cards, bar);
  const sheetOn = ensureContrast(preferred, sheet, 4.5);
  const sheetHint = ensureContrast(hint, sheet, 4.5);
  const sheetLine = ensureContrast(stroke, sheet, 3);
  const factSurface = mix(cards, accent, 0.12);
  return {
    id,
    title,
    free: true,
    sheetLight: luminance(sheet) > 0.5,
    page: hex(background),
    card: hex(cards),
    onCard: hex(onCard),
    ink: hex(preferred),
    hint: hex(hint),
    bar: hex(bar),
    onBar: hex(onBar),
    mark: hex(preferred),
    accent: hex(accent),
    onAccent: hex(onAccent),
    leaf: hex(leaf),
    moss: hex(moss),
    stroke: hex(stroke),
    splash: hex(bar),
    fab: hex(fab),
    fabIcon: "#ffffff",
    track: hex(track),
    danger: hex(danger),
    warn: hex(warn),
    tint: hex(tint),
    sheet: hex(sheet),
    sheetHint: hex(sheetHint),
    sheetLine: hex(sheetLine),
    sheetOn: hex(sheetOn),
    factSurface: hex(factSurface),
    factStroke: hex(accent),
    factAccent: hex(preferred),
  };
}
