/**
 * Pet page copy, + menu, Recent merge, About lines, and share gates.
 * Matched to PetProfileV2Activity / PetLogSheetV2 / PetSimpleV2Fragment at 19ab78ea.
 */

import { isMedicationKind } from "./today-board";
import { kindLabel } from "./action-icons";
import { sharedWithMe, type ShareMark } from "./animal-own";

export const PET_COPY = {
  back: "Back",
  more: "More",
  log: "Log",
  today: "Today",
  recent: "Recent",
  photos: "Photos",
  about: "About",
  todayNone: "Nothing due today",
  todayEmpty: "Nothing scheduled today.",
  seeAll: "See all",
  seeAllHistory: "See all history",
  add: "+",
  addSchedule: "Add to schedule",
  edit: "Edit",
  recentEmpty: "No logs yet.",
  photosEmpty: "No gallery photos yet.",
  undo: "Undo",
  logged: "Logged",
  otherSaved: "Entry saved",
  otherAction: "Other entry",
  note: "Note",
  photo: "Photo",
  document: "Document",
  health: "Health event",
  water: "Water",
  weight: "Weight",
  inArea: (area: string) => `In ${area}`,
  logCare: "Log care",
  addMed: "Add med",
  addEvent: "Add event",
  you: "You",
  deceased: "Deceased",
  archived: "Archived",
  noAccessPhoto: "Only the pet's owner or an editor can change this.",
  changePhoto: "Change photo",
  changeBanner: "Change banner",
} as const;

export type PetShare = ShareMark & { share_meds?: boolean | null };

export type PetAccess = {
  owner: boolean;
  canLog: boolean;
  canLogMed: boolean;
  canSeeMeds: boolean;
  canSeeGallery: boolean;
  canChangePhotos: boolean;
  canEdit: boolean;
  canAddNote: boolean;
  canAddPhoto: boolean;
  canAddDocument: boolean;
  canAddEvent: boolean;
  canAddSchedule: boolean;
};

export function petAccess(input: {
  userId: string | null | undefined;
  ownerUserId: string | null | undefined;
  share?: PetShare | null;
  familyPlan?: boolean;
  frozen?: boolean;
}): PetAccess {
  const me = (input.userId ?? "").trim();
  const ownerId = (input.ownerUserId ?? "").trim();
  const owner = Boolean(me) && Boolean(ownerId) && me === ownerId;
  const shared = sharedWithMe(input.share, Boolean(input.familyPlan));
  const role = (input.share?.role ?? "").trim().toLowerCase();
  const viewer = shared && (role === "viewer" || (input.share?.preset ?? "").trim().toLowerCase() === "viewer");
  const frozen = Boolean(input.frozen);
  const canLog = !frozen && (owner || (shared && !viewer) || (!shared && !ownerId));
  const canSeeMeds = owner || !shared || input.share?.share_meds !== false;
  const canLogMed = canLog && canSeeMeds;
  const canEdit = !frozen && owner;
  const canChangePhotos = !frozen && owner;
  return {
    owner,
    canLog,
    canLogMed,
    canSeeMeds,
    canSeeGallery: !frozen && (owner || shared || canLog),
    canChangePhotos,
    canEdit,
    canAddNote: canLog,
    canAddPhoto: canChangePhotos || canLog,
    canAddDocument: canEdit || canLog,
    canAddEvent: canEdit || canLog,
    canAddSchedule: false,
  };
}

export type LogMenuAction =
  | { key: string; kind: string; special: ""; label: string; icon: string }
  | { key: string; kind: ""; special: "note" | "photo" | "document" | "other_entry" | "health"; label: string; icon: string };

