/** CloudPlantLookup.nameLookup and speciesPull, plus plant-variety-pull. */

export type NameHit = {
  name: string;
  common: string;
  rank: string;
  starterId: string;
};

export function nameHits(data: unknown): NameHit[] {
  const results = data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)
    ? (data as { results: unknown[] }).results
    : [];
  const out: NameHit[] = [];
  for (const row of results) {
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name) continue;
    out.push({
      name,
      common: typeof item.common === "string" ? item.common.trim() : "",
      rank: typeof item.rank === "string" ? item.rank.trim() : "",
      starterId: typeof item.starter_id === "string" ? item.starter_id.trim() : "",
    });
  }
  return out;
}

export function lookupAttribution(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const text = (data as { attribution?: unknown }).attribution;
  return typeof text === "string" ? text.trim() : "";
}

export type SpeciesSheet = {
  name: string;
  starterId: string;
  icon: string;
  category: string;
  scientific: string;
  fields: Record<string, unknown>;
};

export function speciesSheet(data: unknown, hit: NameHit): SpeciesSheet {
  const row = data && typeof data === "object" ? data as Record<string, unknown> : {};
  const nested = nestedObject(row.sheet) ?? nestedObject(row.starter) ?? row;
  const fields = nestedObject(nested.profile_fields) ?? nestedObject(nested.fields) ?? nestedObject(row.fields) ?? {};
  const scientific = text(nested.scientific_name) || text(row.scientific_name) || hit.name;
  return {
    name: text(nested.name) || hit.common || hit.name,
    starterId: text(nested.id) || text(row.starter_id) || hit.starterId,
    icon: text(nested.icon) || text(row.icon),
    category: text(nested.category) || text(row.category),
    scientific,
    fields: { ...fields, scientific_name: scientific, common_name: text(nested.common_name) || hit.common },
  };
}

export type VarietySheet = {
  slug: string;
  name: string;
  fields: Record<string, unknown>;
};

export function varietySheet(data: unknown): VarietySheet | null {
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  if (row.status && row.status !== "ok") return null;
  const slug = text(row.variety_slug);
  const name = text(row.name);
  if (!slug && !name) return null;
  return { slug, name, fields: nestedObject(row.fields) ?? {} };
}

function nestedObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
