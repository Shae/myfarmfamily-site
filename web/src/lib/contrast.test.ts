import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FEATURES, WISHES } from "./marketing";

function channel(hex: string, index: number): number {
  return Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
}

function linear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = [0, 1, 2].map((index) => linear(channel(hex, index)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function token(name: string): string {
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(match, name);
  return match[1];
}

test("public text colors meet WCAG AA on page, card, and white", () => {
  const ink = token("--mff-ink");
  const hint = token("--mff-hint");
  const bar = token("--mff-bar");
  const page = token("--mff-page");
  const card = token("--mff-card");
  const surfaces = [page, card, "#fffaf3", "#ffffff"];
  for (const surface of surfaces) {
    assert.ok(contrast(ink, surface) >= 4.5, `ink on ${surface}`);
    assert.ok(contrast(hint, surface) >= 4.5, `hint on ${surface}`);
    assert.ok(contrast(bar, surface) >= 4.5, `link on ${surface}`);
  }
  assert.ok(contrast("#ffffff", "#2e7d32") >= 4.5, "white label on the green button");
  assert.ok(contrast("#121212", "#a98b43") >= 4.5, "ink on the gold button");
  assert.ok(contrast("#ffffff", "#000000") >= 4.5, "store badge");
  assert.ok(contrast("#1f1f1f", "#ffffff") >= 4.5, "Google button label");
});

test("every feature and wish link is a real public route", () => {
  const slugs = new Set(FEATURES.map((feature) => feature.slug));
  for (const wish of WISHES) {
    if (wish.href === "/features/") continue;
    const slug = wish.href.replace(/^\/features\//, "").replace(/\/$/, "");
    assert.ok(slugs.has(slug), wish.href);
  }
  assert.equal(new Set(FEATURES.map((feature) => feature.slug)).size, FEATURES.length);
});
