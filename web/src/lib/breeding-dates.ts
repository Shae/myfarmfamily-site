/** Local yyyy-MM-dd dates and due-range math for breedings (BreedingDates). */

export const DAY_MS = 86_400_000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function nzDate(raw: unknown): string {
  const text = String(raw ?? "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

export function ofMillis(millis: number): string {
  const when = millis > 0 ? new Date(millis) : new Date();
  const month = String(when.getMonth() + 1).padStart(2, "0");
  const day = String(when.getDate()).padStart(2, "0");
  return `${when.getFullYear()}-${month}-${day}`;
}

export function todayIso(today = new Date()): string {
  return ofMillis(today.getTime());
}

export function startMillis(iso: unknown): number {
  const text = nzDate(iso);
  if (!text) return 0;
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8, 10));
  return new Date(year, month - 1, day).getTime();
}

export function endExclusiveMillis(iso: unknown): number {
  const start = startMillis(iso);
  return start > 0 ? start + DAY_MS : 0;
}

export function dayStart(millis: number): number {
  const when = new Date(millis);
  return new Date(when.getFullYear(), when.getMonth(), when.getDate()).getTime();
}

export function addDays(iso: unknown, days: number): string {
  const text = nzDate(iso);
  if (!text) return "";
  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(5, 7));
  const day = Number(text.slice(8, 10));
  return ofMillis(new Date(year, month - 1, day + days).getTime());
}

export function daysBetween(from: unknown, to: unknown): number {
  const a = startMillis(from);
  const b = startMillis(to);
  if (a <= 0 || b <= 0) return 0;
  return Math.round((b - a) / DAY_MS);
}

export function daysFromToday(iso: unknown, today = todayIso()): number {
  const start = startMillis(iso);
  if (start <= 0) return 0;
  return daysBetween(today, iso);
}

export function shortDate(iso: unknown): string {
  const text = nzDate(iso);
  if (!text) return "";
  return `${MONTHS[Number(text.slice(5, 7)) - 1]} ${Number(text.slice(8, 10))}`;
}

export function mediumDate(iso: unknown): string {
  const text = nzDate(iso);
  if (!text) return "";
  return `${shortDate(text)}, ${text.slice(0, 4)}`;
}

export function dayAt(rangeStart: number, days: number): number {
  const start = new Date(dayStart(rangeStart));
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + days).getTime();
}

export function dayIndexOf(rangeStart: number, millis: number): number {
  const a = new Date(dayStart(rangeStart));
  const b = new Date(dayStart(millis));
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / DAY_MS);
}

export function addYears(dayStartMillis: number, years: number): number {
  const start = new Date(dayStart(dayStartMillis));
  return new Date(start.getFullYear() + years, start.getMonth(), start.getDate()).getTime();
}
