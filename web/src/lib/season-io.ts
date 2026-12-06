/** Season planner and builder writes. Frost RPC, planting batch, rollback. */

import { frostFromLookup, mergeLookup, parseFrost, writeFrost, type Frost } from "./garden-calendar";
import { LABEL_MAX, nz, parseIso } from "./season-dates";
import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import { saveAreaRecord, savePlanting, stampPlant, type WriteResult } from "./writes";
import type { SavedPlanting } from "./season-builder-save";

export const SHIFT_UNDO_MS = 2750;

export function seasonPlantingPayload(row: SavedPlanting, now: string): Record<string, unknown> {
  return {
    id: row.id,
    user_id: row.userId,
    plant_type_id: row.plantTypeId,
    area_id: blank(row.areaId),
    label: nz(row.label).slice(0, LABEL_MAX),
    started_on: blank(row.startedOn),
    method: blank(row.method),
    count_start: row.countStart,
    count_now: row.countNow,
    unit: row.unit || "plants",
    stage: row.stage || "Planned",
    seed_lot_id: blank(row.seedLotId),
    expected_harvest_start: blank(row.harvestStart),
    expected_harvest_end: blank(row.harvestEnd),
    status: row.status || "active",
    growing_method: blank(row.growingMethod),
    series_id: nz(row.seriesId),
    series_index: Math.min(99, Math.max(0, row.seriesIndex)),
    target_harvest_on: parseIso(row.targetHarvestOn),
    stock_used: 0,
    archived_at: null,
    removed_at: null,
    created_at: now,
    updated_at: now,
  };
}

export async function lookupFrostForPostal(postal: string): Promise<{ frost: Frost; found: boolean; error: string }> {
  if (readPreview()) return { frost: frostFromLookup({ found: false }), found: false, error: "This preview does not look up frost." };
  const zip = nz(postal);
  if (!zip) return { frost: frostFromLookup({ found: false }), found: false, error: "Enter a ZIP code." };
  const { data, error } = await getSupabase().rpc("garden_frost_for_postal", { p_postal: zip });
  if (error) return { frost: frostFromLookup({ found: false }), found: false, error: "Couldn't look up frost for that ZIP." };
  const looked = frostFromLookup(data);
  return { frost: looked, found: Boolean(looked.lastSpring && looked.firstFall), error: "" };
}

export async function saveMergedFrost(place: { id: string; profile: unknown }, looked: Frost): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const current = parseFrost(place.profile);
  const merged = mergeLookup(current, { ...looked, lookupAttempted: true });
  merged.lookupAttempted = true;
  const { error } = await getSupabase().from("locations").update({ profile_fields: writeFrost(place.profile, merged) }).eq("id", place.id);
  if (error) return { ok: false, message: "Couldn't save those frost dates." };
  return { ok: true };
}

export async function saveSeasonPlanting(row: SavedPlanting): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!nz(row.plantTypeId)) return { ok: false, message: "Choose a plant type." };
  const userId = row.userId || (await currentUserId());
  if (!userId) return { ok: false, message: "Sign in to save a planting." };
  const now = new Date().toISOString();
  const full = seasonPlantingPayload({ ...row, userId }, now);
  const insertOnly = ["id", "user_id", "created_at"];
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(full)) {
    if (!insertOnly.includes(key)) changes[key] = value;
  }
  const db = getSupabase();
  const updated = await db.from("plantings").update(changes).eq("id", row.id).select("id");
  if (updated.error) return { ok: false, message: updated.error.message || "Couldn't save that planting." };
  if (Array.isArray(updated.data) && updated.data.length > 0) return { ok: true };
  const inserted = await db.from("plantings").insert(full).select("id");
  if (inserted.error) return { ok: false, message: inserted.error.message || "Couldn't save that planting." };
  return { ok: true };
}

export async function saveSeasonBatch(rows: SavedPlanting[]): Promise<{ ok: true; ids: string[] } | { ok: false; message: string }> {
  const saved: string[] = [];
  for (const row of rows) {
    const result = await saveSeasonPlanting(row);
    if (!result.ok) {
      await removeSeasonPlantings(saved);
      return result;
    }
    saved.push(row.id);
  }
  return { ok: true, ids: saved };
}

