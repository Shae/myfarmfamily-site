/** Dashboard card order, the phone's DashboardIds and DashboardLayout at fcc2ecb6. */

export const CARD_IDS = [
  "today",
  "today_logs",
  "random_fact",
  "alerts",
  "stalls",
  "garden",
  "access",
  "locations",
  "money",
  "supplies_summary",
  "account",
  "harvest",
  "breeding",
] as const;

export type DashboardCardId = (typeof CARD_IDS)[number];

const KNOWN = new Set<string>(CARD_IDS);
const ID_RE = /^[a-z][a-z0-9_]{0,40}$/;
const ONLY_ACTIVE = new Set(["access", "alerts"]);

export type DashLayout = {
  v: 1;
  order: DashboardCardId[];
  hidden: DashboardCardId[];
  onlyActive: DashboardCardId[];
  showUnusedStalls: boolean;
  showCareStalls: boolean;
  allFacts: boolean;
  gardenActiveOnly: boolean;
  logsUnderToday: boolean;
};

export function defaultLayout(): DashLayout {
  return {
    v: 1,
    order: [...CARD_IDS],
    hidden: ["harvest", "breeding", "access"],
    onlyActive: [],
    showUnusedStalls: false,
    showCareStalls: true,
    allFacts: false,
    gardenActiveOnly: false,
    logsUnderToday: true,
  };
}

function cleanIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= 64) break;
    if (typeof item !== "string") continue;
    const id = item.trim().toLowerCase();
    if (ID_RE.test(id)) out.push(id);
  }
  return out;
}

function knownIds(raw: unknown): DashboardCardId[] {
  const out: DashboardCardId[] = [];
  for (const id of cleanIds(raw)) {
    if (!KNOWN.has(id) || out.includes(id as DashboardCardId)) continue;
    out.push(id as DashboardCardId);
  }
  return out;
}

/** Insert cards this build knows that a saved order left out, in the phone's ALL order. */
function fillOrder(saved: DashboardCardId[]): DashboardCardId[] {
  const order = [...saved];
  for (const id of CARD_IDS) {
    if (order.includes(id)) continue;
    let insertAt = order.length;
    const allIndex = CARD_IDS.indexOf(id);
    for (let i = allIndex - 1; i >= 0; i -= 1) {
      const at = order.indexOf(CARD_IDS[i]);
      if (at >= 0) {
        insertAt = at + 1;
        break;
      }
    }
    if (allIndex === 0) insertAt = 0;
    order.splice(insertAt, 0, id);
  }
  return order;
}

function logsUnderToday(order: DashboardCardId[]): DashboardCardId[] {
  const next: DashboardCardId[] = order.filter((id) => id !== "today_logs");
  const today = next.indexOf("today");
  if (today < 0) return next;
  next.splice(today + 1, 0, "today_logs");
  return next;
}

export function parseLayout(raw: unknown): DashLayout {
  const base = defaultLayout();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  if (String(obj.v ?? "") !== "1" || !Array.isArray(obj.order)) return base;
  let order = knownIds(obj.order);
  if (obj.logsUnderToday !== true) order = logsUnderToday(order);
  order = fillOrder(order);
  const hidden = knownIds(obj.hidden);
  const onlyActive = knownIds(obj.onlyActive).filter((id) => ONLY_ACTIVE.has(id));
  return {
    v: 1,
    order,
    hidden,
    onlyActive,
    showUnusedStalls: obj.showUnusedStalls === true,
    showCareStalls: obj.showCareStalls !== false,
    allFacts: obj.allFacts === true,
    gardenActiveOnly: obj.gardenActiveOnly === true,
    logsUnderToday: true,
  };
}

export function layoutJson(layout: DashLayout): DashLayout {
  return {
    v: 1,
    order: layout.order.slice(0, 64),
    hidden: layout.hidden.slice(0, 64),
    onlyActive: layout.onlyActive.filter((id) => ONLY_ACTIVE.has(id)).slice(0, 64),
    showUnusedStalls: layout.showUnusedStalls,
    showCareStalls: layout.showCareStalls,
    allFacts: layout.allFacts,
    gardenActiveOnly: layout.gardenActiveOnly,
    logsUnderToday: true,
  };
}

export function visibleCards(layout: DashLayout, quiet: ReadonlySet<DashboardCardId> = new Set()): DashboardCardId[] {
  const hidden = new Set(layout.hidden);
  const only = new Set(layout.onlyActive);
  return layout.order.filter((id) => {
    if (hidden.has(id)) return false;
    if (only.has(id) && quiet.has(id)) return false;
    return true;
  });
}

/**
 * Left stack is the even cards in CARD_IDS, right stack the odd ones.
 * The assignment is the card's own slot, so a taller neighbor cannot pull it across.
 */
export function cardColumn(id: DashboardCardId): 0 | 1 {
  const index = CARD_IDS.indexOf(id);
  return index >= 0 && index % 2 === 1 ? 1 : 0;
}

/** Split a visible order into the two stacks, keeping each stack's order. */
export function stackCards(cards: DashboardCardId[]): [DashboardCardId[], DashboardCardId[]] {
  const left: DashboardCardId[] = [];
  const right: DashboardCardId[] = [];
  for (const id of cards) (cardColumn(id) === 1 ? right : left).push(id);
  return [left, right];
}

/** Move one step inside the card's own column. The other column stays put. */
export function moveCard(layout: DashLayout, id: DashboardCardId, direction: -1 | 1): DashLayout {
  const column = cardColumn(id);
  const same = layout.order
    .map((card, index) => ({ card, index }))
    .filter((row) => cardColumn(row.card) === column);
  const at = same.findIndex((row) => row.card === id);
  const swap = same[at + direction];
  const from = same[at]?.index;
  if (at < 0 || !swap || from == null) return layout;
  const order = layout.order.slice();
  order[from] = swap.card;
  order[swap.index] = id;
  return { ...layout, order };
}

export function toggleHidden(layout: DashLayout, id: DashboardCardId): DashLayout {
  const hidden = new Set(layout.hidden);
  if (hidden.has(id)) hidden.delete(id);
  else hidden.add(id);
  return { ...layout, hidden: layout.order.filter((card) => hidden.has(card)) };
}
