/** Bed lengths are stored in inches; shown as ft/in or cm. Port of BedUnits.java. */

export const UNIT_IN = "in";
export const UNIT_FT = "ft";
export const UNIT_YD = "yd";
export const UNIT_CM = "cm";
export const UNIT_M = "m";

export function toInches(value: number, unit: string | null | undefined): number {
  const u = (unit ?? "").trim().toLowerCase();
  if (u === UNIT_FT || u === "feet" || u === "foot") return value * 12;
  if (u === UNIT_YD || u === "yard" || u === "yards") return value * 36;
  if (u === UNIT_M || u === "meter" || u === "metre" || u === "meters") return value * 39.37007874;
  if (u === UNIT_CM || u === "centimeter" || u === "centimetre") return value / 2.54;
  return value;
}

export function fromInches(inches: number, unit: string | null | undefined): number {
  const u = (unit ?? UNIT_IN).trim().toLowerCase();
  if (u === UNIT_FT) return inches / 12;
  if (u === UNIT_YD) return inches / 36;
  if (u === UNIT_M) return inches / 39.37007874;
  if (u === UNIT_CM) return inches * 2.54;
  return inches;
}

export function parseToIn(raw: string | null | undefined, unit: string | null | undefined): number {
  const text = (raw ?? "").trim().replace(",", ".");
  if (!text) return 0;
  const value = Number(text);
  if (!Number.isFinite(value)) return 0;
  return toInches(value, unit);
}

export function unitLabel(imperial: boolean): string {
  return imperial ? UNIT_IN : UNIT_CM;
}

export function measureUnit(imperial: boolean): string {
  return imperial ? UNIT_FT : UNIT_M;
}

export function measureUnits(imperial: boolean): string[] {
  return imperial ? [UNIT_FT, UNIT_YD, UNIT_IN] : [UNIT_M, UNIT_CM];
}

export function displayFromIn(imperial: boolean, inches: number): number {
  return imperial ? inches : inches * 2.54;
}

export function formatIn(imperial: boolean, inches: number): string {
  if (imperial) {
    const abs = Math.abs(inches);
    if (abs >= 36 * 3) return `${trimNum(inches / 36)} yd`;
    if (abs >= 18) {
      const ft = Math.floor(inches / 12);
      const rem = inches - ft * 12;
      if (Math.abs(rem) < 0.05) return `${ft} ft`;
      if (abs >= 120) return `${trimNum(inches / 12)} ft`;
      return `${ft} ft ${rem.toFixed(1)} in`;
    }
    return `${inches.toFixed(1)} in`;
  }
  const cm = inches * 2.54;
  if (Math.abs(cm) >= 100) return `${trimNum(cm / 100)} m`;
  return `${cm.toFixed(0)} cm`;
}

function trimNum(value: number): string {
  if (Math.abs(value - Math.round(value)) < 0.05) return String(Math.round(value));
  if (Math.abs(value) >= 10) return value.toFixed(1);
  return value.toFixed(2);
}
