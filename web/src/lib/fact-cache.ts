/** One fact for this person and local day. get_random_fact inserts history on every call. */

export type FactDay = {
  text: string;
  typeId: string | null;
  group: string | null;
  locked: boolean;
};

export type FactCacheStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

/** localStorage key. All-facts is part of the key so the two modes do not share a row. */
export function factCacheKey(userId: string, day: string, allFacts: boolean): string {
  return `mff-fact:${userId}:${day}:${allFacts ? "all" : "own"}`;
}

/**
 * get_random_fact returns {fact_id, text, type_id, group_key, source}.
 * A null payload means the fact is locked. An empty text is not a fact and is not locked.
 */
export function parseRandomFact(data: unknown): FactDay | null {
  if (data == null) return { text: "", typeId: null, group: null, locked: true };
  if (typeof data === "string") {
    const text = data.trim();
    return text ? { text, typeId: null, group: null, locked: false } : null;
  }
  if (typeof data !== "object") return null;
  const row = data as { text?: unknown; fact?: unknown; type_id?: unknown; animal_type_id?: unknown; group_key?: unknown; animal_group?: unknown };
  const text = String(row.text ?? row.fact ?? "").trim();
  if (!text) return null;
  const typeId = String(row.animal_type_id ?? row.type_id ?? "").trim() || null;
  const group = String(row.animal_group ?? row.group_key ?? "").trim() || null;
  return { text, typeId, group, locked: false };
}

export function readCachedFact(store: FactCacheStore, key: string): FactDay | null {
  const raw = store.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FactDay>;
    if (parsed.locked === true) return { text: "", typeId: null, group: null, locked: true };
    const text = String(parsed.text ?? "").trim();
    if (!text) return null;
    return {
      text,
      typeId: parsed.typeId ? String(parsed.typeId) : null,
      group: parsed.group ? String(parsed.group) : null,
      locked: false,
    };
  } catch {
    return null;
  }
}

export function writeCachedFact(store: FactCacheStore, key: string, fact: FactDay): void {
  store.setItem(key, JSON.stringify(fact));
}
