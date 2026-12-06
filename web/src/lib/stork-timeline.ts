import { addDays, DAY_MS, dayStart, nzDate, startMillis } from "./breeding-dates";
import { breedingActive, breedingId, gestation, returnToHeat, ultrasoundWindows, type AnimalLike, type BreedingLike, type PregCheckLike } from "./stork-watch";
import {
  COLOR_DUE,
  COLOR_EVENT,
  COLOR_HEAT,
  COLOR_MARK,
  COLOR_OTHER_DUE,
  COLOR_PREGNANCY,
  COLOR_RETURN,
  COLOR_ULTRASOUND,
  emptyRow,
  LAYER_EVENT,
  LAYER_HISTORY,
  pack,
  type TimelineColor,
  type TimelineRow,
} from "./timeline";

export const ICON_STORK = "stork";
export const ICON_HEAT = "sun";
export const ICON_CHECK = "stethoscope";
export const ICON_TEMP = "thermometer";
export const ICON_PROGESTERONE = "clipboard";

export const KIND_PREGNANCY = "pregnancy";
export const KIND_DUE = "due";
export const KIND_OTHER_DUE = "other_due";
export const KIND_HEAT = "heat";
export const KIND_RETURN_HEAT = "return_heat";
export const KIND_ULTRASOUND = "ultrasound";

export const PACK_GAP_MS = 3 * DAY_MS;

export type StorkTimelineLabels = {
  pregnancy: string;
  due: string;
  otherDue: string;
  heat: string;
  returnHeat: string;
  ultrasound: string;
  marks: string;
  breeding: (row: BreedingLike) => string;
};

export const DEFAULT_STORK_LABELS: StorkTimelineLabels = {
  pregnancy: "Pregnancy",
  due: "Due window",
  otherDue: "Due if %s took",
  heat: "Bred heat",
  returnHeat: "Return-to-heat watch",
  ultrasound: "Ultrasound window",
  marks: "Checks and readings",
  breeding: (row) => String(row.sire_name ?? "").trim(),
};

export type ReadingLike = {
  id?: unknown;
  kind?: unknown;
  body?: unknown;
  happened_at?: unknown;
  created_at?: unknown;
};

export type EventLike = {
  id?: unknown;
  title?: unknown;
  icon?: unknown;
  allDay?: boolean;
  startMillis: number;
};

export function windowKind(itemId: string | null | undefined): string {
  const id = itemId ?? "";
  const colon = id.indexOf(":");
  return colon < 0 ? id : id.slice(0, colon);
}

export function windowBreedingId(itemId: string | null | undefined): string {
  const id = itemId ?? "";
  const colon = id.indexOf(":");
  return colon < 0 ? "" : id.slice(colon + 1);
}

export function windowDays(row: TimelineRow): number {
  const a = dayStart(Math.min(row.windowStart, row.windowEnd));
  const b = dayStart(Math.max(row.windowStart, row.windowEnd));
  return Math.max(1, Math.round((b - a) / DAY_MS) + 1);
}

export function storkTimelineRows(
  hub: BreedingLike,
  candidates: BreedingLike[] | null | undefined,
  female: AnimalLike | null | undefined,
  checks: PregCheckLike[] | null | undefined,
  readings: ReadingLike[] | null | undefined,
  events: EventLike[] | null | undefined,
  labels: StorkTimelineLabels = DEFAULT_STORK_LABELS,
): TimelineRow[] {
  const out: TimelineRow[] = [];
  const bred = nzDate(hub.bred_start);
  if (!bred) return out;
  const animalId = String(hub.female_pet_id ?? "");
  const total = gestation(hub);
  const dueStart = nzDate(hub.due_start);
  let dueEnd = nzDate(hub.due_end);
  if (!dueEnd) dueEnd = dueStart;
  const bandEnd = dueEnd || (total > 0 ? addDays(bred, total) : "");
  if (bandEnd) out.push(range(animalId, labels.pregnancy, ICON_STORK, COLOR_PREGNANCY, bred, bandEnd, KIND_PREGNANCY));
  if (dueStart) out.push(range(animalId, labels.due, ICON_STORK, COLOR_DUE, dueStart, dueEnd, KIND_DUE));
  if (candidates && candidates.length > 1) {
    for (const other of candidates) {
      if (!other || breedingId(other) === breedingId(hub)) continue;
      const os = nzDate(other.due_start);
      const oe = nzDate(other.due_end);
      if (!os) continue;
      out.push(
        range(
          animalId,
          labels.otherDue.replace("%s", labels.breeding(other)),
          ICON_STORK,
          COLOR_OTHER_DUE,
          os,
          oe || os,
          `${KIND_OTHER_DUE}:${breedingId(other)}`,
        ),
      );
    }
  }
  const bredEnd = nzDate(hub.bred_end);
  out.push(range(animalId, labels.heat, ICON_HEAT, COLOR_HEAT, bred, bredEnd || bred, KIND_HEAT));
  const heat = breedingActive(hub) ? returnToHeat(female) : null;
  if (heat) {
    out.push(
      range(animalId, labels.returnHeat, ICON_HEAT, COLOR_RETURN, addDays(bred, heat[0]), addDays(bred, heat[1]), KIND_RETURN_HEAT),
    );
  }
  if (breedingActive(hub)) {
    for (const window of ultrasoundWindows(female)) {
      out.push(
        range(
          animalId,
          labels.ultrasound,
          ICON_CHECK,
          COLOR_ULTRASOUND,
          addDays(bred, window.from),
          addDays(bred, window.to),
          KIND_ULTRASOUND,
        ),
      );
    }
  }
  if (events) {
    for (const event of events) {
      if (!event || event.startMillis <= 0) continue;
      const row = emptyRow();
      row.layer = LAYER_EVENT;
      row.point = true;
      row.planId = String(event.id ?? "");
      row.animalId = animalId;
      row.name = String(event.title ?? "").trim();
      row.icon = String(event.icon ?? "").trim() || "calendar";
      row.windowStart = event.allDay ? dayStart(event.startMillis) : event.startMillis;
      row.windowEnd = row.windowStart;
      row.color = COLOR_EVENT;
      out.push(row);
    }
  }
  const marks = marksRow(animalId, labels.marks, checks, readings);
  if (marks) out.push(marks);
  pack(out, PACK_GAP_MS);
  return out;
}

