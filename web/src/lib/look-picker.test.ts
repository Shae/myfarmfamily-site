import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  LOOK_LOCKED_COPY,
  LOOK_STORE_PATH,
  SYSTEM_SWATCH_KEYS,
  SYSTEM_THEME_IDS,
  THEME_IN_USE,
  THEMES_SYSTEM_PICK,
  THEMES_SYSTEM_SHEET_BODY,
  THEMES_SYSTEM_SHEET_TITLE,
  THEMES_USE_SYSTEM,
  lookNameWithInUse,
  pickLook,
  systemRowCaption,
  systemThemes,
} from "./theme/look-picker";
import { themeById } from "./theme";
import { contrastRatio } from "./theme/seeds";

const FREE = { productIds: [] as string[], plan: "free" };

test("the system sheet lists the ten free built-in looks in catalog order", () => {
  assert.deepEqual([...SYSTEM_THEME_IDS], [
    "jungle",
    "clean_forest",
    "clean_barn",
    "clean_lake",
    "clean_plum",
    "clean_slate",
    "clean_navy",
    "clean_moss",
    "dark",
    "metal",
  ]);
  const listed = systemThemes();
  assert.equal(listed.length, 10);
  assert.deepEqual(
    listed.map((theme) => theme.id),
    [...SYSTEM_THEME_IDS],
  );
  assert.ok(listed.every((theme) => theme.free));
  assert.equal(
    listed.some((theme) => theme.id === "harvest" || theme.id === "kids"),
    false,
  );
});

test("Use System Color shows Now using when a system look is applied", () => {
  assert.equal(systemRowCaption("jungle"), "Now using Jungle");
  assert.equal(systemRowCaption("dark"), "Now using Dark");
  assert.equal(systemRowCaption("metal"), "Now using Metal");
  assert.equal(systemRowCaption("clean_lake"), "Now using Lake");
  assert.equal(systemRowCaption("harvest"), THEMES_SYSTEM_PICK);
  assert.equal(systemRowCaption("custom:11111111-1111-4111-8111-111111111111"), THEMES_SYSTEM_PICK);
  assert.equal(systemRowCaption(null), THEMES_SYSTEM_PICK);
  assert.equal(THEMES_SYSTEM_PICK, "Jungle, Dark, or Metal. All free.");
  assert.equal(THEMES_USE_SYSTEM, "Use System Color");
  assert.equal(THEMES_SYSTEM_SHEET_TITLE, "System colors");
  assert.equal(THEMES_SYSTEM_SHEET_BODY, "Built-in looks. All free.");
});

test("the in-use look is marked with the app string", () => {
  assert.equal(THEME_IN_USE, "In use");
  assert.equal(lookNameWithInUse("Jungle", "jungle", "jungle"), "Jungle · In use");
  assert.equal(lookNameWithInUse("Dark", "dark", "jungle"), "Dark");
});

test("a locked look never applies and routes to Store", () => {
  assert.equal(pickLook({ themeId: "jungle", appliedId: "dark", free: true, ...FREE }), "apply");
  assert.equal(pickLook({ themeId: "jungle", appliedId: "jungle", free: true, ...FREE }), "noop");
  assert.equal(pickLook({ themeId: "harvest", appliedId: "jungle", free: false, ...FREE }), "store");
  assert.equal(pickLook({ themeId: "harvest", appliedId: "jungle", free: false, productIds: [], plan: "cloud" }), "store");
  assert.equal(pickLook({ themeId: "harvest", appliedId: "jungle", free: false, productIds: ["theme_harvest"], plan: "free" }), "apply");
  assert.equal(pickLook({ themeId: "harvest", appliedId: "jungle", free: false, productIds: [], plan: "plus" }), "apply");
  assert.equal(pickLook({ themeId: "crazy_cat_lady", appliedId: "jungle", free: false, productIds: [], plan: "pro" }), "store");
  assert.equal(LOOK_STORE_PATH, "/app/section/store/");
  assert.equal(LOOK_LOCKED_COPY, "This look is locked. Unlock it in Store.");
  assert.deepEqual([...SYSTEM_SWATCH_KEYS], ["bar", "page", "card", "fab", "accent", "ink"]);
  assert.equal(themeById("jungle").free, true);
  assert.equal(themeById("harvest").free, false);
});

function hexColor(raw: string): number {
  const text = raw.trim().replace(/^#/, "");
  return Number.parseInt(text.slice(0, 6), 16);
}

test("sheet hint meets AA on every free built-in look", () => {
  const looks = systemThemes();
  assert.equal(looks.length, 10);
  const ratios = looks.map((theme) => ({
    title: theme.title,
    ratio: contrastRatio(hexColor(theme.sheetHint), hexColor(theme.sheet)),
  }));
  for (const row of ratios) {
    assert.ok(row.ratio >= 4.5, `${row.title} sheet hint on sheet is ${row.ratio.toFixed(2)}:1`);
  }
  const picker = readFileSync(new URL("../components/ThemePicker.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(picker, /text-sheet-hint">\{THEMES_SYSTEM_SHEET_BODY\}/);
  assert.match(picker, /className="text-sm text-sheet-hint">Buying and spending tokens/);
  assert.match(css, /\.text-sheet-hint\s*\{[^}]*color:\s*var\(--mff-sheet-hint\)/);
  assert.doesNotMatch(picker, /#[0-9a-fA-F]{3,8}/);
});

test("Settings look picker uses the system sheet, in-use, and locked store path", () => {
  const picker = readFileSync(new URL("../components/ThemePicker.tsx", import.meta.url), "utf8");
  const settings = readFileSync(new URL("../components/SettingsView.tsx", import.meta.url), "utf8");
  assert.match(picker, /FormPopup/);
  assert.match(picker, /listenEscape=\{!locked\}/);
  assert.match(picker, /pickLook/);
  assert.match(picker, /saveTheme/);
  assert.match(picker, /LOOK_STORE_PATH/);
  assert.match(picker, /loadStoreWallet/);
  assert.match(picker, /loadPlan/);
  assert.match(picker, /readPreview\(\)/);
  assert.doesNotMatch(picker, /<select/);
  assert.doesNotMatch(picker, /className="chip"/);
  assert.doesNotMatch(picker, /THEMES\.filter/);
  assert.match(settings, /<ThemePicker bare \/>/);
  assert.match(settings, /<CustomLooks/);
  const custom = readFileSync(new URL("../components/CustomLooks.tsx", import.meta.url), "utf8");
  assert.match(custom, /Create Custom Theme/);
  assert.match(custom, /My Custom Themes/);
});

