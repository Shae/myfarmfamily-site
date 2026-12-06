/** One date-apply path for drag, nudge, and the picker. Pure. */

import { addDays, parseIso, todayIso } from "./season-dates";
import { clampDay, type CalendarSpan } from "./calendar-span";
import type { SeasonBuilderDraft } from "./season-builder-draft";
import { forDraft, type ViabilityResult } from "./season-builder-viability";
import type { WindowsSnapshot } from "./season-builder-windows";

export type DateApplyResult = { applied: string; viability: ViabilityResult[] };

export function clampStart(day: string | null | undefined, today: string | null | undefined, span: CalendarSpan | null | undefined): string {
  const now = parseIso(today) || todayIso();
  let out = parseIso(day) || now;
  if (out < now) out = now;
  if (span) out = clampDay(span, out);
  return out;
}

export function applyDate(
  draft: SeasonBuilderDraft,
  index: number,
  day: string | null | undefined,
  today: string | null | undefined,
  fields: unknown,
  span: CalendarSpan | null | undefined,
  snap: WindowsSnapshot | null | undefined,
): DateApplyResult {
  const next = clampStart(day, today, span);
  if (index <= 0) {
    draft.startedOn = next;
    for (const row of draft.rows()) row.datePinned = false;
  } else {
    if (draft.rows().length === 0) {
      if (!draft.startedOn) draft.startedOn = next;
      draft.generate(fields, "");
    }
    if (index < draft.rows().length) {
      draft.rows()[index].startedOn = next;
      draft.rows()[index].datePinned = true;
    }
  }
  draft.generate(fields, "");
  let applied = next;
  if (index > 0 && index < draft.rows().length) applied = draft.rows()[index].startedOn;
  else if (draft.rows().length > 0) applied = draft.rows()[0].startedOn;
  return { applied, viability: forDraft(draft, snap) };
}

export function nudgeDate(
  draft: SeasonBuilderDraft,
  index: number,
  days: number,
  today: string | null | undefined,
  fields: unknown,
  span: CalendarSpan | null | undefined,
  snap: WindowsSnapshot | null | undefined,
): DateApplyResult {
  let cur = currentStart(draft, index);
  if (!cur) cur = parseIso(today) || todayIso();
  return applyDate(draft, index, addDays(cur, days), today, fields, span, snap);
}

export function previewStarts(
  draft: SeasonBuilderDraft,
  index: number,
  days: number,
  today: string | null | undefined,
  span: CalendarSpan | null | undefined,
): string[] {
  const cur = currentStart(draft, index);
  const shifted = cur ? addDays(cur, days) : (parseIso(today) || todayIso());
  const next = clampStart(shifted, today, span);
  const rows = draft.rows();
  if (rows.length === 0) return [next];
  const weeks = Math.max(1, draft.everyWeeks);
  const out: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (index <= 0) {
      if (i === 0) out.push(next);
      else if (rows[i].datePinned) out.push(rows[i].startedOn);
      else out.push(addDays(next, i * weeks * 7));
    } else if (i === index) {
      out.push(next);
    } else {
      out.push(rows[i].startedOn);
    }
  }
  return out;
}

export function currentStart(draft: SeasonBuilderDraft, index: number): string {
  if (index <= 0) return draft.startedOn;
  const rows = draft.rows();
  if (index < rows.length) return rows[index].startedOn;
  return draft.startedOn;
}
