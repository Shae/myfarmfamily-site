import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import { bedTintIndex } from "./bed-tint";
import type { UnplacedPlanting } from "./bed-unplaced";

/** Thin plant-type and planting reads for the bed designer. Does not touch Plants pages. */

export const PLANT_TYPE_COLUMNS =
  "id,user_id,name,category,icon,photo_path,profile_fields,archived_at,bed_tint,species_key,card_name,variety_slug";

export const PLANTING_COLUMNS =
  "id,user_id,plant_type_id,area_id,label,started_on,method,count_start,count_now,unit,stage,status,archived_at,removed_at,notes";

export type BedPlantType = {
  id: string;
  userId: string;
  name: string;
  category: string;
  icon: string;
  photoPath: string;
  bedTint: number | null;
  speciesKey: string;
  cardName: string;
  companionKeys: string[];
  avoidKeys: string[];
  inRowIn: number | null;
  spreadMaxIn: number | null;
};

export async function loadBedPlantTypes(): Promise<BedPlantType[]> {
  if (readPreview()) {
    return [
      {
        id: "tomato",
        userId: "",
        name: "Tomato",
        category: "vegetable",
        icon: "",
        photoPath: "",
        bedTint: 3,
        speciesKey: "tomato",
        cardName: "Tomato",
        companionKeys: ["basil"],
        avoidKeys: ["fennel"],
        inRowIn: 18,
        spreadMaxIn: 24,
      },
    ];
  }
  const { data, error } = await getSupabase()
    .from("plant_types")
    .select(PLANT_TYPE_COLUMNS)
    .is("archived_at", null)
    .order("name")
    .limit(500);
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const item = row as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id : "";
    if (!id) return [];
    const fields = asObject(item.profile_fields);
    return [
      {
        id,
        userId: text(item.user_id),
        name: text(item.name) || text(item.card_name) || "Plant",
        category: text(item.category),
        icon: text(item.icon),
        photoPath: text(item.photo_path),
        bedTint: bedTintIndex(item.bed_tint),
        speciesKey: text(item.species_key),
        cardName: text(item.card_name),
        companionKeys: stringList(fields?.companions ?? fields?.companion),
        avoidKeys: stringList(fields?.avoid ?? fields?.avoids),
        inRowIn: numOrNull(fields?.in_row_in ?? fields?.spacing_in),
        spreadMaxIn: numOrNull(fields?.spread_max_in ?? fields?.spread_in),
      },
    ];
  });
}

export async function loadBedPlantings(areaId: string): Promise<UnplacedPlanting[]> {
  if (readPreview()) {
    return [
      {
        id: "p1",
        areaId,
        plantTypeId: "tomato",
        label: "Tomato",
        status: "active",
        method: "existing",
        stage: "Established",
        countNow: 2,
        countStart: 2,
        startedOn: "",
      },
    ];
  }
  if (!areaId) return [];
  const { data, error } = await getSupabase()
    .from("plantings")
    .select(PLANTING_COLUMNS)
    .eq("area_id", areaId)
    .is("archived_at", null)
    .limit(500);
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const item = row as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id : "";
    if (!id) return [];
    return [
      {
        id,
        areaId: text(item.area_id),
        plantTypeId: text(item.plant_type_id),
        label: text(item.label),
        status: text(item.status) || "active",
        method: text(item.method),
        stage: text(item.stage),
        countNow: num(item.count_now),
        countStart: num(item.count_start),
        startedOn: text(item.started_on),
        archivedAt: item.archived_at ? String(item.archived_at) : null,
        removedAt: item.removed_at ? String(item.removed_at) : null,
      },
    ];
  });
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && Boolean(item.trim()));
  if (typeof value === "string" && value.trim()) return value.split(",").map((part) => part.trim()).filter(Boolean);
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
