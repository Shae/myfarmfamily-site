import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const TABLES: Record<string, Set<string>> = {
  areas: new Set([
    "id",
    "user_id",
    "location_id",
    "parent_id",
    "type_id",
    "type_version",
    "name",
    "icon",
    "photo_path",
    "sort",
    "profile_fields",
    "archived_at",
    "created_at",
    "updated_at",
    "bed_shape",
  ]),
  bed_layouts: new Set(["id", "user_id", "area_id", "season_year", "name", "note", "created_at", "updated_at", "deleted_at"]),
  bed_placements: new Set([
    "id",
    "user_id",
    "area_id",
    "season_year",
    "plant_type_id",
    "planting_id",
    "status",
    "x_in",
    "y_in",
    "group_id",
    "group_row",
    "group_col",
    "group_rows",
    "group_cols",
    "group_origin_x_in",
    "group_origin_y_in",
    "group_angle_deg",
    "group_sep_pct",
    "spacing_in",
    "label",
    "note",
    "planted_on",
    "removed_on",
    "created_at",
    "updated_at",
    "deleted_at",
    "layout_id",
  ]),
  property_maps: new Set([
    "id",
    "location_id",
    "user_id",
    "image_path",
    "image_width",
    "image_height",
    "source",
    "attribution",
    "scale_px_per_ft",
    "scale_method",
    "scale_points",
    "created_at",
    "updated_at",
    "deleted_at",
    "view_rotation_deg",
  ]),
  property_shapes: new Set([
    "id",
    "map_id",
    "kind",
    "area_id",
    "name",
    "type_id",
    "points",
    "points_raw",
    "points_lnglat",
    "sort",
    "created_at",
    "updated_at",
    "deleted_at",
    "color",
    "label_dx",
    "label_dy",
    "geom_kind",
    "geom_params",
    "locked",
  ]),
  plantings: new Set([
    "id",
    "user_id",
    "plant_type_id",
    "area_id",
    "label",
    "started_on",
    "method",
    "count_start",
    "count_now",
    "unit",
    "stage",
    "seed_lot_id",
    "expected_harvest_start",
    "expected_harvest_end",
    "status",
    "ended_on",
    "notes",
    "photo_path",
    "layout",
    "archived_at",
    "created_at",
    "updated_at",
    "stock_used",
    "removed_at",
    "growing_method",
    "series_id",
    "series_index",
    "target_harvest_on",
  ]),
  plant_types: new Set([
    "id",
    "user_id",
    "name",
    "category",
    "icon",
    "photo_path",
    "starter_id",
    "starter_version",
    "edited_fields",
    "profile_template_id",
    "profile_template_version",
    "profile_fields",
    "archived_at",
    "created_at",
    "updated_at",
    "starter_synced_at",
    "variety_slug",
    "removed_at",
    "bed_tint",
    "species_key",
    "card_name",
    "card_name_skipped",
  ]),
};

test("every designer and map select uses only live columns", () => {
  const misses: string[] = [];
  for (const [table, allowed] of Object.entries(TABLES)) {
    misses.push(...unknownColumns(table, allowed));
  }
  assert.deepEqual(misses, []);
});

function unknownColumns(table: string, allowed: Set<string>): string[] {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    const source = readFileSync(file, "utf8");
    const patterns = [
      new RegExp(`read\\(\\s*"${table}"\\s*,\\s*"([^"]+)"`, "g"),
      new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)[\\s\\S]{0,240}?\\.select\\(\\s*["']([^"']+)["']`, "g"),
    ];
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        const columns = match[1]
          .split(",")
          .map((column) => column.trim())
          .filter(Boolean);
        if (columns.includes("*")) misses.push(`${file}: *`);
        for (const column of columns) {
          const name = (column.split(".").pop() ?? column).replace(/\(.*$/, "");
          if (name.includes("(") || name.includes(")")) continue;
          if (!allowed.has(name)) misses.push(`${file}: ${table}.${name}`);
        }
      }
    }
  }
  return misses;
}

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
