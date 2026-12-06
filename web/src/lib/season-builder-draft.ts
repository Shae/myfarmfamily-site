/** In-memory season builder draft. Stair-step keeps a bed per planting. Pure. */

import { clampTimes, clampWeeks, DEFAULT_WEEKS, seriesDates } from "./planting-series";
import { autoLabel, GROW_GREENHOUSE, GROW_INDOOR, harvestFromStart, METHOD_BOUGHT, METHOD_DIRECT, METHOD_START_INDOORS, METHOD_TRANSPLANT, nz, parseIso, todayIso } from "./season-dates";
import { CERT_NONE, indoorLeadDays, normalizeGrowRoomMethod } from "./season-builder-windows";
import { normalizePlace, PLACE_GREENHOUSE, PLACE_GROW_ROOM } from "./season-builder-place";

export type DraftRow = {
  index: number;
  startedOn: string;
  moveOutOn: string;
  harvestStart: string;
  harvestEnd: string;
  areaId: string;
  areaIds: string[];
  seedLotId: string;
  seriesId: string;
  seriesIndex: number;
  growingMethod: string;
  label: string;
  datePinned: boolean;
};

export class SeasonBuilderDraft {
  plantTypeId = "";
  plantName = "";
  category = "";
  method = METHOD_DIRECT;
  growRoom = false;
  greenhouse = false;
  methodUserPicked = false;
  growingMethod = "";
  startedOn = "";
  stairStep = false;
  everyWeeks = DEFAULT_WEEKS;
  times = 4;
  seedLotId = "";
  plantCount = 1;
  stockMode = "";
  packetDays = 0;
  certainty = CERT_NONE;
  private _rows: DraftRow[] = [];

  rows(): DraftRow[] {
    return this._rows;
  }

  /** Replace the bed rows after a remount. Copies the ids so later edits do not share the snapshot. */
  restoreRows(rows: DraftRow[] | null | undefined): void {
    this._rows = (rows ?? []).map((row, index) => ({
      ...row,
      index,
      areaIds: [...(row.areaIds ?? [])],
    }));
  }

  setArea(index: number, areaId: string | null | undefined, growingMethod?: string | null): void {
    const ids = nz(areaId) ? [nz(areaId)] : [];
    this.setAreas(index, ids, growingMethod);
  }

  setAreas(index: number, areaIds: string[] | null | undefined, growingMethod?: string | null): void {
    if (index < 0 || index >= this._rows.length) return;
    setAreaIds(this._rows[index], areaIds);
    if (growingMethod != null) this._rows[index].growingMethod = growingMethod;
  }

  sameAsAbove(index: number): void {
    if (index <= 0 || index >= this._rows.length) return;
    setAreaIds(this._rows[index], this._rows[index - 1].areaIds);
    this._rows[index].growingMethod = this._rows[index - 1].growingMethod;
  }

  place(): string {
    if (this.growRoom) return PLACE_GROW_ROOM;
    if (this.greenhouse) return PLACE_GREENHOUSE;
    return "outside";
  }

  setPlace(place: string | null | undefined): void {
    const p = normalizePlace(place);
    this.growRoom = p === PLACE_GROW_ROOM;
    this.greenhouse = p === PLACE_GREENHOUSE;
  }

  generate(fields: unknown, areaName: string | null | undefined): DraftRow[] {
    const kept = this._rows.map((row) => ({
      ids: [...row.areaIds],
      grow: row.growingMethod,
      start: row.startedOn,
      pinned: row.datePinned,
    }));
    this._rows = [];
    let first = parseIso(this.startedOn);
    if (!first) first = todayIso();
    if (this.growRoom) {
      this.greenhouse = false;
      this.method = normalizeGrowRoomMethod(this.method);
    } else if (this.greenhouse) {
      this.growRoom = false;
    }
    let n: number;
    let weeks: number;
    if (this.stairStep) {
      n = clampTimes(this.times);
      weeks = clampWeeks(this.everyWeeks);
    } else {
      n = 1;
      weeks = DEFAULT_WEEKS;
    }
    this.times = this.stairStep ? n : 1;
    this.everyWeeks = weeks;
    const starts = n === 1 ? [first] : seriesDates(first, weeks, n);
    const seriesId = starts.length >= 2 ? crypto.randomUUID() : "";
    const indoorDays = indoorLeadDays(fields, this.growRoom, this.method);
    let grow = this.growingMethod;
    if (this.growRoom) grow = grow || GROW_INDOOR;
    else if (this.greenhouse) grow = grow || GROW_GREENHOUSE;
    for (let i = 0; i < starts.length; i++) {
      const row = emptyRow(i);
      if (i > 0 && i < kept.length && kept[i].pinned && kept[i].start) {
        row.startedOn = kept[i].start;
        row.datePinned = true;
      } else {
        row.startedOn = starts[i];
        row.datePinned = false;
      }
      row.seriesId = seriesId;
      row.seriesIndex = i;
      row.seedLotId = this.seedLotId;
      row.growingMethod = grow;
      if (i < kept.length) setAreaIds(row, kept[i].ids);
      if (i < kept.length && kept[i].grow) row.growingMethod = kept[i].grow;
      if (!this.growRoom && this.method === METHOD_START_INDOORS && indoorDays > 0) {
        row.moveOutOn = addIso(row.startedOn, indoorDays);
      } else if (!this.growRoom && (this.method === METHOD_BOUGHT || this.method === METHOD_TRANSPLANT)) {
        row.moveOutOn = row.startedOn;
      }
      const harvest = harvestFromStart(row.startedOn, this.method, fields);
      row.harvestStart = harvest?.start ?? "";
      row.harvestEnd = harvest?.end ?? "";
      row.label = autoLabel(this.plantName, nz(areaName), row.startedOn);
      this._rows.push(row);
    }
    return this._rows;
  }
}

function emptyRow(index: number): DraftRow {
  return {
    index,
    startedOn: "",
    moveOutOn: "",
    harvestStart: "",
    harvestEnd: "",
    areaId: "",
    areaIds: [],
    seedLotId: "",
    seriesId: "",
    seriesIndex: 0,
    growingMethod: "",
    label: "",
    datePinned: false,
  };
}

function setAreaIds(row: DraftRow, ids: string[] | null | undefined): void {
  row.areaIds = [];
  if (ids) {
    for (const id of ids) {
      const v = nz(id);
      if (v && !row.areaIds.includes(v)) row.areaIds.push(v);
    }
  }
  row.areaId = row.areaIds[0] ?? "";
}

function addIso(day: string, days: number): string {
  const parsed = parseIso(day);
  if (!parsed) return "";
  const [year, month, date] = parsed.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}