export async function removeSeasonPlantings(ids: string[]): Promise<void> {
  for (const id of ids) {
    if (id) await stampPlant("plantings", id, "trash");
  }
}

export async function persistPlantingShift(
  rows: {
    id: string;
    typeId: string;
    label?: string;
    areaId?: string;
    method?: string;
    stage?: string;
    status?: string;
    countStart?: number;
    unit?: string;
    growingMethod?: string;
    seriesId?: string;
    seriesIndex?: number;
    startedOn: string;
    harvestStart: string;
    harvestEnd: string;
    targetHarvestOn?: string;
    notes?: string;
    endedOn?: string;
  }[],
): Promise<WriteResult> {
  for (const row of rows) {
    const result = await savePlanting({
      id: row.id,
      plantTypeId: row.typeId,
      label: row.label,
      areaId: row.areaId,
      method: row.method,
      stage: row.stage,
      status: row.status,
      countStart: row.countStart,
      unit: row.unit,
      growingMethod: row.growingMethod,
      seriesId: row.seriesId,
      seriesIndex: row.seriesIndex,
      startedOn: row.startedOn,
      expectedHarvestStart: row.harvestStart,
      expectedHarvestEnd: row.harvestEnd,
      targetHarvestOn: row.targetHarvestOn,
      notes: row.notes,
      endedOn: row.endedOn,
    });
    if (!result.ok) return result;
  }
  return { ok: true };
}

export async function restoreSeasonPlantings(ids: string[]): Promise<void> {
  for (const id of ids) {
    if (id) await stampPlant("plantings", id, "restore");
  }
}

export async function loadPlacementsFor(plantingIds: string[]): Promise<{ id: string; plantingId: string; live: boolean }[]> {
  const ids = plantingIds.filter(Boolean);
  if (ids.length === 0 || readPreview()) return [];
  const { data, error } = await getSupabase()
    .from("bed_placements")
    .select("id,planting_id,status,deleted_at")
    .in("planting_id", ids)
    .is("deleted_at", null)
    .limit(400);
  if (error || !Array.isArray(data)) return [];
  return data.map((row) => {
    const item = row as Record<string, unknown>;
    return {
      id: String(item.id ?? ""),
      plantingId: String(item.planting_id ?? ""),
      live: String(item.status ?? "") !== "removed",
    };
  });
}

/** SeasonBuilderFragment.createPlaceArea. Writes only when the user confirms Add. */
export async function addBuilderArea(input: {
  locationId: string;
  name: string;
  place: "greenhouse" | "grow_room";
}): Promise<WriteResult> {
  if (!input.locationId) return { ok: false, message: "Add a Place first, then you can add a grow room." };
  const house = input.place === "greenhouse";
  const id = crypto.randomUUID();
  const saved = await saveAreaRecord({
    id,
    locationId: input.locationId,
    name: input.name.trim() || (house ? "Greenhouse" : "Grow room"),
    typeId: house ? "area_greenhouse" : "area_room",
    icon: house ? "ic_area_greenhouse" : "ic_area_room",
  });
  if (!saved.ok) {
    return {
      ok: false,
      message: saved.message === "This preview does not save."
        ? saved.message
        : house
          ? "Could not add a greenhouse. Staying on Outside garden."
          : "Could not add a grow room. Staying on Outside garden.",
    };
  }
  const at = Date.now();
  const { error } = await getSupabase().from("areas").update({
    profile_fields: {
      growing_method: { v: house ? "greenhouse" : "indoor", t: at },
      growing: { v: "true", t: at },
    },
  }).eq("id", id);
  if (error) {
    return {
      ok: false,
      message: house
        ? "Could not add a greenhouse. Staying on Outside garden."
        : "Could not add a grow room. Staying on Outside garden.",
    };
  }
  return { ok: true };
}

async function currentUserId(): Promise<string> {
  const { data } = await getSupabase().auth.getUser();
  return data.user?.id ?? "";
}

function blank(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  return text || null;
}
