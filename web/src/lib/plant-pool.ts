/** PlantTypePool.parse. plant_type_pool field names are read defensively. */

export type PlantTypePool = {
  pooled: boolean;
  base: number;
  bonus: number;
  capacity: number;
  occupied: number;
  openSlots: number;
  mine: number;
  others: number;
};

export function poolFull(pool: PlantTypePool): boolean {
  return pool.capacity > 0 && pool.occupied >= pool.capacity;
}

export function parsePlantTypePool(raw: unknown): PlantTypePool | null {
  if (raw == null) return null;
  if (typeof raw === "string" && !raw.trim()) return null;
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) value = value[0];
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const base = Math.max(0, firstInt(row, 0, "base", "base_slots", "included"));
  const bonus = Math.max(0, firstInt(row, 0, "bonus", "plant_slot_bonus"));
  const capacity = Math.max(0, firstInt(row, base + bonus, "capacity", "cap", "max"));
  const occupied = Math.max(0, firstInt(row, 0, "occupied", "used", "count"));
  const openSlots = Math.max(0, firstInt(row, Math.max(0, capacity - occupied), "open_slots", "open", "remaining"));
  return {
    pooled: row.pooled === true && capacity > 0,
    base,
    bonus,
    capacity,
    occupied,
    openSlots,
    mine: Math.max(0, firstInt(row, 0, "mine", "mine_occupied")),
    others: Math.max(0, firstInt(row, 0, "others", "others_occupied")),
  };
}

function firstInt(row: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    if (!(key in row) || row[key] == null || row[key] === "") continue;
    const number = Number(row[key]);
    if (Number.isFinite(number)) return Math.max(0, Math.trunc(number));
  }
  return fallback;
}

/** PlantListFragment.showPool. A pool answer wins. A missing pool uses the active count, never a filtered list. */
export function plantSlotLine(pool: PlantTypePool | null, activeCount: number): string {
  if (pool) return `${pool.occupied} of ${pool.capacity} plant types`;
  const used = Math.max(0, activeCount);
  return `${used} of ${Math.max(12, used)} plant types`;
}
