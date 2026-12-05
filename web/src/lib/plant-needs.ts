/** NeedList.build. Scheduled plantings short of tracked seed or start stock. */

export const FORM_SEEDS = "seeds";
export const FORM_STARTS = "starts";
export const METHOD_BOUGHT = "bought_start";
export const METHOD_TRANSPLANT = "transplant";
export const METHOD_EXISTING = "existing";
export const STAGE_PLANNED = "planned";
export const STATUS_ACTIVE = "active";

export type NeedPlanting = {
  id: string;
  plantTypeId: string;
  label: string;
  method: string;
  stage: string;
  status: string;
  countStart: number;
  startedOn: string;
  seriesId: string;
  archived: boolean;
  removed: boolean;
};

export type NeedType = { name: string; variety: string };
export type NeedLot = { plantTypeId: string; form: string; unit: string; qtyOnHand: number | null; archived: boolean; removed: boolean };

export type NeedGroup = {
  key: string;
  plantTypeId: string;
  name: string;
  variety: string;
  form: string;
  unit: string;
  needed: number;
  onHand: number;
  shortfall: number;
  earliest: string;
  plantings: { id: string; label: string; needed: number; plantOn: string }[];
};

export function formForMethod(method: string): string {
  const value = method.trim();
  if (value === METHOD_BOUGHT || value === METHOD_TRANSPLANT || value === "bought") return FORM_STARTS;
  return FORM_SEEDS;
}

export function buildNeedList(plantings: NeedPlanting[], lots: NeedLot[], types: Map<string, NeedType>, today: string): NeedGroup[] {
  const groups = new Map<string, NeedGroup>();
  for (const row of plantings) {
    if (!scheduled(row)) continue;
    const need = Math.max(0, Math.round(row.countStart));
    if (need <= 0) continue;
    const type = types.get(row.plantTypeId);
    const variety = (type?.variety ?? "").trim();
    const form = formForMethod(row.method);
    const key = `${row.plantTypeId}|${variety}|${form}`;
    let group = groups.get(key);
    if (!group) {
      const name = (type?.name ?? "").trim() || row.label.trim();
      group = {
        key,
        plantTypeId: row.plantTypeId,
        name,
        variety,
        form,
        unit: form === FORM_STARTS ? "each" : "seeds",
        needed: 0,
        onHand: 0,
        shortfall: 0,
        earliest: "",
        plantings: [],
      };
      groups.set(key, group);
    }
    group.needed += need;
    const plantOn = row.startedOn.trim();
    group.plantings.push({ id: row.id, label: row.label.trim() || group.name, needed: need, plantOn });
    if (plantOn && (!group.earliest || plantOn < group.earliest)) group.earliest = plantOn;
  }
  const out: NeedGroup[] = [];
  for (const group of groups.values()) {
    const typeLots = lots.filter((lot) => lot.plantTypeId === group.plantTypeId && !lot.archived && !lot.removed && lotMatches(lot, group.form));
    if (typeLots.some((lot) => lot.qtyOnHand == null)) continue;
    group.onHand = typeLots.reduce((sum, lot) => sum + (lot.qtyOnHand != null && lot.qtyOnHand > 0 ? Math.floor(lot.qtyOnHand) : 0), 0);
    group.shortfall = Math.max(0, group.needed - group.onHand);
    if (group.shortfall <= 0) continue;
    group.plantings.sort((a, b) => a.plantOn.localeCompare(b.plantOn));
    out.push(group);
  }
  out.sort((a, b) => compareGroups(a, b, today));
  return out;
}

export function needDateLine(today: string, plantOn: string): string {
  if (!plantOn) return "";
  const by = `Plant by ${shortDay(plantOn)}`;
  if (plantOn < today) return `Past due · ${by}`;
  const days = daySpan(today, plantOn);
  if (days === 0) return `${by} · today`;
  if (days === 1) return `${by} · in 1 day`;
  return `${by} · in ${days} days`;
}

function scheduled(row: NeedPlanting): boolean {
  if (row.archived || row.removed) return false;
  const status = row.status.trim().toLowerCase();
  if (status && status !== STATUS_ACTIVE) return false;
  if (row.method.trim() === METHOD_EXISTING) return false;
  const stage = row.stage.trim().toLowerCase();
  return !stage || stage === STAGE_PLANNED;
}

function lotMatches(lot: NeedLot, form: string): boolean {
  const value = (lot.form || "").trim().toLowerCase();
  if (form === FORM_STARTS) return value === "starts" || value === "cuttings" || value === "bare_root";
  return value === "" || value === "seeds";
}

function compareGroups(a: NeedGroup, b: NeedGroup, today: string): number {
  const aPast = Boolean(a.earliest) && a.earliest < today;
  const bPast = Boolean(b.earliest) && b.earliest < today;
  if (aPast !== bPast) return aPast ? -1 : 1;
  if (!a.earliest && !b.earliest) return a.key.localeCompare(b.key);
  if (!a.earliest) return 1;
  if (!b.earliest) return -1;
  const byDate = a.earliest.localeCompare(b.earliest);
  return byDate || a.key.localeCompare(b.key);
}

function shortDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function daySpan(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.round((end - start) / 86400000);
}
