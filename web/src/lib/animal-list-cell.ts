import { defaultKey } from "./action-icons";
import { countsAsDone } from "./today-board";
import { occurrences, type Series } from "./recurrence";
import { parseRrule } from "./rrule";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "./time";
import type { CarePlanRow } from "./types";

/**
 * Animal list cells. AnimalAdapter.bind and CareRepository.todayMarks at 415d6522.
 * Stork is not a TodayMark: AnimalAdapter.bindMarks draws it first when a female
 * has an active breeding (possible or confirmed) and is not deceased.
 */

export const MAX_MARKS = 6;
export const CHOOSE_PET = "Choose at least one pet.";

export type ListMark = { kind: string; icon: string; label: string };

export type MarkLog = {
  planId: string | null;
  at: string;
  action: string;
  review?: string | null;
};

export type MarkEvent = {
  id: string;
  startsAt: string;
  rrule?: string | null;
  petIds: string[];
};

const MARK_LABEL: Record<string, string> = {
  birthday: "Birthday",
  event: "Calendar",
  med: "Meds",
  walk: "Walk",
  feed: "Feed",
  bath: "Bath",
};

export function listTodayMarks(input: {
  petId: string;
  plans: CarePlanRow[];
  logs: MarkLog[];
  events: MarkEvent[];
  birthday: string | null;
  now: Date;
  timeZone: string;
}): ListMark[] {
  const zone = input.timeZone || "UTC";
  const parts = zonedParts(input.now, zone);
  const dayStart = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, zone);
  const dayEnd = addCalendarDays(dayStart, 1, zone);
  const marks: ListMark[] = [];
  const seen = new Set<string>();
  if (birthdayToday(input.birthday, parts.month, parts.day)) {
    pushMark(marks, seen, "birthday", "birthday", "Birthday", "birthday");
  }
  for (const event of input.events) {
    if (!event.petIds.includes(input.petId)) continue;
    if (!eventToday(event, dayStart, dayEnd, zone)) continue;
    pushMark(marks, seen, `event:${event.id}`, "event", "Calendar", "calendar");
  }
  for (const plan of input.plans) {
    if (plan.pet_id !== input.petId) continue;
    if (!planShows(plan, input.logs, dayStart, dayEnd, zone)) continue;
    const kind = plan.kind.trim().toLowerCase() || "care";
    const icon = (plan.icon || "").trim() || defaultKey(kind);
    pushMark(marks, seen, `plan:${plan.id}`, kind, plan.title.trim() || MARK_LABEL[kind] || "Care", icon);
  }
  marks.sort((a, b) => sortKey(a.kind) - sortKey(b.kind) || a.label.localeCompare(b.label));
  return marks.slice(0, MAX_MARKS);
}

function pushMark(marks: ListMark[], seen: Set<string>, key: string, kind: string, label: string, icon: string) {
  if (seen.has(key)) return;
  seen.add(key);
  marks.push({ kind, icon, label });
}

function sortKey(kind: string): number {
  const key = kind.trim().toLowerCase();
  if (key === "birthday") return 0;
  if (key === "event") return 1;
  if (key === "med") return 2;
  if (key === "walk") return 3;
  if (key === "feed") return 4;
  if (key === "bath") return 5;
  return 10;
}

/**
 * CareTimeframe.isLongInterval at 415d6522.
 * Weekly, monthly, yearly, after, a one-shot (repeat none), and daily with interval > 1.
 * A plain daily plan is not long-interval.
 */
export function isLongInterval(plan: { repeat: string; repeat_interval: number | null }): boolean {
  const repeat = plan.repeat.trim().toLowerCase();
  const interval = Math.max(1, plan.repeat_interval || 1);
  if (repeat === "none" || repeat === "once") return true;
  if (repeat === "weekly" || repeat === "monthly" || repeat === "yearly" || repeat === "after") return true;
  if (repeat === "daily" && interval > 1) return true;
  return false;
}

/** CareRepository: due today and not logged, or a long-interval miss still open. */
export function planShows(plan: CarePlanRow, logs: MarkLog[], dayStart: Date, dayEnd: Date, timeZone: string): boolean {
  const kind = plan.kind.trim().toLowerCase();
  if (!kind) return false;
  const series = planSeries(plan, timeZone);
  if (occurrences(series, dayStart, dayEnd, 4).length > 0) {
    return !doneSince(plan.id, logs, dayStart, dayEnd);
  }
  const repeat = plan.repeat.trim().toLowerCase();
  if (!isLongInterval(plan) || (plan.if_missed ?? "").trim().toLowerCase() === "skip") return false;
  const lookback = addCalendarDays(dayStart, -400, timeZone);
  const hits = occurrences({ ...series, repeat: repeat === "after" ? "daily" : series.repeat }, lookback, dayStart, 400).filter(
    (at) => at.getTime() < dayStart.getTime(),
  );
  const last = hits.at(-1);
  if (!last) return false;
  return !logs.some((log) => covers(plan.id, log, last.getTime(), dayStart.getTime()));
}

