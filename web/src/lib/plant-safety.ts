/** PlantPetSafety status words. Only rows from plant_pet_safety are shown. */

export type SafetyRow = {
  botanicalKey: string;
  botanicalName: string;
  species: string;
  status: string;
  parts: string;
  signs: string;
  sourceName: string;
};

const SPECIES: Record<string, string> = { cat: "Cat", dog: "Dog", horse: "Horse", bird: "Bird" };
const STATUS: Record<string, string> = { toxic: "Toxic", mild: "Mild", non_toxic: "Not toxic" };

export function safetyRows(rows: Record<string, unknown>[]): SafetyRow[] {
  return rows.map((row) => ({
    botanicalKey: text(row.botanical_key),
    botanicalName: text(row.botanical_name),
    species: text(row.species).toLowerCase(),
    status: text(row.status).toLowerCase(),
    parts: text(row.parts),
    signs: text(row.signs),
    sourceName: text(row.source_name),
  }));
}

export function safetyForName(rows: SafetyRow[], scientific: string): SafetyRow[] {
  const key = scientific.trim().toLowerCase();
  if (!key) return [];
  return rows.filter((row) => row.botanicalKey.toLowerCase() === key || row.botanicalName.toLowerCase() === key);
}

export function safetyLine(row: SafetyRow): string {
  const pet = SPECIES[row.species] ?? "";
  const status = STATUS[row.status] ?? "";
  if (!pet || !status) return "";
  return `${pet} · ${status}`;
}

export function safetyWarns(rows: SafetyRow[]): boolean {
  return rows.some((row) => row.status === "toxic" || row.status === "mild");
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
