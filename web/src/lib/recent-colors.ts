import { parseSeedColor, seedHex } from "./theme/seeds";

const KEY = "mff_recent_colors";
const MAX_RECENT = 10;

export function recentColors(): string[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(KEY) ?? "";
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const value = parseSeedColor(part.trim());
    if (value == null) continue;
    const hex = seedHex(value);
    if (!out.includes(hex)) out.push(hex);
    if (out.length >= MAX_RECENT) break;
  }
  return out;
}

export function rememberColor(hex: string): string[] {
  const value = parseSeedColor(hex);
  if (value == null) return recentColors();
  const next = seedHex(value);
  const rest = recentColors().filter((item) => item !== next);
  const all = [next, ...rest].slice(0, MAX_RECENT);
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, all.join(","));
  return all;
}

export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const value = parseSeedColor(hex) ?? 0;
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
}

export function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const rgb = (Math.round((r + m) * 255) << 16) | (Math.round((g + m) * 255) << 8) | Math.round((b + m) * 255);
  return seedHex(rgb);
}
