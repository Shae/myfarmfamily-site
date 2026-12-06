/** Inclusive calendar range for the garden chart. Pure. */

import { addDays, daysBetween, lastDayOfMonth, ofYearMonthDay, parseIso, yearEnd, yearStart } from "./season-dates";

export type MonthMark = { year: number; month: number; startIndex: number; endIndex: number };
export type YearMark = { year: number; startIndex: number };

export type CalendarSpan = {
  startYear: number;
  yearCount: number;
  start: string;
  end: string;
};

export function ofYears(startYear: number, yearCount: number): CalendarSpan {
  const n = Math.max(1, yearCount);
  return {
    startYear,
    yearCount: n,
    start: yearStart(startYear),
    end: yearEnd(startYear + n - 1),
  };
}

export function currentAndNext(today?: string): CalendarSpan {
  const day = parseIso(today) || new Date().toISOString().slice(0, 10);
  return ofYears(Number(day.slice(0, 4)), 2);
}

export function lastYear(span: CalendarSpan): number {
  return span.startYear + span.yearCount - 1;
}

export function dayCount(span: CalendarSpan): number {
  return daysBetween(span.start, span.end) + 1;
}

export function dayIndex(span: CalendarSpan, date: string | null | undefined): number {
  if (!date) return 0;
  const i = daysBetween(span.start, parseIso(date) || span.start);
  if (i <= 0) return 0;
  const max = dayCount(span);
  if (i >= max) return max;
  return i;
}

export function dateAt(span: CalendarSpan, index: number): string {
  const last = Math.max(0, dayCount(span) - 1);
  const i = Math.max(0, Math.min(last, index));
  return addDays(span.start, i);
}

export function clampDay(span: CalendarSpan, date: string | null | undefined): string {
  const day = parseIso(date);
  if (!day || day < span.start) return span.start;
  if (day > span.end) return span.end;
  return day;
}

export function containsDay(span: CalendarSpan, date: string | null | undefined): boolean {
  const day = parseIso(date);
  return Boolean(day && day >= span.start && day <= span.end);
}

export function overlaps(span: CalendarSpan, from: string | null | undefined, to: string | null | undefined): boolean {
  const a0 = parseIso(from);
  const b0 = parseIso(to);
  if (!a0 || !b0) return false;
  const a = a0 <= b0 ? a0 : b0;
  const b = a0 <= b0 ? b0 : a0;
  return b >= span.start && a <= span.end;
}

export function months(span: CalendarSpan): MonthMark[] {
  const out: MonthMark[] = [];
  let year = span.startYear;
  let month = 1;
  const startMonth = Number(span.start.slice(5, 7));
  if (year === Number(span.start.slice(0, 4))) month = startMonth;
  while (true) {
    const cursor = ofYearMonthDay(year, month, 1);
    if (cursor > span.end) break;
    const monthStart = cursor < span.start ? span.start : cursor;
    let monthEnd = lastDayOfMonth(year, month);
    if (monthEnd > span.end) monthEnd = span.end;
    out.push({
      year,
      month,
      startIndex: dayIndex(span, monthStart),
      endIndex: dayIndex(span, addDays(monthEnd, 1)),
    });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    if (year > lastYear(span) + 1) break;
  }
  return out;
}

export function yearMarks(span: CalendarSpan): YearMark[] {
  const out: YearMark[] = [];
  for (let y = span.startYear + 1; y <= lastYear(span); y++) {
    out.push({ year: y, startIndex: dayIndex(span, yearStart(y)) });
  }
  return out;
}

export function midIndex(mark: MonthMark): number {
  return mark.startIndex + Math.max(0, Math.floor((mark.endIndex - mark.startIndex) / 2));
}

export type CalView = "year" | "season" | "month";
export type CalSize = "s" | "m" | "l";
export type MonthStyle = "full" | "short" | "narrow";

/** CalendarLayout.SEASON_DAYS and MONTH_DAYS. */
export const SEASON_DAYS = 122;
export const MONTH_DAYS = 31;

const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NARROW = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export function nextCalSize(size: CalSize): CalSize {
  if (size === "s") return "m";
  if (size === "m") return "l";
  return "s";
}

export function monthName(month: number, style: MonthStyle): string {
  const index = Math.min(11, Math.max(0, month - 1));
  if (style === "full") return MONTH_FULL[index];
  if (style === "short") return MONTH_SHORT[index];
  return MONTH_NARROW[index];
}

/**
 * Month text on the garden chart when the cell is wide enough for three letters.
 * SeasonPlannerView.onDraw (around the month loop) measures the short and full strings, then
 * CalendarLayout.monthLabel draws SHORT ("Jan"), FULL ("January"), or NARROW ("J").
 * The web header stays on SHORT once it fits. CalendarLayout.yearMarkerText is a separate
 * string, and a year marker on the same row collides with a full month name.
 */
