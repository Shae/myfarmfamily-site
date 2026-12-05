import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const TABLES: Record<string, Set<string>> = {
  plant_types: new Set(["id", "user_id", "name", "category", "icon", "photo_path", "starter_id", "starter_version", "edited_fields", "profile_template_id", "profile_template_version", "profile_fields", "archived_at", "created_at", "updated_at", "starter_synced_at", "variety_slug", "removed_at", "bed_tint", "species_key", "card_name", "card_name_skipped"]),
  plantings: new Set(["id", "user_id", "plant_type_id", "area_id", "label", "started_on", "method", "count_start", "count_now", "unit", "stage", "seed_lot_id", "expected_harvest_start", "expected_harvest_end", "status", "ended_on", "notes", "photo_path", "layout", "archived_at", "created_at", "updated_at", "stock_used", "removed_at", "growing_method", "series_id", "series_index", "target_harvest_on"]),
  plant_pet_safety: new Set(["id", "botanical_key", "botanical_name", "match_rank", "species", "status", "parts", "signs", "source_name", "source_url", "reviewed", "updated_at"]),
  plant_starters: new Set(["id", "version", "status", "category", "name", "icon", "sort", "profile_fields", "updated_at", "title", "common_name", "scientific_name", "field_sources"]),
  plant_varieties: new Set(["id", "crop_id", "slug", "name", "aliases", "sort", "status", "fields", "source", "updated_at", "field_sources"]),
  seed_lots: new Set(["id", "user_id", "plant_type_id", "source", "year_packed", "quantity", "unit", "germination_pct", "notes", "photo_path", "archived_at", "created_at", "updated_at", "brand", "lot_code", "packet_fullness", "form", "qty_on_hand", "removed_at", "low_warn", "low_at"]),
};

test("plant reads use live columns only", () => {
  for (const [table, allowed] of Object.entries(TABLES)) {
    assert.deepEqual(unknownColumns(table, allowed), []);
  }
});

function unknownColumns(table: string, allowed: Set<string>): string[] {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    const source = readFileSync(file, "utf8");
    const patterns = [
      new RegExp(`read\\(\\s*"${table}"\\s*,\\s*"([^"]+)"`, "g"),
      new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)[\\s\\S]{0,400}?\\.select\\(\\s*["']([^"']+)["']`, "g"),
    ];
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        const columns = match[1].split(",").map((column) => column.trim()).filter(Boolean);
        if (columns.includes("*")) misses.push(`${file}: *`);
        for (const column of columns) {
          const name = column.split(".").pop() ?? column;
          if (!allowed.has(name)) misses.push(`${file}: ${name}`);
        }
      }
    }
  }
  return misses;
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(path);
    else if (!name.includes(".")) out.push(...walk(path));
  }
  return out;
}
