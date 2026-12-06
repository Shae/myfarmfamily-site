import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readdirSync } from "node:fs";
import test from "node:test";
import { customColorsUnlocked, parseCustomThemeRow, uuidOfCustomId } from "./custom-themes";
import {
  brandLogoPath,
  brandLogoPathOk,
  hasProfileRow,
  logoMessage,
  logoVisible,
  mimeFor,
  parseProfileLogo,
  scaleFor,
  BRAND_LOGO_MAX_BYTES,
} from "./brand-logo";
import { hsvToHex, hexToHsv } from "./recent-colors";
import {
  clipName,
  contrastRatio,
  CUSTOM_COLOR_PRESETS,
  deriveSheet,
  ensureWhiteFill,
  hardToRead,
  mix,
  nextDefaultName,
  onFill,
  parseSeedColor,
  readSeeds,
  seedAt,
  seedHex,
  seedsJson,
  STEP_ACCENT,
  STEP_BACKGROUND,
  STEP_CARDS,
  STEP_MAIN,
  STEP_PRIMARY,
  STEP_TEXT,
  tokensFromSeeds,
  withSeed,
} from "./theme/seeds";

const LOUD = {
  background: "#FF00FF",
  cards: "#00FFFF",
  bar: "#0000FF",
  primary: "#FF8000",
  accent: "#00FF00",
  text: "#000000",
};

test("loud hexes are the garish set", () => {
  const seeds = readSeeds(LOUD);
  assert.ok(seeds);
  assert.equal(seeds.background, "#FF00FF");
  assert.equal(seeds.cards, "#00FFFF");
  assert.equal(seeds.bar, "#0000FF");
  assert.equal(seeds.primary, "#FF8000");
  assert.equal(seeds.accent, "#00FF00");
  assert.equal(seeds.text, "#000000");
});

test("draft maps seeds onto farm roles", () => {
  const seeds = readSeeds({
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    primary: "#2E7D32",
    accent: "#E07A2E",
    text: "#111111",
  });
  assert.ok(seeds);
  const draft = tokensFromSeeds("custom:1", "Test", seeds);
  assert.equal(draft.page, "#f5f0e6");
  assert.equal(draft.card, "#ffffff");
  assert.equal(draft.bar, "#224422");
  assert.equal(draft.splash, draft.bar);
  assert.equal(draft.accent, "#e07a2e");
  assert.notEqual(draft.fab, draft.accent);
  assert.equal(draft.fab, seedHex(ensureWhiteFill(parseSeedColor(seeds.primary) ?? 0)).toLowerCase());
  assert.equal(draft.ink, "#111111");
  assert.equal(draft.mark, draft.ink);
  assert.notEqual(draft.leaf, seeds.accent.toLowerCase());
  assert.equal(draft.moss, seedHex(mix(parseSeedColor(seeds.accent) ?? 0, parseSeedColor(seeds.text) ?? 0, 0.18)).toLowerCase());
  assert.equal(draft.track, seedHex(mix(parseSeedColor(seeds.accent) ?? 0, parseSeedColor(seeds.cards) ?? 0, 0.85)).toLowerCase());
  const fab = parseSeedColor(draft.fab) ?? 0;
  assert.equal(draft.tint, seedHex(mix(fab, parseSeedColor(seeds.cards) ?? 0, 0.85)).toLowerCase());
  assert.equal(draft.onBar, seedHex(onFill(parseSeedColor(seeds.bar) ?? 0)).toLowerCase());
  assert.equal(draft.onAccent, seedHex(onFill(parseSeedColor(seeds.accent) ?? 0)).toLowerCase());
  assert.equal(draft.fabIcon, "#ffffff");
  assert.equal(draft.onCard, seedHex(onFill(parseSeedColor(seeds.cards) ?? 0)).toLowerCase());
  assert.equal(draft.sheet, seedHex(deriveSheet(parseSeedColor(seeds.background) ?? 0, parseSeedColor(seeds.cards) ?? 0, parseSeedColor(seeds.bar) ?? 0)).toLowerCase());
  assert.ok(contrastRatio(parseSeedColor(draft.ink) ?? 0, parseSeedColor(draft.sheet) ?? 0) >= 4.5);
  assert.ok(contrastRatio(0xffffff, fab) >= 4.5);
  assert.ok(draft.warn);
  assert.ok(draft.danger);
});

