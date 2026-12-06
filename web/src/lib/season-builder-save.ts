/** Turns a season-builder draft into one batch of planting rows and an undo set. Pure. */

import { autoLabel, growingNormalize, harvestFromStart, METHOD_DIRECT, nz, parseIso, STAGE_PLANNED, statusForStage, UNIT_PLANTS } from "./season-dates";
import { GROW_GREENHOUSE, GROW_INDOOR } from "./season-dates";
import { normalizeGrowRoomMethod, normalizeMethod } from "./season-builder-windows";
import type { SeasonBuilderDraft } from "./season-builder-draft";

export type SavedPlanting = {
  id: string;
  userId: string;
  plantTypeId: string;
  areaId: string;
  method: string;
  growingMethod: string;
  startedOn: string;
  harvestStart: string;
  harvestEnd: string;
  targetHarvestOn: string;
  seedLotId: string;
  seriesId: string;
  seriesIndex: number;
  stage: string;
  status: string;
  unit: string;
  countStart: number;
  countNow: number;
  label: string;
};

export type SaveBatch = {
  plantings: SavedPlanting[];
  undoIds: string[];
  placementIds: string[];
};

export type BedGroup = { areaId: string; plantingIds: string[] };

export function emptyBatch(): SaveBatch {
  return { plantings: [], undoIds: [], placementIds: [] };
}

export function fromDraft(
  draft: SeasonBuilderDraft | null | undefined,
  fields: unknown,
  userId: string | null | undefined,
  today: string | null | undefined,
  newId: () => string = () => crypto.randomUUID(),
): SaveBatch {
  const rows: SavedPlanting[] = [];
  const ids: string[] = [];
  if (!draft || !nz(draft.plantTypeId)) return { plantings: rows, undoIds: ids, placementIds: [] };
  let planned = draft.rows();
  if (planned.length === 0) {
    draft.generate(fields, "");
    planned = draft.rows();
  }
  const now = parseIso(today) || new Date().toISOString().slice(0, 10);
  const uid = userId ?? "";
  let multiBed = planned.some((step) => step.areaIds.length > 1);
  let seriesId = planned.length ? nz(planned[0].seriesId) : "";
  if (!seriesId && multiBed) seriesId = newId();
  for (const step of planned) {
    if (!step || !parseIso(step.startedOn)) continue;
    let beds = step.areaIds;
    if (beds.length === 0) beds = [""];
    let rowSeries = nz(step.seriesId);
    if (!rowSeries) rowSeries = beds.length > 1 ? seriesId : "";
    for (const areaId of beds) {
      const method = draft.growRoom ? normalizeGrowRoomMethod(draft.method) : normalizeMethod(draft.method);
      let grow = growingNormalize(step.growingMethod || draft.growingMethod);
      if (!grow && draft.greenhouse) grow = GROW_GREENHOUSE;
      if (!grow && draft.growRoom) grow = GROW_INDOOR;
      let start = parseIso(step.startedOn);
      if (start < now) start = now;
      const shifted = start !== parseIso(step.startedOn);
      let harvestStart = "";
      let harvestEnd = "";
      let target = "";
      if (shifted) {
        const harvest = harvestFromStart(start, method, fields);
        harvestStart = harvest?.start ?? "";
        harvestEnd = harvest?.end ?? "";
        target = harvestStart;
      } else {
        harvestStart = parseIso(step.harvestStart);
        harvestEnd = parseIso(step.harvestEnd);
        target = harvestStart;
      }
      if (!harvestStart && !harvestEnd) {
        const harvest = harvestFromStart(start, method, fields);
        harvestStart = harvest?.start ?? "";
        harvestEnd = harvest?.end ?? "";
      }
      let label = nz(step.label);
      if (!label) label = autoLabel(draft.plantName, "", start);
      const n = Math.max(1, draft.plantCount);
      const id = newId();
      rows.push({
        id,
        userId: uid,
        plantTypeId: draft.plantTypeId,
        areaId: nz(areaId),
        method,
        growingMethod: grow,
        startedOn: start,
        harvestStart,
        harvestEnd,
        targetHarvestOn: target,
        seedLotId: nz(step.seedLotId || draft.seedLotId),
        seriesId: rowSeries,
        seriesIndex: step.seriesIndex,
        stage: STAGE_PLANNED,
        status: statusForStage(STAGE_PLANNED),
        unit: UNIT_PLANTS,
        countStart: n,
        countNow: n,
        label,
      });
      ids.push(id);
    }
  }
  return { plantings: rows, undoIds: ids, placementIds: [] };
}

export function groupsByBed(plantings: SavedPlanting[] | null | undefined): BedGroup[] {
  if (!plantings) return [];
  const order: string[] = [];
  const ids = new Map<string, string[]>();
  for (const row of plantings) {
    const area = nz(row.areaId);
    if (!area) continue;
    if (!ids.has(area)) {
      ids.set(area, []);
      order.push(area);
    }
    ids.get(area)!.push(nz(row.id));
  }
  return order.map((area) => ({ areaId: area, plantingIds: ids.get(area) ?? [] }));
}

export function placementIdsFor(
  plantingIds: string[] | null | undefined,
  placements: { id: string; plantingId: string; live?: boolean }[] | null | undefined,
): string[] {
  if (!plantingIds || plantingIds.length === 0 || !placements) return [];
  const want = new Set(plantingIds.filter(Boolean));
  const out: string[] = [];
  for (const row of placements) {
    if (!row || row.live === false) continue;
    if (want.has(nz(row.plantingId))) out.push(row.id);
  }
  return out;
}

export { METHOD_DIRECT };
