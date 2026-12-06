import { readPreview } from "./preview";
import { saveTheme } from "./prefs";
import { getSupabase, readDb } from "./supabase";
import { applyTheme } from "./theme/load";
import { DEFAULT_THEME_ID, themeById } from "./theme";
import {
  clipName,
  readSeeds,
  seedsJson,
  tokensFromSeeds,
  type ThemeSeeds,
} from "./theme/seeds";

export const FEATURE_CUSTOM_COLORS = "feature_custom_colors";
export const CUSTOM_THEME_COLUMNS = "id,name,seeds,updated_at,deleted_at";
export const CUSTOM_ID_PREFIX = "custom:";

export type SavedCustomTheme = {
  id: string;
  themeId: string;
  name: string;
  seeds: ThemeSeeds;
  updatedAt: string | null;
};

export type CustomWriteResult = { ok: true; theme: SavedCustomTheme } | { ok: false; message: string };

export function customColorsUnlocked(productIds: readonly string[]): boolean {
  return productIds.includes(FEATURE_CUSTOM_COLORS);
}

export function customThemeId(uuid: string): string {
  return `${CUSTOM_ID_PREFIX}${uuid}`;
}

export function uuidOfCustomId(themeId: string): string | null {
  if (!themeId.startsWith(CUSTOM_ID_PREFIX)) return null;
  const uuid = themeId.slice(CUSTOM_ID_PREFIX.length).trim();
  return /^[0-9a-f-]{36}$/i.test(uuid) ? uuid : null;
}

export function parseCustomThemeRow(raw: unknown): SavedCustomTheme | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as { id?: unknown; name?: unknown; seeds?: unknown; updated_at?: unknown; deleted_at?: unknown };
  const id = typeof row.id === "string" ? row.id.trim() : "";
  const name = clipName(typeof row.name === "string" ? row.name : "");
  const seeds = readSeeds(row.seeds);
  if (!id || !name || !seeds) return null;
  if (row.deleted_at) return null;
  return {
    id,
    themeId: customThemeId(id),
    name,
    seeds,
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
  };
}

export async function loadCustomThemes(): Promise<SavedCustomTheme[]> {
  if (readPreview()) return [];
  const { data, error } = await readDb()
    .from("user_custom_themes")
    .select(CUSTOM_THEME_COLUMNS)
    .is("deleted_at", null)
    .limit(40);
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = parseCustomThemeRow(row);
    return parsed ? [parsed] : [];
  });
}

export async function upsertCustomTheme(input: {
  id?: string | null;
  name: string;
  seeds: ThemeSeeds;
  productIds: readonly string[];
}): Promise<CustomWriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!customColorsUnlocked(input.productIds)) {
    return { ok: false, message: "Custom colors are locked for this account." };
  }
  const name = clipName(input.name);
  if (!name) return { ok: false, message: "Name" };
  const db = getSupabase();
  const session = await db.auth.getUser();
  if (!session.data.user?.id) return { ok: false, message: "Sign in to save a look." };
  const id = input.id?.trim() || crypto.randomUUID();
  const updatedAt = new Date().toISOString();
  const row = {
    id,
    name,
    seeds: seedsJson(input.seeds),
    updated_at: updatedAt,
    deleted_at: null,
  };
  const { error } = await db.from("user_custom_themes").upsert(row);
  if (error) return { ok: false, message: error.message || "Couldn't save that look." };
  return {
    ok: true,
    theme: { id, themeId: customThemeId(id), name, seeds: input.seeds, updatedAt },
  };
}

export async function softDeleteCustomTheme(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const db = getSupabase();
  const { error } = await db
    .from("user_custom_themes")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, message: error.message || "Couldn't delete that look." };
  return { ok: true };
}

export async function applyLook(themeId: string, seeds?: ThemeSeeds, name?: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  try {
    const saved = await saveTheme(themeId);
    if (saved.themeId.startsWith(CUSTOM_ID_PREFIX) && seeds) {
      applyTheme(tokensFromSeeds(saved.themeId, name || "Custom", seeds));
    } else {
      applyTheme(themeById(saved.themeId));
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Couldn't save that look." };
  }
}

export async function applyJungleIfNeeded(wasApplied: boolean): Promise<void> {
  if (!wasApplied) return;
  await applyLook(DEFAULT_THEME_ID);
}
