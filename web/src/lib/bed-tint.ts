/**
 * Theme-derived bed sticker palette. Port of BedTint.java and ThemeHsl.java
 * at app commit 415d6522. Index is 0..63. Hue walks the golden angle from the
 * leaf seed. Saturation and lightness depend on the card surface.
 */

export const BED_TINT_SIZE = 64;
export const GOLDEN_ANGLE = 137.507764;

export function bedTintIndex(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return clampTint(value);
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) return clampTint(Number(value.trim()));
  return null;
}

export function clampTint(tint: number | null | undefined): number | null {
  if (tint == null || !Number.isInteger(tint) || tint < 0 || tint >= BED_TINT_SIZE) return null;
  return tint;
}

/** CSS hex or rgb() into a 0xRRGGBB integer. */
export function parseCssColor(value: string): number | null {
  const text = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const raw = hex[1];
    const full = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
    return Number.parseInt(full, 16);
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(text);
  if (!rgb) return null;
  return ((Number(rgb[1]) & 255) << 16) | ((Number(rgb[2]) & 255) << 8) | (Number(rgb[3]) & 255);
}

export function toHex(color: number): string {
  return `#${(color & 0xffffff).toString(16).padStart(6, "0")}`;
}

export function toHsl(color: number): [number, number, number] {
  const r = ((color >> 16) & 255) / 255;
  const g = ((color >> 8) & 255) / 255;
  const b = (color & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta < 0.00001) return [0, 0, clamp01(l)];
  const s = delta / (1 - Math.abs(2 * l - 1));
  let hue: number;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  return [hue, clamp01(s), clamp01(l)];
}

export function fromHsl(hue: number, saturation: number, lightness: number): number {
  let h = hue % 360;
  if (h < 0) h += 360;
  const s = clamp01(saturation);
  const l = clamp01(lightness);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hp < 1) {
    r1 = c;
    g1 = x;
  } else if (hp < 2) {
    r1 = x;
    g1 = c;
  } else if (hp < 3) {
    g1 = c;
    b1 = x;
  } else if (hp < 4) {
    g1 = x;
    b1 = c;
  } else if (hp < 5) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }
  const m = l - c / 2;
  return (channel(r1 + m) << 16) | (channel(g1 + m) << 8) | channel(b1 + m);
}

/** 64 swatches. Dark cards (surface lightness under 0.18) use the lighter set. */
export function swatches(seed: number, surface: number): string[] {
  const hsl = toHsl(seed);
  const dark = toHsl(surface)[2] < 0.18;
  const sat = dark ? clamp01(hsl[1] * 0.55 + 0.35) : clamp01(Math.min(0.72, hsl[1] * 0.65 + 0.28));
  const light = dark ? 0.62 : 0.42;
  const out: string[] = [];
  for (let i = 0; i < BED_TINT_SIZE; i += 1) {
    out.push(toHex(fromHsl(hsl[0] + i * GOLDEN_ANGLE, sat, light)));
  }
  return out;
}

/** Icon colour. Out of range and missing indexes use the mark colour. */
export function colorAt(palette: readonly string[], tint: number | null | undefined, fallback: string): string {
  const index = clampTint(tint ?? null);
  if (index == null || index >= palette.length) return fallback;
  return palette[index] ?? fallback;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function channel(value: number): number {
  return Math.round(clamp01(value) * 255);
}
