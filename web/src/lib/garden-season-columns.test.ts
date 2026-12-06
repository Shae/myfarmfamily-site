import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const TABLES: Record<string, Set<string>> = {
  locations: new Set([
    "id", "user_id", "name", "kind", "legal_name", "display_name", "primary_type", "formatted_address",
    "address1", "address2", "city", "region", "postal", "country", "mailing_same_as_physical",
    "mailing_address1", "mailing_city", "mailing_region", "mailing_postal", "mailing_country",
    "international_phone", "phones", "emails", "website", "email", "timezone", "opening_hours",
    "editorial_summary", "photo_path", "gate_notes", "emergency_contact_name", "emergency_contact_phone",
    "profile_fields", "archived_at", "created_at", "updated_at",
  ]),
  areas: new Set([
    "id", "user_id", "location_id", "parent_id", "type_id", "type_version", "name", "icon", "photo_path",
    "sort", "profile_fields", "archived_at", "created_at", "updated_at", "bed_shape",
  ]),
  bed_placements: new Set([
    "id", "user_id", "area_id", "season_year", "layout_id", "plant_type_id", "planting_id", "status",
    "x_in", "y_in", "group_id", "group_row", "group_col", "group_rows", "group_cols", "label", "notes",
    "deleted_at", "created_at", "updated_at",
  ]),
};

test("season reads use live location area and placement columns only", () => {
  for (const [table, allowed] of Object.entries(TABLES)) {
    assert.deepEqual(unknownColumns(table, allowed), [], table);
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