/** PetLogSheetV2.openLogSheet order at 19ab78ea. */
export function logMenuActions(input: {
  planKinds: string[];
  canLog: boolean;
  canLogMed: boolean;
  canAddNote: boolean;
  canAddPhoto: boolean;
  canAddDocument: boolean;
  canAddEvent: boolean;
}): LogMenuAction[] {
  if (!input.canLog) return [];
  const actions: LogMenuAction[] = [];
  const seen = new Set<string>();
  for (const raw of input.planKinds) {
    const kind = menuKind(raw);
    if (!kind || kind === "harvest" || seen.has(kind)) continue;
    if (isMedicationKind(kind) && !input.canLogMed) continue;
    seen.add(kind);
    actions.push(kindAction(kind));
  }
  addKind(actions, seen, "feed");
  addKind(actions, seen, "water");
  if (input.canLogMed) addKind(actions, seen, "med");
  addKind(actions, seen, "weight");
  if (input.canAddNote) {
    actions.push({ key: "note", kind: "", special: "note", label: PET_COPY.note, icon: "clipboard" });
  }
  if (input.canAddPhoto) {
    actions.push({ key: "photo", kind: "", special: "photo", label: PET_COPY.photo, icon: "gallery" });
  }
  if (input.canAddDocument) {
    actions.push({ key: "document", kind: "", special: "document", label: PET_COPY.document, icon: "clipboard" });
  }
  actions.push({ key: "other", kind: "", special: "other_entry", label: PET_COPY.otherAction, icon: "clipboard" });
  if (input.canAddEvent) {
    actions.push({ key: "health", kind: "", special: "health", label: PET_COPY.health, icon: "health" });
  }
  return actions;
}

function menuKind(raw: string): string {
  const kind = raw.trim().toLowerCase();
  if (kind === "medication" || kind === "meds" || kind === "medicine" || kind === "pill") return "med";
  return kind;
}

function addKind(actions: LogMenuAction[], seen: Set<string>, kind: string) {
  if (seen.has(kind)) return;
  seen.add(kind);
  actions.push(kindAction(kind));
}

function kindAction(kind: string): LogMenuAction {
  const label = kind === "water" ? PET_COPY.water : kind === "weight" ? PET_COPY.weight : kindLabel(kind);
  const icon = kind === "water" ? "water" : kind === "weight" ? "scale" : kind;
  return { key: kind, kind, special: "", label, icon };
}

export type RecentItem = {
  id: string;
  at: number;
  title: string;
  meta: string;
  kind: string;
  source: "log" | "health" | "harvest";
};

export function mergeRecent(input: {
  logs: Array<{ id: string; kind: string; body: string; happened_at: string; action?: string | null; who?: string | null }>;
  health: Array<{ id: string; kind: string; title: string; given_on: string }>;
  harvest: Array<{ id: string; title: string; happened_at: string }>;
  seeLogs: boolean;
  seeMeds: boolean;
  seeHealth: boolean;
  seeHarvest: boolean;
  now?: number;
}): RecentItem[] {
  const rows: RecentItem[] = [];
  if (input.seeLogs) {
    for (const log of input.logs) {
      if ((log.action ?? "").trim().toLowerCase() === "missed") continue;
      if (isMedicationKind(log.kind) && !input.seeMeds) continue;
      const who = (log.who ?? "").trim() || PET_COPY.you;
      rows.push({
        id: `log:${log.id}`,
        at: Date.parse(log.happened_at) || 0,
        title: (log.body || kindLabel(log.kind) || "Care").trim(),
        meta: `${relative(log.happened_at, input.now)} · by ${who}`,
        kind: log.kind,
        source: "log",
      });
    }
  }
  if (input.seeHealth) {
    for (const row of input.health) {
      const day = Date.parse(`${row.given_on}T12:00:00Z`) || 0;
      rows.push({
        id: `health:${row.id}`,
        at: day,
        title: row.title || kindLabel(row.kind),
        meta: `${kindLabel(row.kind)} · ${formatDay(row.given_on)}`,
        kind: row.kind,
        source: "health",
      });
    }
  }
  if (input.seeHarvest) {
    for (const row of input.harvest) {
      rows.push({
        id: `harvest:${row.id}`,
        at: Date.parse(row.happened_at) || 0,
        title: row.title,
        meta: `Harvest · ${relative(row.happened_at, input.now)}`,
        kind: "harvest",
        source: "harvest",
      });
    }
  }
  return rows.filter((row) => row.at > 0).sort((a, b) => b.at - a.at).slice(0, 3);
}

