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

function channel(color: number, shift: number): number {
  return (color >> shift) & 0xff;
}

function mix(base: number, overlay: number, amount: number): number {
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

function contrast(a: number, b: number): number {
  const left = luminance(a);
  const right = luminance(b);
  const lighter = Math.max(left, right);
  const darker = Math.min(left, right);
  return (lighter + 0.05) / (darker + 0.05);
}

function onFill(fill: number): number {
  return contrast(NEAR_WHITE, fill) >= contrast(NEAR_BLACK, fill) ? NEAR_WHITE : NEAR_BLACK;
}

function ensureContrast(color: number, surface: number, minRatio: number): number {
  if (contrast(color, surface) >= minRatio) return color;
  let best = color;
  let bestC = contrast(color, surface);
  for (const target of [NEAR_BLACK, NEAR_WHITE, 0x000000, 0xffffff]) {
    let cur = color;
    for (let i = 0; i < 40; i += 1) {
      cur = mix(cur, target, 0.07);
      const score = contrast(cur, surface);
      if (score > bestC) {
        best = cur;
        bestC = score;
      }
      if (score >= minRatio) return cur;
    }
  }
  return best;
}

function ensureWhiteFill(fill: number): number {
  if (contrast(WHITE, fill) >= 4.5) return fill;
  let best = fill;
  let bestC = contrast(WHITE, fill);
  for (const target of [NEAR_BLACK, 0x000000]) {
    let cur = fill;
    for (let i = 0; i < 40; i += 1) {
      cur = mix(cur, target, 0.07);
      const score = contrast(WHITE, cur);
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

export function readSeeds(raw: unknown): ThemeSeeds | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const background = parseHex(String(obj.background ?? ""));
  const cards = parseHex(String(obj.cards ?? ""));
  const bar = parseHex(String(obj.bar ?? obj.main ?? ""));
  const primary = parseHex(String(obj.primary ?? ""));
  const accent = parseHex(String(obj.accent ?? ""));
  const text = parseHex(String(obj.text ?? ""));
  if (background == null || cards == null || bar == null || primary == null || accent == null || text == null) return null;
  return {
    background: hex(background),
    cards: hex(cards),
    bar: hex(bar),
    primary: hex(primary),
    accent: hex(accent),
    text: hex(text),
  };
}

export function tokensFromSeeds(id: string, title: string, seeds: ThemeSeeds): ThemeTokens {
  const background = parseHex(seeds.background) ?? 0;
  const cards = parseHex(seeds.cards) ?? 0;
  const bar = parseHex(seeds.bar) ?? 0;
  const primary = parseHex(seeds.primary) ?? 0;
  const accent = parseHex(seeds.accent) ?? 0;
  const text = parseHex(seeds.text) ?? 0;
  const preferred = contrast(composite(text, 1, cards), cards) >= 4.5 ? text : onFill(cards);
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
  let sheet = mix(mix(cards, background, 0.3), bar, 0.05);
  if (contrast(sheet, background) < 1.15) sheet = mix(sheet, cards, 0.35);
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