function range(
  animalId: string,
  name: string,
  icon: string,
  color: TimelineColor,
  from: string,
  to: string,
  kind: string,
): TimelineRow {
  const row = emptyRow();
  row.itemId = kind;
  row.layer = LAYER_EVENT;
  row.point = false;
  row.animalId = animalId;
  row.name = name;
  row.icon = icon;
  row.color = color;
  const a = startMillis(from);
  const b = startMillis(to);
  row.windowStart = Math.min(a, b);
  row.windowEnd = Math.max(a, b);
  return row;
}

function toMillis(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  const parsed = Date.parse(String(value ?? ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function happenedAt(log: ReadingLike): number {
  const happened = toMillis(log.happened_at);
  return happened > 0 ? happened : toMillis(log.created_at);
}

function marksRow(
  animalId: string,
  name: string,
  checks: PregCheckLike[] | null | undefined,
  readings: ReadingLike[] | null | undefined,
): TimelineRow | null {
  const at: [number, number][] = [];
  const icons: string[] = [];
  const kinds: string[] = [];
  if (checks) {
    for (const check of checks) {
      const when = check ? startMillis(check.checked_on) : 0;
      if (when > 0) {
        at.push([when, icons.length]);
        icons.push(ICON_CHECK);
        kinds.push("pregnancy check");
      }
    }
  }
  if (readings) {
    for (const log of readings) {
      const when = log ? happenedAt(log) : 0;
      if (when > 0) {
        const temp = String(log.kind ?? "").trim().toLowerCase() === "temperature";
        at.push([when, icons.length]);
        icons.push(temp ? ICON_TEMP : ICON_PROGESTERONE);
        kinds.push(String(log.kind ?? "").trim());
      }
    }
  }
  if (at.length === 0) return null;
  at.sort((x, y) => x[0] - y[0]);
  const row = emptyRow();
  row.layer = LAYER_HISTORY;
  row.strip = true;
  row.point = true;
  row.animalId = animalId;
  row.name = name;
  row.icon = ICON_CHECK;
  row.color = COLOR_EVENT;
  row.stamps = at.map((item) => item[0]);
  row.stripIcons = at.map((item) => icons[item[1]]);
  row.stripKinds = at.map((item) => kinds[item[1]]);
  row.stripColors = at.map((item) => (icons[item[1]] === ICON_CHECK ? COLOR_EVENT : COLOR_DUE));
  row.windowStart = row.stamps[0];
  row.windowEnd = row.stamps[row.stamps.length - 1];
  return row;
}

export function windowMeaning(kind: string): string {
  switch (kind) {
    case KIND_PREGNANCY:
      return "The whole pregnancy, from the breeding to the end of the due window. The progress is counted from the first bred date.";
    case KIND_DUE:
      return "When she is expected to give birth, from the bred dates and the typical pregnancy length for her kind. Watch closely near the start of this window.";
    case KIND_OTHER_DUE:
      return "She was bred more than once. This is the due window if the other breeding is the one that took. A pregnancy check that says which one took clears it up.";
    case KIND_HEAT:
      return "The heat she was bred in: the days she was with the male or bred.";
    case KIND_RETURN_HEAT:
      return "When her next heat would come if this breeding did not take. Signs of heat now usually mean she is open; no heat is a good early sign.";
    case KIND_ULTRASOUND:
      return "The best days for an ultrasound or vet check to confirm the pregnancy for her kind. Schedule it here, then log the result as a check.";
    default:
      return "";
  }
}

export function windowWhenLine(from: string, to: string, today: string): string {
  const toStart = daysBetweenSafe(today, from);
  const toEnd = daysBetweenSafe(today, to);
  if (toStart > 0) return toStart === 1 ? "Starts tomorrow" : `Starts in ${toStart} days`;
  if (toEnd >= 0) {
    if (toEnd === 0) return "Today is the last day";
    return toEnd === 1 ? "Now · 1 day left" : `Now · ${toEnd} days left`;
  }
  const ago = -toEnd;
  return ago === 1 ? "Ended yesterday" : `Ended ${ago} days ago`;
}

function daysBetweenSafe(from: string, to: string): number {
  const a = startMillis(from);
  const b = startMillis(to);
  if (a <= 0 || b <= 0) return 0;
  return Math.round((b - a) / DAY_MS);
}
