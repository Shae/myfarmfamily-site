/**
 * PlantPetSafetyMatch.java: scientific name, binomial, then genus.
 * verdictLabel / petLabel strings are fixed in that class.
 * Footer lines: strings_garden.xml plant_pet_safety_vet, _aspca, _pet_poison, _fee.
 */

export type SafetyRow = {
  botanicalKey: string;
  botanicalName: string;
  matchRank: string;
  species: string;
  status: string;
  parts: string;
  signs: string;
  sourceName: string;
};

const PETS = ["cat", "dog", "horse", "bird"] as const;
const PET_LABEL: Record<string, string> = { cat: "Cats", dog: "Dogs", horse: "Horses", bird: "Birds" };
const STATUS: Record<string, string> = {
  toxic: "Toxic",
  mild: "Mild",
  non_toxic: "Not known to be toxic",
  no_data: "No data",
};

export const PET_SAFETY_LINES = [
  "Not a substitute for your vet.",
  "ASPCA Animal Poison Control (888) 426-4435",
  "Pet Poison Helpline (855) 764-7661",
  "These services may charge a fee.",
];

export function safetyRows(rows: Record<string, unknown>[]): SafetyRow[] {
  return rows.map((row) => ({
    botanicalKey: text(row.botanical_key).toLowerCase(),
    botanicalName: text(row.botanical_name),
    matchRank: text(row.match_rank).toLowerCase(),
    species: text(row.species).toLowerCase(),
    status: text(row.status).toLowerCase(),
    parts: text(row.parts),
    signs: text(row.signs),
    sourceName: text(row.source_name),
  }));
}

/** Exact key, then binomial, then genus when the row rank is genus. */
export function safetyForName(rows: SafetyRow[], scientific: string): SafetyRow[] {
  const key = botanicalKey(scientific);
  if (!key) return [];
  const bin = binomial(key);
  const genus = genusOf(key);
  return PETS.map((pet) => {
    const hit = first(rows, pet, key) ?? (bin !== key ? first(rows, pet, bin) : null) ?? (genus && genus !== bin ? first(rows, pet, genus, "genus") : null);
    return hit ?? empty(pet);
  });
}

export function safetyLine(row: SafetyRow): string {
  const pet = PET_LABEL[row.species] ?? "";
  const status = STATUS[row.status] ?? "";
  if (!pet || !status) return "";
  return `${pet} · ${status}`;
}

export function safetyWarns(rows: SafetyRow[]): boolean {
  return rows.some((row) => row.status === "toxic" || row.status === "mild");
}

export function botanicalKey(name: string): string {
  const lower = name.toLowerCase();
  let cleaned = "";
  for (const char of lower) {
    if (char === "×" || char === "'" || char === "‘" || char === "’" || char === "(" || char === ")") {
      cleaned += " ";
      continue;
    }
    if ((char >= "a" && char <= "z") || (char >= "0" && char <= "9") || char === " " || char === "." || char === "-") {
      cleaned += char;
    }
  }
  const collapsed = cleaned.replace(/\s+/g, " ").trim();
  return collapsed.length > 120 ? collapsed.slice(0, 120) : collapsed;
}

function binomial(key: string): string {
  const parts = key.trim().split(" ").filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} ${parts[1]}`;
  return parts[0] ?? "";
}

function genusOf(key: string): string {
  const space = key.indexOf(" ");
  return space < 0 ? key : key.slice(0, space);
}

function first(rows: SafetyRow[], species: string, key: string, rank?: string): SafetyRow | null {
  if (!key) return null;
  return rows.find((row) => row.species === species && row.botanicalKey === key && (!rank || row.matchRank === rank)) ?? null;
}

function empty(species: string): SafetyRow {
  return { botanicalKey: "", botanicalName: "", matchRank: "", species, status: "no_data", parts: "", signs: "", sourceName: "" };
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
