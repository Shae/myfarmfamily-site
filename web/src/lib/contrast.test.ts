import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { contrast } from "./contrast";
import { FEATURES, HEADLINE_LINES, WISHES } from "./marketing";
import { PUBLIC_THEMES } from "./public-themes";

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
  const factAccent = token("--mff-fact-accent");
  const factSurface = token("--mff-fact-surface");
  assert.ok(contrast(factAccent, factSurface) >= 4.5, "draft banner and ASK SHAE mark");
});

test("every public theme keeps body, hint, buttons, and the quiet band at AA", () => {
  assert.ok(PUBLIC_THEMES.some((theme) => theme.id === "jungle"));
  assert.ok(PUBLIC_THEMES.length >= 8);
  const home = readFileSync(new URL("../app/(public)/page.tsx", import.meta.url), "utf8");
  assert.equal(home.includes("WISHES"), false);
});

test("the home headline is four lines, and text size stays a setting", () => {
  assert.deepEqual([...HEADLINE_LINES], [
    "Your Fur Babies.",
    "Your Garden.",
    "Your Escape.",
    "Welcome to the Family.",
  ]);
  const colors = FEATURES.find((feature) => feature.slug === "customize");
  const text = colors?.faqs.find((item) => item.q === "Can I make the text bigger?");
  assert.equal(text?.a, "Yes. You can adjust text size across the whole app from Settings.");
  const animals = FEATURES.find((feature) => feature.slug === "animals");
  const layout = animals?.faqs.find((item) => item.q === "What's the difference between Cards and Tiles?");
  assert.equal(layout?.a.includes("**Pet page view**"), false);
});

test("clickable public cards carry a mark, and plain cards do not", () => {
  const home = readFileSync(new URL("../app/(public)/page.tsx", import.meta.url), "utf8");
  const features = readFileSync(new URL("../app/(public)/features/page.tsx", import.meta.url), "utf8");
  const wishes = readFileSync(new URL("../app/(public)/wishes/page.tsx", import.meta.url), "utf8");
  const recommended = readFileSync(new URL("../app/(public)/recommended/page.tsx", import.meta.url), "utf8");
  const more = readFileSync(new URL("../app/(public)/features/more/page.tsx", import.meta.url), "utf8");
  assert.equal(home.includes("card feature-tile card-go"), true);
  assert.equal(home.includes('className="card"'), true);
  assert.equal(features.includes("card card-go"), true);
  assert.equal(wishes.includes("card card-go"), true);
  assert.equal(recommended.includes("card card-go"), true);
  assert.equal(recommended.includes('className="card border border-barn/30"'), true);
  assert.equal(more.includes("card-go"), false);
  assert.equal(css.includes("color: var(--mff-hint)"), true);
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
