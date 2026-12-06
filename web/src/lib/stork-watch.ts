import {
  addDays,
  daysBetween,
  daysFromToday,
  endExclusiveMillis,
  mediumDate,
  nzDate,
  shortDate,
  startMillis,
  todayIso,
} from "./breeding-dates";

export type StorkStage = "early" | "mid" | "late" | "due_soon" | "overdue" | "delivered" | "open" | "unknown";
export type StorkPill = "possible" | "expecting" | "due_soon" | "delivered" | "open";

export type StorkProgress = {
  day: number;
  total: number;
  toGo: number;
  percent: number;
  stage: StorkStage;
  pill: StorkPill;
  due: string;
};

export type StorkWindow = { from: number; to: number; kind: string };

export const WINDOW_ULTRASOUND = "ultrasound";

export type BreedingLike = {
  id?: unknown;
  female_pet_id?: unknown;
  female_name?: unknown;
  sire_name?: unknown;
  method?: unknown;
  bred_start?: unknown;
  bred_end?: unknown;
  status?: unknown;
  due_start?: unknown;
  due_end?: unknown;
  gestation_days?: unknown;
  due_manual?: unknown;
  outcome_date?: unknown;
  offspring_count?: unknown;
  closed_on?: unknown;
  took?: unknown;
  confirmed_on?: unknown;
  expected_count?: unknown;
  pregnancy_group_id?: unknown;
  deleted_at?: unknown;
  batch_id?: unknown;
  batch_label?: unknown;
};

export type AnimalLike = {
  id?: unknown;
  name?: unknown;
  type?: unknown;
  kind?: unknown;
  common_name?: unknown;
};

export type PregCheckLike = {
  id?: unknown;
  result?: unknown;
  checked_on?: unknown;
  took_breeding_id?: unknown;
  count_seen?: unknown;
  recheck_on?: unknown;
  method?: unknown;
  notes?: unknown;
};

const STATUS_POSSIBLE = "possible";
const STATUS_CONFIRMED = "confirmed";
const STATUS_LOST = "lost";
const STATUS_DELIVERED = "delivered";
const TOOK_YES = "yes";
const TOOK_NO = "no";

