/** Step, back, and where-it-grows toggle. Pure. */

import { METHOD_DIRECT, nz, parseIso, todayIso } from "./season-dates";
import { GROW_GREENHOUSE, GROW_INDOOR, greenhouseCode, growRoomCode } from "./season-dates";
import type { SeasonBuilderDraft } from "./season-builder-draft";
import {
  areasForPlace,
  defaultStart,
  normalizeGrowRoomMethod,
  normalizeMethod,
  type MethodCard,
  type WindowsSnapshot,
} from "./season-builder-windows";
import { preferViable } from "./season-builder-viability";
import type { GardenArea } from "./garden-calendar";
import { methods, methodsFor, normalizePlace, PLACE_GREENHOUSE, PLACE_GROW_ROOM, PLACE_OUTSIDE } from "./season-builder-place";

export const STEP_PLANT = 0;
export const STEP_METHOD = 1;
export const STEP_CALENDAR = 2;
export const STEP_BEDS = 3;
export const STEP_COUNT = 4;

export { methods, methodsFor, normalizePlace, PLACE_GREENHOUSE, PLACE_GROW_ROOM, PLACE_OUTSIDE };

export function nextStep(step: number): number {
  if (step < STEP_PLANT) return STEP_PLANT;
  if (step >= STEP_BEDS) return STEP_BEDS;
  return step + 1;
}

export function previousStep(step: number): number {
  if (step <= STEP_PLANT) return STEP_PLANT;
  if (step > STEP_BEDS) return STEP_BEDS;
  return step - 1;
}

export function isFirst(step: number): boolean {
  return step <= STEP_PLANT;
}

export function isLast(step: number): boolean {
  return step >= STEP_BEDS;
}

export function dotIndex(step: number): number {
  if (step <= STEP_PLANT) return 0;
  if (step === STEP_METHOD) return 1;
  if (step === STEP_CALENDAR) return 2;
  return 3;
}

export function hasChoices(draft: SeasonBuilderDraft | null | undefined): boolean {
  if (!draft) return false;
  if (nz(draft.plantTypeId)) return true;
  if (draft.growRoom || draft.greenhouse) return true;
  if (draft.startedOn) return true;
  if (draft.stairStep) return true;
  if (draft.packetDays > 0) return true;
  return draft.rows().some((row) => row.areaIds.length > 0);
}

export function setGrowRoom(draft: SeasonBuilderDraft, growRoom: boolean, areas: GardenArea[] | null): void {
  setPlace(draft, growRoom ? PLACE_GROW_ROOM : PLACE_OUTSIDE, areas);
}

export function setPlace(draft: SeasonBuilderDraft, place: string | null | undefined, areas: GardenArea[] | null): void {
  const next = normalizePlace(place);
  draft.setPlace(next);
  if (next === PLACE_GROW_ROOM) {
    draft.growingMethod = GROW_INDOOR;
    if (!methodOk(draft.method, methodsFor(next, false))) {
      draft.method = normalizeGrowRoomMethod(draft.method);
      draft.methodUserPicked = false;
    }
  } else if (next === PLACE_GREENHOUSE) {
    draft.growingMethod = GROW_GREENHOUSE;
    if (!methodOk(draft.method, methodsFor(next, true))) {
      draft.method = METHOD_DIRECT;
      draft.methodUserPicked = false;
    }
  } else {
    if (growRoomCode(draft.growingMethod) || greenhouseCode(draft.growingMethod)) draft.growingMethod = "";
    if (!methodOk(draft.method, methodsFor(next, true))) {
      draft.method = METHOD_DIRECT;
      draft.methodUserPicked = false;
    }
  }
  const fit = areasForPlace(areas, next);
  const ok = new Set(fit.map((area) => area.id).filter(Boolean));
  const rows = draft.rows();
  for (let i = 0; i < rows.length; i++) {
    const keep: string[] = [];
    let grow = "";
    for (const id of rows[i].areaIds) {
      if (!ok.has(id)) continue;
      keep.push(id);
      if (!grow) {
        const area = fit.find((item) => item.id === id);
        if (area) grow = growingOf(area);
      }
    }
    draft.setAreas(i, keep, grow);
  }
}

export function defaultMethod(cards: MethodCard[] | null | undefined): string {
  if (!cards || cards.length === 0) return "";
  let first = "";
  let best = "";
  for (const card of cards) {
    if (card.dimmed) continue;
    if (!first) first = card.method;
    if (card.best) best = card.method;
  }
  return best || first;
}

export function methodAvailable(cards: MethodCard[] | null | undefined, method: string | null | undefined): boolean {
  const m = method ?? "";
  if (!m || !cards) return false;
  return cards.some((card) => card.method === m && !card.dimmed);
}

export function ensureMethod(draft: SeasonBuilderDraft, cards: MethodCard[] | null | undefined): void {
  if (draft.methodUserPicked && methodAvailable(cards, draft.method)) return;
  draft.method = defaultMethod(cards);
  draft.methodUserPicked = false;
}

export function pickMethod(draft: SeasonBuilderDraft, method: string | null | undefined): void {
  const m = method ?? "";
  draft.method = m;
  draft.methodUserPicked = Boolean(m);
}

export function ensureStart(draft: SeasonBuilderDraft, snap: WindowsSnapshot, today?: string): string {
  const now = parseIso(today) || todayIso();
  if (!draft.startedOn) draft.startedOn = defaultStart(snap, now);
  else if (draft.startedOn < now) draft.startedOn = now;
  draft.startedOn = preferViable(draft.startedOn, draft.method, draft.place(), snap, now) || draft.startedOn;
  if (draft.startedOn && draft.startedOn < now) draft.startedOn = now;
  return draft.startedOn;
}

function methodOk(method: string | null | undefined, allowed: string[]): boolean {
  const m = method ?? "";
  return Boolean(m) && allowed.includes(m);
}

function growingOf(area: GardenArea): string {
  const raw = area.profile && typeof area.profile === "object" && !Array.isArray(area.profile)
    ? (area.profile as Record<string, unknown>).growing_method
    : null;
  const value = raw && typeof raw === "object" && raw !== null && "v" in raw
    ? String((raw as { v: unknown }).v ?? "")
    : String(raw ?? "");
  return value.trim().toLowerCase();
}

export { normalizeMethod };