function planSeries(plan: CarePlanRow, timeZone: string): Series {
  const startRaw = plan.first_due || plan.created_at || "";
  const start = new Date(startRaw);
  return {
    start: Number.isNaN(start.getTime()) ? new Date(0) : start,
    repeat: plan.repeat || "daily",
    interval: Math.max(1, plan.repeat_interval || 1),
    weekdays: plan.weekdays || 0,
    until: plan.until_at ? new Date(plan.until_at) : null,
    timeZone,
  };
}

function doneSince(planId: string, logs: MarkLog[], from: Date, to: Date): boolean {
  return logs.some((log) => covers(planId, log, from.getTime(), to.getTime()));
}

function covers(planId: string, log: MarkLog, from: number, to: number): boolean {
  if (log.planId !== planId) return false;
  const action = log.action.trim() ? log.action : "given";
  if (!countsAsDone(action, log.review)) return false;
  const at = Date.parse(log.at);
  return Number.isFinite(at) && at >= from && at < to;
}

function birthdayToday(birthday: string | null, month: number, day: number): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthday ?? "");
  if (!match) return false;
  return Number(match[2]) === month && Number(match[3]) === day;
}

function eventToday(event: MarkEvent, dayStart: Date, dayEnd: Date, timeZone: string): boolean {
  const start = new Date(event.startsAt);
  if (Number.isNaN(start.getTime())) return false;
  const rule = parseRrule(event.rrule);
  const series: Series = {
    start,
    repeat: rule.repeat || "none",
    interval: rule.interval || 1,
    weekdays: rule.weekdays || 0,
    until: rule.until,
    timeZone,
  };
  return occurrences(series, dayStart, dayEnd, 4).length > 0;
}

/** Breeding.isActiveStatus: possible or confirmed. Stork stays off a deceased row. */
export function storkFor(status: string | null | undefined, deceased: boolean): boolean {
  if (deceased) return false;
  const key = (status ?? "").trim().toLowerCase();
  return key === "possible" || key === "confirmed";
}

export function accessOut(petId: string, grants: { ownerUserId: string; petIds: string[]; status: string }[], me: string): boolean {
  const owner = me.trim();
  if (!owner) return false;
  return grants.some(
    (grant) =>
      grant.ownerUserId === owner &&
      grant.petIds.includes(petId) &&
      !/revok|end|cancel/i.test(grant.status),
  );
}

/** AwayFlags.reasonFor: sitter and vet only. A family preset is household access, not a stay. */
export function awayReasons(share: { role?: string | null; preset?: string | null } | null, familyPlan: boolean): Array<"sitter" | "vet"> {
  if (!share) return [];
  const preset = (share.preset ?? "").trim().toLowerCase();
  if (familyPlan && preset === "family") return [];
  if (preset === "family") return [];
  const reason = reasonFor(preset) ?? reasonFor((share.role ?? "").trim().toLowerCase());
  return reason ? [reason] : [];
}

function reasonFor(key: string): "sitter" | "vet" | null {
  if (key === "sitter" || key === "pet sitter") return "sitter";
  if (key === "vet") return "vet";
  return null;
}

export function shareRoleLabel(share: { role?: string | null; preset?: string | null } | null): string {
  const preset = (share?.preset ?? "").trim().toLowerCase();
  const role = (share?.role ?? "").trim().toLowerCase();
  const key = preset && preset !== "general" ? preset : role;
  if (key === "sitter") return "Pet Sitter";
  if (key === "vet") return "Vet";
  if (key === "viewer") return "Viewer";
  if (key === "editor") return "Editor";
  if (key === "family") return "Family";
  if (key === "owner") return "Owner";
  return "";
}

/**
 * AnimalAdapter count line. Group is "%d %s" plus the place.
 * A transferred pet with a date uses the former strings. Recipient name wins.
 */
export function countLine(input: {
  group: boolean;
  headCount: number;
  typeLabel: string;
  place: string;
  status: string;
  stub: boolean;
  transferredAt: number;
  recipient: string;
}): string {
  if (input.status.trim().toLowerCase() === "transferred" && input.transferredAt > 0) {
    const who = input.recipient.trim();
    if (who) return `Transferred to ${who}`;
    const when = new Date(input.transferredAt).toLocaleDateString("en-US", { dateStyle: "medium" });
    return input.stub ? `Stub · transferred ${when}` : `Transferred ${when}`;
  }
  if (input.group) {
    const count = `${Math.max(0, input.headCount)} ${input.typeLabel}`.trim();
    return input.place ? `${count} · ${input.place}` : count;
  }
  return input.place;
}

/** Share role, or the no-slot line when the phone recorded that this pet did not back up. */
export function sharedLine(roleLabel: string, noSlot: boolean): string {
  if (roleLabel) return roleLabel;
  return noSlot ? "Not backed up — no free slot" : "";
}

export function daysLeft(purgeAt: number, now: number): number {
  if (!purgeAt || purgeAt <= now) return 0;
  return Math.ceil((purgeAt - now) / 86_400_000);
}

export function daysLeftLabel(purgeAt: number, now: number): string {
  return `${daysLeft(purgeAt, now)} days left · Restore`;
}