test("gold primary is darkened for white button text", () => {
  const seeds = readSeeds({
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    primary: "#CC8800",
    accent: "#E07A2E",
    text: "#111111",
  });
  assert.ok(seeds);
  const draft = tokensFromSeeds("custom:gold", "Gold", seeds);
  assert.notEqual(draft.fab, seeds.primary.toLowerCase());
  assert.equal(draft.fab, seedHex(ensureWhiteFill(parseSeedColor(seeds.primary) ?? 0)).toLowerCase());
  assert.ok(contrastRatio(0xffffff, parseSeedColor(draft.fab) ?? 0) >= 4.5);
  assert.equal(draft.fabIcon, "#ffffff");
  assert.notEqual(draft.fab, draft.accent);
});

test("dark cards tint toward background", () => {
  const seeds = readSeeds({
    background: "#1E2A24",
    cards: "#15201C",
    bar: "#224422",
    primary: "#2E7D32",
    accent: "#E07A2E",
    text: "#F2EEE4",
  });
  assert.ok(seeds);
  const draft = tokensFromSeeds("custom:dark", "Dark", seeds);
  const fab = parseSeedColor(draft.fab) ?? 0;
  assert.equal(draft.tint, seedHex(mix(fab, parseSeedColor(seeds.background) ?? 0, 0.85)).toLowerCase());
});

test("onFill picks the higher contrast ink", () => {
  assert.equal(onFill(0x0000ff), 0xfafafa);
  assert.equal(onFill(0xffff00), 0x121212);
});

test("step zero is Main bar", () => {
  const seeds = readSeeds(LOUD);
  assert.ok(seeds);
  assert.equal(seedAt(seeds, STEP_MAIN), seeds.bar);
  assert.equal(seedAt(seeds, STEP_BACKGROUND), seeds.background);
  assert.equal(seedAt(seeds, STEP_CARDS), seeds.cards);
  assert.equal(seedAt(seeds, STEP_PRIMARY), seeds.primary);
  assert.equal(seedAt(seeds, STEP_ACCENT), seeds.accent);
  assert.equal(seedAt(seeds, STEP_TEXT), seeds.text);
  assert.equal(withSeed(seeds, STEP_MAIN, "#111111").bar, "#111111");
  assert.equal(withSeed(seeds, STEP_PRIMARY, "#111111").primary, "#111111");
  assert.equal(withSeed(seeds, STEP_ACCENT, "#66AA33").accent, "#66AA33");
  assert.notEqual(withSeed(seeds, STEP_PRIMARY, "#111111").primary, withSeed(seeds, STEP_PRIMARY, "#111111").accent);
});

test("mix shades toward text", () => {
  const mixed = mix(0xffffff, 0x000000, 0.04);
  assert.ok((mixed & 0xff) < 0xff);
  assert.ok((mixed & 0xff) > 0xf0);
});

test("old saves migrate primary from accent", () => {
  const saved = readSeeds({
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    accent: "#CC8800",
    text: "#111111",
    highlight: "#66AA33",
  });
  assert.ok(saved);
  assert.equal(saved.primary, "#CC8800");
  assert.equal(saved.accent, "#66AA33");
  const written = seedsJson(saved);
  assert.equal(written.primary, "#CC8800");
  assert.equal(written.accent, "#66AA33");
  assert.equal("highlight" in written, false);
});

test("legacy main is read as bar", () => {
  const saved = readSeeds({
    background: "#F5F0E6",
    cards: "#FFFFFF",
    main: "#224422",
    primary: "#2E7D32",
    accent: "#C4A04C",
    text: "#111111",
  });
  assert.ok(saved);
  assert.equal(saved.bar, "#224422");
});

test("new saves keep distinct primary and accent", () => {
  const saved = readSeeds({
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    primary: "#2E7D32",
    accent: "#C4A04C",
    text: "#111111",
  });
  assert.ok(saved);
  assert.equal(saved.primary, "#2E7D32");
  assert.equal(saved.accent, "#C4A04C");
  const draft = tokensFromSeeds(saved.primary, "New", saved);
  assert.equal(draft.fab, "#2e7d32");
  assert.equal(draft.accent, "#c4a04c");
});