export function ageDisplay(birthday: string | null | undefined, now = new Date(), typedAge = ""): string {
  if (!birthday) return typedAge.trim();
  const born = new Date(`${birthday.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(born.getTime())) return typedAge.trim();
  let years = now.getUTCFullYear() - born.getUTCFullYear();
  let months = now.getUTCMonth() - born.getUTCMonth();
  if (now.getUTCDate() < born.getUTCDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return typedAge.trim();
  if (years === 0) return months === 1 ? "1 month" : `${months} months`;
  if (months === 0) return years === 1 ? "1 year" : `${years} years`;
  const yearPart = years === 1 ? "1 year" : `${years} years`;
  const monthPart = months === 1 ? "1 month" : `${months} months`;
  return `${yearPart}, ${monthPart}`;
}

export function sexLabel(sex: string | null | undefined): string {
  const value = (sex ?? "").trim().toLowerCase();
  if (value === "male" || value === "m") return "Male";
  if (value === "female" || value === "f") return "Female";
  return "Unknown";
}

export function canReproduceLabel(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toLowerCase();
  if (raw === "yes" || raw === "true" || raw === "1") return "Yes";
  if (raw === "no" || raw === "false" || raw === "0") return "No";
  return "Unknown";
}

export type AboutField = { label: string | null; value: string };

/** Split "Age: 4 years" so the label can be bold like the app About rows. */
export function splitAboutLine(line: string): AboutField {
  const match = line.match(/^([A-Za-z][A-Za-z ]*:)\s*(.*)$/);
  if (!match) return { label: null, value: line };
  return { label: match[1], value: match[2] };
}

export function aboutFields(input: {
  birthday?: string | null;
  typedAge?: string;
  sex?: string | null;
  breed?: string | null;
  scientificName?: string | null;
  weight?: string | null;
  headCount?: number | null;
  deceased?: boolean | null;
  archived?: boolean | null;
  status?: string | null;
  notes?: string | null;
  canReproduce?: string | null;
  now?: Date;
}): AboutField[] {
  return aboutLines(input).map(splitAboutLine);
}

export function aboutLines(input: {
  birthday?: string | null;
  typedAge?: string;
  sex?: string | null;
  breed?: string | null;
  scientificName?: string | null;
  weight?: string | null;
  headCount?: number | null;
  deceased?: boolean | null;
  archived?: boolean | null;
  status?: string | null;
  notes?: string | null;
  canReproduce?: string | null;
  now?: Date;
}): string[] {
  const lines: string[] = [];
  const age = ageDisplay(input.birthday, input.now, input.typedAge ?? "");
  if (age) lines.push(`Age: ${age}`);
  lines.push(`Sex: ${sexLabel(input.sex)}`);
  const breed = (input.breed ?? "").trim();
  if (breed) lines.push(`Breed: ${breed}`);
  const science = (input.scientificName ?? "").trim();
  if (science) lines.push(science);
  const weight = (input.weight ?? "").trim();
  if (weight) lines.push(`Weight: ${weight}`);
  const heads = input.headCount ?? 0;
  if (heads > 1) lines.push(`Head count: ${heads}`);
  if (input.deceased) lines.push(PET_COPY.deceased);
  if (input.archived) lines.push(PET_COPY.archived);
  else if ((input.status ?? "").trim() && (input.status ?? "").trim().toLowerCase() !== "active") {
    lines.push(`Status: ${input.status}`);
  }
  const notes = (input.notes ?? "").trim();
  if (notes) lines.push(`Notes: ${notes}`);
  if (input.canReproduce !== undefined) {
    lines.push(`Can reproduce: ${canReproduceLabel(input.canReproduce)}`);
  }
  return lines;
}

export function speciesLine(input: { commonName?: string | null; type?: string | null; kind?: string | null; breed?: string | null; headCount?: number | null }): string {
  const common = (input.commonName || input.type || input.kind || "").trim();
  const breed = (input.breed ?? "").trim();
  const parts = [common, breed].filter((part, index, all) => part && all.indexOf(part) === index);
  const line = parts.join(" · ");
  const heads = input.headCount ?? 0;
  if (heads > 1) return line ? `${line} · ${heads}` : String(heads);
  return line;
}

export function holdBannerText(untilMs: number, now = Date.now()): string | null {
  if (untilMs <= 0) return null;
  const days = Math.ceil((untilMs - now) / 86_400_000);
  if (days <= 0) return "Records removed today";
  return days === 1 ? "Records removed in 1 day" : `Records removed in ${days} days`;
}

function relative(iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "";
  const delta = now - at;
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDay(iso);
}

function formatDay(iso: string): string {
  const date = new Date(iso.includes("T") ? iso : `${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}