/**
 * TransferRepository.restoreLocked at 415d6522.
 * active false is the trash "Restore" control: transferred, archived, keep mode full.
 * active true is the Active button: status active, not archived.
 * Both clear purge_at and purged. The phone's next pull copies this payload.
 */
export function restorePatch(active: boolean): Record<string, unknown> {
  if (active) {
    return { status: "active", archived: false, purge_at: 0, purged: false, keep_mode: "", archive_reason: "" };
  }
  return {
    status: "transferred",
    archived: true,
    purge_at: 0,
    purged: false,
    keep_mode: "full",
    archive_reason: "transferred",
  };
}

/** Options sheet: Open always. Edit needs profile edit and is not an ePet. Log needs care logging. */
export function rowMenu(input: { epet: boolean; child: boolean; shared: boolean; role: string }): { open: true; edit: boolean; log: boolean } {
  const role = input.role.trim().toLowerCase();
  const canEdit = !input.epet && !input.child && (!input.shared || role === "editor");
  const canLog = !input.shared || role === "sitter" || role === "vet" || role === "editor" || role === "family";
  return { open: true, edit: canEdit, log: canLog };
}

export type CsvPet = {
  name: string;
  nickname: string;
  type: string;
  breed: string;
  sex: string;
  birthday: string;
  petCode: string;
  microchip: string;
  place: string;
  status: string;
  shared: boolean;
  health: boolean;
};

export type CsvHealth = {
  petName: string;
  kind: string;
  title: string;
  givenOn: string;
  nextDue: string;
  product: string;
  lot: string;
  vet: string;
  result: string;
  note: string;
};

/** ExportCsv.animals. Meds, notes, and costs stay off: the list does not load them. */
export function animalsCsv(pets: CsvPet[]): string {
  const rows = [
    ["Name", "Nickname", "Type", "Breed", "Sex", "Birthday", "Pet ID", "Microchip", "Place", "Status", "Access"],
    ...pets.map((pet) => [
      pet.name,
      pet.nickname,
      pet.type,
      pet.breed,
      pet.sex,
      pet.birthday,
      pet.petCode,
      pet.microchip,
      pet.place,
      pet.status,
      pet.shared ? "Shared with me" : "Mine",
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

/** ExportCsv.health. Pets the reader cannot see health for are left out. */
export function healthCsv(rows: CsvHealth[]): string {
  const body = [
    ["Pet or group", "Kind", "Name", "Given on", "Next due", "Product", "Lot", "Vet", "Result", "Note"],
    ...rows.map((row) => [
      row.petName,
      healthKind(row.kind),
      row.title,
      row.givenOn,
      row.nextDue,
      row.product,
      row.lot,
      row.vet,
      row.result,
      row.note,
    ]),
  ];
  return body.map((row) => row.map(csvCell).join(",")).join("\n");
}

function healthKind(kind: string): string {
  const key = kind.trim().toLowerCase();
  if (key === "vaccine") return "Vaccine";
  if (key === "vet_visit" || key === "vet visit") return "Vet visit";
  if (key === "test") return "Test";
  if (key === "procedure") return "Procedure";
  return kind;
}

function csvCell(value: string): string {
  const text = value ?? "";
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/**
 * ExportAccess.forAnimal at 415d6522.
 * The owner exports health. A covering grant uses scopes.health()
 * (the health switch, or meds when that switch was never set).
 * With no grant, health follows canSeeMeds (pet_shares.share_meds).
 * A Pet Sitter or vet whose health scope is off does not get those rows.
 */
export function canExportHealth(input: {
  owned: boolean;
  grant?: { health: boolean | null; meds: boolean } | null;
  shareMeds?: boolean;
}): boolean {
  if (input.owned) return true;
  if (input.grant) return input.grant.health ?? input.grant.meds;
  return input.shareMeds === true;
}

/**
 * PetAccessScopes.health at 415d6522: health.view when set, otherwise meds.
 * Missing keys follow the preset (Pet Sitter, vet, and family include meds).
 */
export function grantHealthScope(scopes: unknown, preset = ""): { health: boolean | null; meds: boolean } {
  const obj = scopes && typeof scopes === "object" ? (scopes as Record<string, unknown>) : {};
  const health = readFlag(obj, ["health.view", "health", "share_health"]);
  const medsFlag = readFlag(obj, ["meds.view", "meds", "share_meds"]);
  const meds = medsFlag ?? presetMeds(preset);
  return { health, meds };
}

function presetMeds(preset: string): boolean {
  const key = preset.trim().toLowerCase();
  return key === "sitter" || key === "vet" || key === "family";
}

function readFlag(obj: Record<string, unknown>, keys: string[]): boolean | null {
  for (const key of keys) {
    if (!(key in obj) || obj[key] == null) continue;
    const value = obj[key];
    if (typeof value === "boolean") return value;
    const text = String(value).trim().toLowerCase();
    if (text === "true" || text === "1") return true;
    if (text === "false" || text === "0") return false;
  }
  return null;
}