export function nz(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

export function breedingId(row: BreedingLike): string {
  return nz(row.id);
}

export function normalizeStatus(raw: unknown): string {
  const value = nz(raw).toLowerCase();
  if (value === STATUS_CONFIRMED || value === STATUS_LOST || value === STATUS_DELIVERED || value === STATUS_POSSIBLE) {
    return value;
  }
  return "";
}

export function isActiveStatus(status: unknown): boolean {
  const value = normalizeStatus(status);
  return value === STATUS_POSSIBLE || value === STATUS_CONFIRMED;
}

export function isEndedStatus(status: unknown): boolean {
  const value = normalizeStatus(status);
  return value === STATUS_LOST || value === STATUS_DELIVERED;
}

export function breedingActive(row: BreedingLike): boolean {
  return !nz(row.deleted_at) && isActiveStatus(row.status);
}

export function breedingWatching(row: BreedingLike): boolean {
  if (nz(row.deleted_at)) return false;
  if (isActiveStatus(row.status)) return nz(row.took).toLowerCase() !== TOOK_NO;
  return normalizeStatus(row.status) === STATUS_DELIVERED && !nz(row.closed_on);
}

export function canSetStatus(from: unknown, to: unknown): boolean {
  const next = normalizeStatus(to);
  if (!next) return false;
  if (from == null || !nz(from)) return next === STATUS_POSSIBLE;
  const current = normalizeStatus(from);
  if (current === next) return true;
  if (isEndedStatus(current)) return false;
  return isActiveStatus(current);
}

export function canClose(row: BreedingLike): boolean {
  return normalizeStatus(row.status) === STATUS_DELIVERED && !nz(row.closed_on) && !nz(row.deleted_at);
}

export function dueMid(row: BreedingLike): string {
  const start = nzDate(row.due_start);
  const end = nzDate(row.due_end);
  if (!start) return end;
  if (!end || end === start) return start;
  const span = daysBetween(start, end);
  return span <= 0 ? start : addDays(start, Math.floor(span / 2));
}

export function gestation(row: BreedingLike): number {
  const stored = Number(row.gestation_days);
  if (Number.isFinite(stored) && stored > 0) return stored;
  const bred = nzDate(row.bred_start);
  const due = dueMid(row);
  if (!bred || !due) return 0;
  return Math.max(0, daysBetween(bred, due));
}

export function progress(row: BreedingLike, today: string): StorkProgress {
  const status = normalizeStatus(row.status);
  const bred = nzDate(row.bred_start);
  const total = gestation(row);
  const day = bred ? Math.max(0, daysBetween(bred, today)) : 0;
  const due = dueMid(row);
  const toGo = due ? daysBetween(today, due) : 0;
  if (status === STATUS_DELIVERED) {
    return { day: total > 0 ? total : day, total, toGo: 0, percent: 100, stage: "delivered", pill: "delivered", due };
  }
  if (status === STATUS_LOST || nz(row.took).toLowerCase() === TOOK_NO) {
    return { day, total, toGo, percent: 0, stage: "open", pill: "open", due };
  }
  if (total <= 0) {
    return {
      day,
      total: 0,
      toGo,
      percent: 0,
      stage: "unknown",
      pill: status === STATUS_CONFIRMED ? "expecting" : "possible",
      due,
    };
  }
  const percent = Math.max(0, Math.min(100, Math.round((day * 100) / total)));
  let end = nzDate(row.due_end);
  if (!end) end = due;
  let stage: StorkStage;
  if (end && daysBetween(end, today) > 0) stage = "overdue";
  else if (day * 10 >= total * 9) stage = "due_soon";
  else if (day * 3 >= total * 2) stage = "late";
  else if (day * 3 >= total) stage = "mid";
  else stage = "early";
  let pill: StorkPill;
  if (stage === "due_soon" || stage === "overdue") pill = "due_soon";
  else if (status === STATUS_CONFIRMED) pill = "expecting";
  else pill = "possible";
  return { day, total, toGo, percent, stage, pill, due };
}

export function animalTemplate(female: AnimalLike | null | undefined): string {
  if (!female) return "generic";
  let t = templateForType(nz(female.type) || nz(female.kind));
  if (t === "generic") t = templateForType(nz(female.common_name));
  return t;
}

export function cycleDays(female: AnimalLike | null | undefined): number {
  switch (animalTemplate(female)) {
    case "cattle":
    case "goat":
    case "pig":
    case "horse":
      return 21;
    case "sheep":
      return 17;
    default:
      return 0;
  }
}

export function returnToHeat(female: AnimalLike | null | undefined): [number, number] | null {
  const cycle = cycleDays(female);
  if (cycle <= 0) return null;
  return [cycle - 3, cycle + 3];
}

export function ultrasoundWindows(female: AnimalLike | null | undefined): StorkWindow[] {
  switch (animalTemplate(female)) {
    case "horse":
      return [
        { from: 14, to: 16, kind: WINDOW_ULTRASOUND },
        { from: 25, to: 30, kind: WINDOW_ULTRASOUND },
        { from: 45, to: 60, kind: WINDOW_ULTRASOUND },
      ];
    case "cattle":
    case "goat":
    case "sheep":
      return [{ from: 30, to: 45, kind: WINDOW_ULTRASOUND }];
    case "pig":
    case "dog":
      return [{ from: 25, to: 35, kind: WINDOW_ULTRASOUND }];
    case "cat":
      return [{ from: 21, to: 28, kind: WINDOW_ULTRASOUND }];
    default:
      return [];
  }
}

export function candidates(hub: BreedingLike, hers: BreedingLike[] | null | undefined): BreedingLike[] {
  const out: BreedingLike[] = [hub];
  if (!hers || !breedingActive(hub)) return out;
  const span = Math.max(60, gestation(hub));
  const bred = nzDate(hub.bred_start);
  const hubId = breedingId(hub);
  const female = nz(hub.female_pet_id);
  for (const row of hers) {
    if (!row || breedingId(row) === hubId || !breedingActive(row) || nz(row.took).toLowerCase() === TOOK_NO) continue;
    if (female && nz(row.female_pet_id) && nz(row.female_pet_id) !== female) continue;
    const other = nzDate(row.bred_start);
    if (!bred || !other || Math.abs(daysBetween(bred, other)) <= span) out.push(row);
  }
  out.sort((a, b) => nzDate(a.bred_start).localeCompare(nzDate(b.bred_start)));
  return out;
}

export type RowState = {
  id: string;
  status: string;
  outcomeDate: string;
  confirmedOn: string;
  expectedCount: number;
  took: string;
  pregnancyGroupId: string;
};

export function rowStateOf(row: BreedingLike): RowState {
  return {
    id: breedingId(row),
    status: nz(row.status),
    outcomeDate: nz(row.outcome_date),
    confirmedOn: nz(row.confirmed_on),
    expectedCount: Number(row.expected_count) || 0,
    took: nz(row.took),
    pregnancyGroupId: nz(row.pregnancy_group_id),
  };
}

export function rowStateDiffers(state: RowState, row: BreedingLike): boolean {
  return (
    state.status !== nz(row.status) ||
    state.outcomeDate !== nz(row.outcome_date) ||
    state.confirmedOn !== nz(row.confirmed_on) ||
    state.expectedCount !== (Number(row.expected_count) || 0) ||
    state.took !== nz(row.took) ||
    state.pregnancyGroupId !== nz(row.pregnancy_group_id)
  );
}

export function restoreRowState(state: RowState, row: BreedingLike): void {
  row.status = state.status;
  row.outcome_date = state.outcomeDate;
  row.confirmed_on = state.confirmedOn;
  row.expected_count = state.expectedCount;
  row.took = state.took;
  row.pregnancy_group_id = state.pregnancyGroupId;
}

function normalizeResult(raw: unknown): string {
  const value = nz(raw).toLowerCase();
  if (value === "pregnant" || value === "open" || value === "recheck") return value;
  return "";
}

export function applyCheck(check: PregCheckLike, rows: BreedingLike[]): BreedingLike[] {
  const changed: BreedingLike[] = [];
  if (rows.length === 0) return changed;
  const result = normalizeResult(check.result);
  let date = nzDate(check.checked_on);
  if (!date) date = todayIso();
  if (result === "open") {
    for (const row of rows) {
      if (breedingActive(row)) {
        row.status = STATUS_LOST;
        if (!nz(row.outcome_date)) row.outcome_date = date;
        changed.push(row);
      }
    }
    return changed;
  }
  if (result !== "pregnant") return changed;
  const tookId = nz(check.took_breeding_id);
  let took = rows.find((row) => breedingId(row) === tookId) ?? null;
  if (!took) {
    if (rows.length > 1) return changed;
    took = rows[0];
  }
  const group = rows.length > 1 ? breedingId(rows[0]) : "";
  for (const row of rows) {
    if (row === took) {
      if (canSetStatus(row.status, STATUS_CONFIRMED)) row.status = STATUS_CONFIRMED;
      if (!nz(row.confirmed_on)) row.confirmed_on = date;
      const seen = Number(check.count_seen);
      if (Number.isFinite(seen) && seen > 0) row.expected_count = seen;
      if (rows.length > 1) {
        row.took = TOOK_YES;
        row.pregnancy_group_id = group;
      }
      changed.push(row);
    } else if (breedingActive(row)) {
      row.took = TOOK_NO;
      row.status = STATUS_LOST;
      if (!nz(row.outcome_date)) row.outcome_date = date;
      row.pregnancy_group_id = group;
      changed.push(row);
    }
  }
  return changed;
}

export function daysPregnant(row: BreedingLike, checkedOn: string): number {
  const bred = nzDate(row.bred_start);
  if (!bred || !nzDate(checkedOn)) return 0;
  return Math.max(0, daysBetween(bred, checkedOn));
}

export function defaultRecheck(checkedOn: string): string {
  const date = nzDate(checkedOn);
  return addDays(date || todayIso(), 14);
}

export function stageLabel(stage: StorkStage): string {
  switch (stage) {
    case "early":
      return "Early pregnancy";
    case "mid":
      return "Mid pregnancy";
    case "late":
      return "Late pregnancy";
    case "due_soon":
      return "Due soon";
    case "overdue":
      return "Past her due window";
    default:
      return "";
  }
}

export function pillLabel(pill: StorkPill): string {
  switch (pill) {
    case "expecting":
      return "Expecting";
    case "due_soon":
      return "Due soon";
    case "delivered":
      return "Delivered";
    case "open":
      return "Open";
    default:
      return "Possible";
  }
}

export function toGoLine(p: StorkProgress): string {
  if (p.toGo > 1) return `${p.toGo} days to go`;
  if (p.toGo === 1) return "1 day to go";
  if (p.toGo === 0) return "Due today";
  return `${-p.toGo} days past due`;
}

export function progressLine(p: StorkProgress): string {
  if (!p.total) return `Day ${p.day} since breeding`;
  const stage = stageLabel(p.stage);
  return `Day ${p.day} of ${p.total} · ${stage}`;
}

export function headerDueLine(row: BreedingLike): string {
  const start = nzDate(row.due_start);
  const end = nzDate(row.due_end);
  if (!start && !end) return "";
  let line =
    !start || !end || start === end
      ? `Due ${mediumDate(start || end)}`
      : `Due ${shortDate(start)} – ${mediumDate(end)}`;
  if (row.due_manual) line += " (vet date)";
  return line;
}

export function breedingWho(row: BreedingLike): string {
  const method = nz(row.method).toLowerCase();
  const name = nz(row.sire_name);
  if (method === "ai") return name ? `AI (${name})` : "AI";
  return name || "Unknown father";
}

export function breedingLabel(row: BreedingLike): string {
  const who = breedingWho(row);
  const bred = nzDate(row.bred_start);
  return bred ? `${who} · ${shortDate(bred)}` : who;
}

export function withSireLine(row: BreedingLike): string {
  return `with ${breedingLabel(row)}`;
}

export function templateForType(type: string | null | undefined): string {
  const t = ` ${nz(type).toLowerCase().replace(/[^a-z]+/g, " ")} `;
  if (!t.trim()) return "generic";
  if (has(t, "guinea pig", "hamster", "gerbil", "mouse", "mice", "rat", "chinchilla", "degu", "ferret", "hedgehog", "sugar glider", "squirrel", "rodent")) {
    return "small_mammal";
  }
  if (has(t, "bird", "parrot", "cockatiel", "budgie", "parakeet", "canary", "finch", "pigeon", "dove", "conure", "macaw", "cockatoo", "lovebird")) {
    return "bird";
  }
  if (has(t, "cattle", "cow", "bull", "steer", "heifer", "calf", "buffalo")) return "cattle";
  if (has(t, "dog", "puppy")) return "dog";
  if (has(t, "cat", "kitten")) return "cat";
  if (has(t, "horse", "donkey", "mule", "pony")) return "horse";
  if (has(t, "goat")) return "goat";
  if (has(t, "sheep", "lamb", "ewe", "ram")) return "sheep";
  if (has(t, "pig", "hog", "swine", "boar", "sow")) return "pig";
  if (has(t, "duck", "goose", "geese", "swan")) return "waterfowl";
  if (has(t, "chicken", "hen", "rooster", "turkey", "quail", "guinea fowl", "pheasant", "peafowl", "poultry", "emu", "ostrich")) {
    return "poultry";
  }
  if (has(t, "rabbit", "bunny", "hare")) return "rabbit";
  if (has(t, "fish", "betta", "goldfish", "koi", "tetra", "guppy", "molly", "cichlid", "pleco", "aquarium")) return "fish";
  if (has(t, "snake", "lizard", "turtle", "tortoise", "gecko", "dragon", "iguana", "frog", "toad", "salamander", "newt", "axolotl", "reptile", "amphibian")) {
    return "reptile";
  }
  return "generic";
}

function has(text: string, ...words: string[]): boolean {
  return words.some((word) => text.includes(` ${word} `) || text.includes(` ${word}s `) || text.includes(` ${word}es `));
}

export type NextUpLine = { text: string; action?: "schedule" | "event"; when?: string; eventId?: string };

export function nextUpLines(input: {
  row: BreedingLike;
  progress: StorkProgress;
  female: AnimalLike | null | undefined;
  events: { id?: unknown; title?: unknown; startMillis: number }[];
  checks: PregCheckLike[];
  today: string;
  detailed?: boolean;
}): NextUpLine[] {
  const { row, progress: p, female, events, checks, today } = input;
  const limit = input.detailed ? 20 : 3;
  const out: NextUpLine[] = [];
  const bred = nzDate(row.bred_start);
  const todayStart = startMillis(today);
  for (const event of events) {
    if (out.length >= limit) break;
    if (event.startMillis >= todayStart) {
      out.push({ text: nz(event.title), eventId: nz(event.id), action: "event" });
    }
  }
  const heat = returnToHeat(female);
  if (
    bred &&
    heat &&
    out.length < limit &&
    normalizeStatus(row.status) === STATUS_POSSIBLE &&
    p.day <= heat[1]
  ) {
    out.push({
      text: `Watch for heat ${shortDate(addDays(bred, heat[0]))} – ${shortDate(addDays(bred, heat[1]))} (if she comes back in heat, she likely isn't pregnant)`,
    });
  }
  if (bred) {
    for (const window of ultrasoundWindows(female)) {
      if (out.length >= limit || p.day > window.to || hasEventIn(bred, window, events)) continue;
      const from = addDays(bred, window.from);
      const to = addDays(bred, window.to);
      out.push({
        text: `Ultrasound window ${shortDate(from)} – ${shortDate(to)} (suggested)`,
        action: "schedule",
        when: p.day >= window.from ? today : from,
      });
    }
  }
  for (const check of checks) {
    if (out.length >= limit) break;
    const recheck = nzDate(check.recheck_on);
    if (recheck && daysFromToday(recheck, today) > 0) {
      out.push({ text: `Pregnancy recheck ${mediumDate(recheck)}` });
    }
  }
  if (checks.length === 0 && out.length < limit && normalizeStatus(row.status) === STATUS_POSSIBLE) {
    out.push({ text: "Log a pregnancy check when she's checked" });
  }
  const dueStart = nzDate(row.due_start);
  if (dueStart && daysFromToday(dueStart, today) > 0 && out.length < limit) {
    out.push({ text: `Due window opens ${mediumDate(dueStart)}` });
  }
  return out;
}

function hasEventIn(bred: string, window: StorkWindow, events: { startMillis: number }[]): boolean {
  const from = startMillis(addDays(bred, window.from - 3));
  const to = endExclusiveMillis(addDays(bred, window.to + 3));
  return events.some((event) => event.startMillis >= from && event.startMillis < to);
}
