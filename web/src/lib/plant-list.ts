/** Plant list rows from PlantTypeGroups and PlantTypeNames. */

export type PlantRow = {
  id: string;
  name: string;
  category: string;
  profile: Record<string, unknown> | null;
};

export type PlantListEntry =
  | { kind: "header"; title: string }
  | { kind: "row"; id: string; title: string; secondary: string; active: number };

const MY_TYPES = "My plant types";

/** Missing-pool fallback from PlantListFragment.showPool. A real pool uses plantSlotLine. */
export function plantSlotLabel(used: number, capacity: number | null): string {
  const cap = capacity && capacity > 0 ? capacity : Math.max(12, used);
  return `${used} of ${cap} plant types`;
}

export function plantList(types: PlantRow[], activeByType: Map<string, number>, query: string): PlantListEntry[] {
  const needle = query.trim().toLowerCase();
  const groups = new Map<string, PlantRow[]>();
  for (const type of types) {
    if (needle && !matches(type, needle)) continue;
    const header = groupHeader(type);
    const list = groups.get(header) ?? [];
    list.push(type);
    groups.set(header, list);
  }
  const headers = [...groups.keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  const out: PlantListEntry[] = [];
  for (const header of headers) {
    const rows = groups.get(header) ?? [];
    rows.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    out.push({ kind: "header", title: header });
    for (const row of rows) {
      out.push({
        kind: "row",
        id: row.id,
        title: displayTitle(row),
        secondary: secondary(row),
        active: activeByType.get(row.id) ?? 0,
      });
    }
  }
  return out;
}

export function activePlantingCounts(rows: Array<{ plant_type_id?: unknown; status?: unknown; ended_on?: unknown }>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const id = typeof row.plant_type_id === "string" ? row.plant_type_id : "";
    if (!id || ended(row)) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

function ended(row: { status?: unknown; ended_on?: unknown }): boolean {
  const status = typeof row.status === "string" ? row.status.toLowerCase() : "";
  if (status === "ended" || status === "archived" || status === "removed") return true;
  return typeof row.ended_on === "string" && row.ended_on.trim() !== "";
}

function displayTitle(row: PlantRow): string {
  const stored = row.name.trim();
  const variety = profileValue(row.profile, "variety");
  const common = profileValue(row.profile, "common_name");
  const crop = common || titleCase(row.category);
  if (variety && stored.toLowerCase() === variety.toLowerCase()) return typeName(variety, crop);
  if (!stored) return common || titleCase(row.category);
  if (!common || stored.toLowerCase().includes(common.toLowerCase())) return stored;
  return typeName(stored, common);
}

function secondary(row: PlantRow): string {
  const variety = profileValue(row.profile, "variety");
  if (!variety) return titleCase(row.category);
  const crop = cropName(row);
  if (!crop) return variety;
  return `${crop} · ${variety}`;
}

function groupHeader(row: PlantRow): string {
  const cat = titleCase(row.category);
  return cat || MY_TYPES;
}

function cropName(row: PlantRow): string {
  return profileValue(row.profile, "common_name") || titleCase(row.category);
}

function typeName(variety: string, crop: string): string {
  if (!variety) return crop;
  if (!crop || variety.toLowerCase().includes(crop.toLowerCase())) return variety;
  return `${variety} ${crop.toLowerCase()}`;
}

function matches(row: PlantRow, needle: string): boolean {
  const hay = [row.name, row.category, profileValue(row.profile, "variety"), profileValue(row.profile, "common_name")]
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

function profileValue(profile: Record<string, unknown> | null, key: string): string {
  if (!profile) return "";
  const raw = profile[key];
  if (typeof raw === "string" || typeof raw === "number") return String(raw).trim();
  if (raw && typeof raw === "object" && "v" in raw) {
    const value = (raw as { v: unknown }).v;
    if (typeof value === "string" || typeof value === "number") return String(value).trim();
  }
  return "";
}

function titleCase(raw: string): string {
  return raw
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}
