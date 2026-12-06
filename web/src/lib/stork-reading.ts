/** Temperature / progesterone reading validation (StorkSheets.reading). */

export const READING_KINDS = ["temperature", "progesterone"] as const;
export type ReadingKind = (typeof READING_KINDS)[number];

export function parseReadingValue(raw: string): number | null {
  const text = raw.replace(",", ".").trim();
  if (!text) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value <= 0 || value > 10000) return null;
  return value;
}

export function readingUnit(kind: ReadingKind, unit: "f" | "c"): string {
  if (kind === "progesterone") return "ng/mL";
  return unit === "c" ? "°C" : "°F";
}

export function readingKindLabel(kind: ReadingKind): string {
  return kind === "progesterone" ? "Progesterone" : "Temperature";
}

export function readingBody(kind: ReadingKind, raw: string, unit: string): string {
  return `${readingKindLabel(kind)}: ${raw} ${unit}`;
}

export function defaultTempUnit(country?: string): "f" | "c" {
  return (country || "").toUpperCase() === "US" ? "f" : "c";
}
