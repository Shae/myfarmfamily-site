export type AnimalListRow = {
  id: string;
  name: string;
  status: string | null;
  archived: boolean | null;
  deceased: boolean | null;
  is_stub: boolean;
  server_purged_at: string | null;
  merged_into: string | null;
};

export type AnimalBucket = "active" | "former" | "trash";

export function animalBucket(row: AnimalListRow): AnimalBucket | null {
  if (row.server_purged_at || row.merged_into) return null;
  const status = (row.status ?? "").toLowerCase();
  if (status === "removed") return "trash";
  if (row.is_stub || row.archived === true || status === "transferred") return "former";
  return "active";
}

export function filterAnimals<T extends AnimalListRow>(rows: T[], bucket: AnimalBucket): T[] {
  return rows
    .filter((row) => animalBucket(row) === bucket)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
