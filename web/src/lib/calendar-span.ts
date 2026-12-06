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
 * Month text on the garden chart.
 * SeasonPlannerView.onDraw measures the short and full strings, then CalendarLayout.monthLabel
 * draws java.time TextStyle.SHORT ("Jan"), FULL ("January"), or NARROW ("J").
 * The web chart always uses the short name so a wider cell never switches to "January".
 * The year stays off this label. CalendarLayout.yearMarkerText is a separate string, and a year
 * marker on the same row collides with the month name.
 */
export function chartMonthLabel(month: number): string {
  return monthName(month, "short");
}

/** CalendarLayout.monthLabelStyle. The chart does not use this mix; it stays on the short name. */
export function monthLabelStyle(view: CalView, wide: boolean, monthWidth: number, month: number): MonthStyle {
  if (view === "year" && !wide) return "narrow";
  const room = monthWidth - 8;
  if (room >= monthName(month, "full").length * 7.2) return "full";
  if (room >= monthName(month, "short").length * 7.2) return "short";
  return "narrow";
}

export function visibleDays(view: CalView, yearLength: number): number {
  if (view === "month") return MONTH_DAYS;
  if (view === "season") return SEASON_DAYS;
  return Math.max(365, yearLength);
}
