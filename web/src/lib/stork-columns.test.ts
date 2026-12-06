import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const TABLES: Record<string, Set<string>> = {
  pet_breedings: new Set([
    "id",
    "user_id",
    "female_pet_id",
    "sire_pet_id",
    "sire_name",
    "sire_ref",
    "method",
    "bred_start",
    "bred_end",
    "status",
    "due_start",
    "due_end",
    "gestation_days",
    "batch_id",
    "batch_label",
    "outcome_date",
    "offspring_count",
    "notes",
    "created_at",
    "updated_at",
    "deleted_at",
    "female_name",
    "female_snapshot",
    "due_manual",
    "confirmed_on",
    "expected_count",
    "closed_on",
    "took",
    "pregnancy_group_id",
  ]),
  pet_preg_checks: new Set([
    "id",
    "user_id",
    "breeding_id",
    "pet_id",
    "checked_on",
    "method",
    "result",
    "days_pregnant",
    "count_seen",
    "recheck_on",
    "took_breeding_id",
    "vet",
    "notes",
    "created_at",
    "updated_at",
    "deleted_at",
  ]),
  pet_logs: new Set([
    "id",
    "pet_id",
    "user_id",
    "kind",
    "body",
    "happened_at",
    "created_at",
    "deleted_at",
    "author_user_id",
    "batch_id",
    "batch_label",
    "area_id",
    "data",
    "is_summary",
    "review_status",
    "review_note",
    "reviewed_by",
    "reviewed_at",
    "actor_key_id",
    "planting_id",
  ]),
  calendar_events: new Set([
    "id",
    "user_id",
    "summary",
    "description",
    "location",
    "event_type",
    "icon",
    "color",
    "all_day",
    "starts_at",
    "ends_at",
    "time_zone",
    "rrule",
    "reminders",
    "source",
    "external_id",
    "created_at",
    "updated_at",
    "deleted_at",
  ]),
  calendar_event_links: new Set(["id", "event_id", "entity_type", "entity_id", "entity_key", "created_at"]),
};

test("stork reads use live columns only", () => {
  for (const [table, allowed] of Object.entries(TABLES)) {
    assert.deepEqual(unknownColumns(table, allowed), []);
  }
});

function unknownColumns(table: string, allowed: Set<string>): string[] {
  const root = new URL("../", import.meta.url);
  const misses: string[] = [];
  for (const file of walk(root.pathname)) {
    if (!/stork|farm-records|writes|care-log|queries/.test(file)) continue;
    const source = readFileSync(file, "utf8");
    const patterns = [
      new RegExp(`read\\(\\s*"${table}"\\s*,\\s*"([^"]+)"`, "g"),
      new RegExp(`\\.from\\(\\s*["']${table}["']\\s*\\)[\\s\\S]{0,500}?\\.select\\(\\s*["']([^"']+)["']`, "g"),
    ];
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        const columns = match[1]
          .split(",")
          .map((column) => column.trim())
          .filter(Boolean);
        if (columns.includes("*")) misses.push(`${file}: *`);
        for (const column of columns) {
          const name = column.split(".").pop() ?? column;
          if (name.includes("(") || name === "notes(id" || name.startsWith("notes(")) continue;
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