test("hardToRead flags a sun-blind palette", () => {
  const ok = readSeeds({
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    primary: "#2E7D32",
    accent: "#C4A04C",
    text: "#111111",
  });
  assert.ok(ok);
  assert.equal(hardToRead(ok), false);
  const pale = readSeeds({
    background: "#FFFFFF",
    cards: "#15201C",
    bar: "#224422",
    primary: "#2E7D32",
    accent: "#E07A2E",
    text: "#F2EEE4",
  });
  assert.ok(pale);
  assert.equal(hardToRead(pale), true);
});

test("clipName trims to 24", () => {
  assert.equal(clipName("  Hello  "), "Hello");
  assert.equal(clipName("abcdefghijklmnopqrstuvwxyz"), "abcdefghijklmnopqrstuvwx");
  assert.equal(clipName("abcdefghijklmnopqrstuvwx   extra"), "abcdefghijklmnopqrstuvwx");
  assert.equal(clipName(""), "");
  assert.equal(nextDefaultName([]), "My colors 1");
  assert.equal(nextDefaultName(["My colors 1"]), "My colors 2");
  assert.equal(nextDefaultName(["My colors 1", "My colors 2"]), "My colors 3");
});

test("theme name keeps spaces while editing and trims only on save", () => {
  const source = readFileSync(new URL("../components/CustomColorsBuilder.tsx", import.meta.url), "utf8");
  assert.match(source, /<TextField label="Name" value=\{name\} onChange=\{setName\} \/>/);
  assert.doesNotMatch(source, /setName\(clipName/);
  assert.match(source, /const clipped = clipName\(name\)/);
  assert.match(source, /if \(!clipped\)/);
  const withSpace = "My colors ";
  assert.equal(withSpace.endsWith(" "), true);
  assert.equal(clipName(withSpace), "My colors");
  assert.equal(clipName("   "), "");
});

test("white text on primary and fab meets 4.5", () => {
  const gold = tokensFromSeeds("c", "c", {
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    primary: "#CC8800",
    accent: "#E07A2E",
    text: "#111111",
  });
  assert.ok(contrastRatio(0xffffff, parseSeedColor(gold.fab) ?? 0) >= 4.5);
  const green = tokensFromSeeds("c", "c", {
    background: "#F5F0E6",
    cards: "#FFFFFF",
    bar: "#224422",
    primary: "#2E7D32",
    accent: "#C4A04C",
    text: "#111111",
  });
  assert.ok(contrastRatio(0xffffff, parseSeedColor(green.fab) ?? 0) >= 4.5);
});

test("entitlement gating locks builder writes and hides the logo", () => {
  assert.equal(customColorsUnlocked([]), false);
  assert.equal(customColorsUnlocked(["plan_plus"]), false);
  assert.equal(customColorsUnlocked(["feature_custom_colors"]), true);
  assert.equal(logoVisible(false, "u1/logo.png"), false);
  assert.equal(logoVisible(true, "u1/logo.png"), true);
  assert.equal(logoVisible(true, ""), false);
});

test("brand logo path, shrink, mime, and profile parse", () => {
  const uid = "11111111-1111-4111-8111-111111111111";
  assert.equal(brandLogoPath(uid, "png"), `${uid}/logo.png`);
  assert.equal(brandLogoPathOk(uid, `${uid}/logo.png`), true);
  assert.equal(brandLogoPathOk(uid, `${uid}/logo.webp`), true);
  assert.equal(brandLogoPathOk(uid, `${uid}/logo.jpg`), true);
  assert.equal(brandLogoPathOk(uid, `${uid}/other.png`), false);
  assert.equal(brandLogoPathOk(uid, `other/logo.png`), false);
  assert.equal(scaleFor(800, 400), 1);
  assert.equal(scaleFor(1024, 1024), 1);
  assert.equal(scaleFor(2048, 1000), 0.5);
  assert.equal(scaleFor(1000, 4096), 0.25);
  assert.equal(BRAND_LOGO_MAX_BYTES, 512 * 1024);
  assert.equal(mimeFor("u1/logo.png"), "image/png");
  assert.equal(mimeFor("u1/logo.webp"), "image/webp");
  assert.equal(mimeFor("u1/logo.jpg"), "image/jpeg");
  const row = parseProfileLogo([{ id: "u1", logo_path: "u1/logo.png", logo_updated_at: "2026-11-16T20:00:00+00:00" }]);
  assert.equal(row.path, "u1/logo.png");
  assert.equal(row.updatedAt, "2026-11-16T20:00:00+00:00");
  assert.equal(parseProfileLogo([{ id: "u1", logo_path: null }]).path, "");
  assert.equal(hasProfileRow([{ id: "u1", logo_path: null }]), true);
  assert.equal(hasProfileRow(""), false);
  assert.equal(hasProfileRow([]), false);
  assert.match(logoMessage("sign_in" as "not_signed_in"), /Sign in|Couldn't save/);
  assert.match(logoMessage("not_signed_in"), /Sign in/);
  assert.equal(uuidOfCustomId("custom:11111111-1111-4111-8111-111111111111"), "11111111-1111-4111-8111-111111111111");
  assert.equal(parseCustomThemeRow({ id: "x", name: "", seeds: LOUD }), null);
});

test("hsv round-trip keeps a mid green", () => {
  const hex = "#2E7D32";
  const hsv = hexToHsv(hex);
  const back = hsvToHex(hsv.h, hsv.s, hsv.v);
  assert.equal(back, hex);
});

test("presets match CustomColorsFragment", () => {
  assert.deepEqual([...CUSTOM_COLOR_PRESETS], ["#0D3B2E", "#6B2B1F", "#D4A054", "#4A90D9", "#4A5158", "#F4EFE2", "#121212", "#FFFFFF"]);
});

const ALLOWED_COLUMNS: Record<string, Set<string>> = {
  user_custom_themes: new Set(["id", "name", "seeds", "updated_at", "deleted_at"]),
};

test("custom theme and logo reads use live columns only", () => {
  const root = new URL("./", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(join(root.pathname, ".."))) {
    const source = readFileSync(file, "utf8");
    for (const [table, allowed] of Object.entries(ALLOWED_COLUMNS)) {
      const pattern = new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)[\\s\\S]{0,400}?\\.select\\(\\s*["']([^"']+)["']`, "g");
      for (const match of source.matchAll(pattern)) {
        const columns = match[1].split(",").map((column) => column.trim()).filter(Boolean);
        if (columns.includes("*")) misses.push(`${file}: *`);
        for (const column of columns) {
          if (!allowed.has(column)) misses.push(`${file}: ${column}`);
        }
      }
    }
  }
  assert.deepEqual(misses, []);
});

test("profile logo reads name only logo columns and filter by id", () => {
  const source = readFileSync(new URL("./brand-logo.ts", import.meta.url), "utf8");
  assert.match(source, /\.from\("profiles"\)\.select\(PROFILE_LOGO_COLUMNS\)\.eq\("id", uid\)/);
  assert.match(source, /id,logo_path,logo_updated_at/);
  assert.doesNotMatch(source, /select\("\*"\)/);
});

test("the company logo placeholder is the storefront icon", () => {
  const logo = readFileSync(new URL("../components/BrandLogoCard.tsx", import.meta.url), "utf8");
  const icon = readFileSync(new URL("../components/FarmIcon.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(logo, /▭/);
  assert.match(logo, /<FarmIcon name="storefront"/);
  assert.match(logo, /color="var\(--mff-mark\)"/);
  assert.match(icon, /storefront: \{ d: "M2\.58,21\.12/);
  assert.match(icon, /ic_form_storefront\.xml/);
});

test("the company logo is never boxed with the app mark", () => {
  const settings = readFileSync(new URL("../components/SettingsView.tsx", import.meta.url), "utf8");
  const builder = readFileSync(new URL("../components/CustomColorsBuilder.tsx", import.meta.url), "utf8");
  const logo = readFileSync(new URL("../components/BrandLogoCard.tsx", import.meta.url), "utf8");
  for (const source of [settings, builder, logo]) {
    assert.doesNotMatch(source, /logo-splash|mff_round|ic_launcher|rounded-\[.*\].*logo|logo.*rounded-(xl|2xl|3xl)/);
    assert.doesNotMatch(source, /className="chip"/);
    assert.doesNotMatch(source, /<select/);
  }
});

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}