export function chartMonthLabel(month: number): string {
  return monthName(month, "short");
}

/** CalendarLayout.LABEL_MARGIN_PX. HarvestTimeline.LABEL_GAP_DP is the same 4px gap. */
export const LABEL_MARGIN_PX = 4;

/**
 * Nunito 700 at 12px (the 0.75rem header when the root is 16px).
 * Advance widths from @fontsource/nunito latin-700, so the box matches the ink.
 */
const MEASURED_LABEL_PX: Record<string, number> = {
  J: 4.25,
  F: 6.74,
  M: 10.42,
  A: 8.93,
  S: 7.57,
  O: 9.42,
  N: 8.98,
  D: 9.14,
  Jan: 17.83,
  Feb: 20.45,
  Mar: 21.68,
  Apr: 20.83,
  May: 23.29,
  Jun: 18.22,
  Jul: 15.02,
  Aug: 23.12,
  Sep: 21.28,
  Oct: 19.69,
  Nov: 22.21,
  Dec: 21.31,
  January: 42.36,
  September: 61.32,
};

/** Fallback when a string is not in the measured set. The old header estimate was 7.2px per letter. */
const MONTH_LABEL_CHAR_PX = 7.2;

export function monthLabelTextWidth(text: string): number {
  const measured = MEASURED_LABEL_PX[text];
  if (measured) return measured;
  return text.length * MONTH_LABEL_CHAR_PX;
}

/**
 * CalendarLayout.monthLabelStyle (CalendarLayout.java 154–171).
 * Year view on a narrow window (garden_cal_wide false, under sw600dp) is always NARROW.
 * Otherwise FULL, SHORT, or NARROW when the measured string fits in monthWidth − 8px.
 */
export function monthLabelStyle(view: CalView, wide: boolean, monthWidth: number, month: number): MonthStyle {
  if (view === "year" && !wide) return "narrow";
  const room = monthWidth - LABEL_MARGIN_PX * 2;
  if (room >= monthLabelTextWidth(monthName(month, "full"))) return "full";
  if (room >= monthLabelTextWidth(monthName(month, "short"))) return "short";
  return "narrow";
}

export type DrawnMonthLabel = {
  key: string;
  text: string;
  leftPct: number;
  widthPct: number;
};

/**
 * Header labels for one chart track.
 * Style: CalendarLayout.monthLabelStyle, then capped at SHORT (see chartMonthLabel).
 * Place: SeasonPlannerView draws each label centered on the month (Paint.Align.CENTER at midIndex).
 * PlantCalendarStrip uses the same center and TextStyle.NARROW when the strip is only a year bar.
 * Collision: HarvestTimelineView.drawRulerLabels skips a label whose left edge is still inside
 * the previous label plus LABEL_GAP_DP. A short name that would touch steps down to NARROW first.
 */
export function chartMonthLabels(
  marks: MonthMark[],
  trackPx: number,
  dayTotal: number,
  view: CalView,
  wide: boolean,
): DrawnMonthLabel[] {
  if (!(dayTotal > 0)) return [];
  if (!(trackPx > 0)) {
    return marks.map((mark, index) => {
      const spanDays = Math.max(1, mark.endIndex - mark.startIndex);
      const style: MonthStyle = view === "year" && !wide ? "narrow" : "short";
      return {
        key: `${mark.year}-${mark.month}-${index}`,
        text: monthName(mark.month, style),
        leftPct: (mark.startIndex / dayTotal) * 100,
        widthPct: (spanDays / dayTotal) * 100,
      };
    });
  }
  const out: DrawnMonthLabel[] = [];
  let lastRight = Number.NEGATIVE_INFINITY;
  marks.forEach((mark, index) => {
    const spanDays = Math.max(0, mark.endIndex - mark.startIndex);
    const monthW = (spanDays / dayTotal) * trackPx;
    const center = (midIndex(mark) / dayTotal) * trackPx;
    let style = monthLabelStyle(view, wide, monthW, mark.month);
    if (style === "full") style = "short";
    let text = monthName(mark.month, style);
    let textW = monthLabelTextWidth(text);
    let left = center - textW / 2;
    if (left < lastRight + LABEL_MARGIN_PX && style !== "narrow") {
      text = monthName(mark.month, "narrow");
      textW = monthLabelTextWidth(text);
      left = center - textW / 2;
    }
    if (left < lastRight + LABEL_MARGIN_PX) return;
    out.push({
      key: `${mark.year}-${mark.month}-${index}`,
      text,
      leftPct: (left / trackPx) * 100,
      widthPct: (textW / trackPx) * 100,
    });
    lastRight = left + textW;
  });
  return out;
}

export function visibleDays(view: CalView, yearLength: number): number {
  if (view === "month") return MONTH_DAYS;
  if (view === "season") return SEASON_DAYS;
  return Math.max(365, yearLength);
}
