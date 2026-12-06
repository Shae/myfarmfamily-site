import { getSupabase } from "./supabase";
import { readPreview } from "./preview";
import type { WriteResult } from "./writes";

/** Visible name for a key kind. Identifiers stay sitter, vet, family, and general. */
/** FamilyPowers.allows("keys.give"): adults and people outside a family may give a key. A kid needs the switch. */
export function canGiveKeys(
  powers: { in_family?: boolean; people?: { me?: boolean; user_id?: string; powers?: Record<string, boolean> }[] } | null | undefined,
  userId: string,
  kid: boolean,
): boolean {
  if (!powers?.in_family || !kid) return true;
  const me = (powers.people ?? []).find((person) => person.me === true || person.user_id === userId);
  if (!me) return true;
  return me.powers?.["keys.give"] === true;
}

export const KEY_SCOPE_FIELDS: { key: string; label: string }[] = [
  { key: "gallery", label: "Gallery" },
  { key: "schedule", label: "Schedule" },
  { key: "history", label: "History" },
  { key: "notes", label: "Notes" },
  { key: "meds", label: "Meds" },
  { key: "docs", label: "Documents" },
  { key: "familyTree", label: "Family tree" },
  { key: "logCare", label: "Log care" },
  { key: "giveMeds", label: "Give meds" },
  { key: "notesWrite", label: "Write notes" },
  { key: "eventsWrite", label: "Write events" },
  { key: "harvestLog", label: "Log harvest" },
  { key: "breedingLog", label: "Log breeding" },
  { key: "canEdit", label: "Edit" },
  { key: "headCounts", label: "Head counts" },
  { key: "canTransfer", label: "Transfer" },
  { key: "harvestFinal", label: "Finish harvest" },
  { key: "myGallery", label: "My Gallery" },
];

export function keyKindLabel(kind: string): string {
  switch (kind.trim().toLowerCase()) {
    case "sitter":
      return "Pet Sitter";
    case "vet":
      return "Vet";
    case "family":
      return "Family";
    case "general":
      return "General";
    case "child":
      return "Child";
    default:
      return kind.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
}

/** Family and General keys. Payloads match SeatFill.fillBody and PetAccessScopes.toJson. */

export type KeyKind = "family" | "general";

export type KeySeat = {
  id: string;
  kind: string;
  state: string;
  fillable: boolean;
  holder: string;
  holderUserId: string;
  preset: string;
  contractId: string;
};

export type KeyBoard = {
  plan: string;
  householdState: string;
  familyReady: number;
  generalReady: number;
  seats: KeySeat[];
  error: string;
};

export type KeyFill = {
  kind: KeyKind;
  email: string;
  contactId: string;
  child: boolean;
  scope: "pets" | "location";
  petIds: string[];
  locationId: string;
  openEnded: boolean;
  endAt: string;
  scopes?: Record<string, unknown>;
};

const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const SEAT_MESSAGES: Record<string, string> = {
  no_empty_seat: "No empty key of that kind. Extra keys are bought in the My Farm Family mobile app.",
  household_required: "A Family key needs an active household.",
  family_scope_fixed: "A Family key covers the whole household.",
  already_holds_seat: "That person already holds a key of this kind.",
  cannot_grant_self: "A key can't be given to the account that owns it.",
  invalid_email: "That email address isn't usable.",
  holder_required: "Choose a contact or enter an email.",
  holder_not_found: "Choose a contact or enter an email.",
  contact_not_found: "That contact isn't on this account.",
  contact_not_linked: "That contact has no email and no linked sign-in.",
  contact_no_email: "That contact has no email.",
  pets_required: "Choose at least one animal.",
  pet_not_owned: "One of those animals isn't on this account.",
  location_required: "Choose a Place.",
  location_not_owned: "That Place isn't on this account.",
  invalid_scope_mode: "A General key covers animals or one Place.",
  invalid_preset: "That key type isn't allowed.",
  invalid_preset_for_general: "A General key uses the General preset.",
  scope_not_allowed_for_general: "That coverage isn't allowed on a General key.",
  seat_occupied: "That key is already in use.",
  seat_consumed: "That key has already been used.",
  seat_disabled: "That key is turned off.",
  seat_reserved_for_transfer: "That key is held for a transfer.",
  seat_not_found: "That key is gone.",
  forbidden: "Your account can't change that key.",
  unauthorized: "Sign in again, then try the key.",
  seat_fill_failed: "The key could not be created.",
};

export function emptyBoard(error = ""): KeyBoard {
  return { plan: "", householdState: "", familyReady: 0, generalReady: 0, seats: [], error };
}

export function previewKeyBoard(): KeyBoard {
  return {
    plan: "family",
    householdState: "active",
    familyReady: 2,
    generalReady: 1,
    seats: [
      {
        id: "seat-family",
        kind: "family",
        state: "active",
        fillable: false,
        holder: "Sam",
        holderUserId: "",
        preset: "family",
        contractId: "contract-family",
      },
    ],
    error: "",
  };
}

/** Same flags PetAccessScopes writes for a Family, Child, or General key. */
export function keyScopes(kind: KeyKind, child: boolean): Record<string, unknown> {
  if (kind === "family" && child) {
    return scopeJson({
      gallery: true,
      schedule: true,
      history: true,
      notes: false,
      meds: false,
      docs: false,
      familyTree: false,
      logCare: true,
      giveMeds: false,
      notesWrite: false,
      eventsWrite: false,
      harvestLog: false,
      breedingLog: false,
      canEdit: false,
      headCounts: false,
      canTransfer: false,
      harvestFinal: false,
      historyDays: null,
      myGallery: true,
    });
  }
  if (kind === "family") {
    return scopeJson({
      gallery: true,
      schedule: true,
      history: true,
      notes: true,
      meds: true,
      docs: true,
      familyTree: true,
      logCare: true,
      giveMeds: true,
      notesWrite: true,
      eventsWrite: true,
      harvestLog: true,
      breedingLog: true,
      canEdit: true,
      headCounts: true,
      canTransfer: true,
      harvestFinal: true,
      historyDays: null,
      myGallery: true,
    });
  }
  return scopeJson({
    gallery: false,
    schedule: true,
    history: true,
    notes: false,
    meds: false,
    docs: false,
    familyTree: false,
    logCare: true,
    giveMeds: false,
    notesWrite: false,
    eventsWrite: false,
    harvestLog: false,
    breedingLog: false,
    canEdit: false,
    headCounts: false,
    canTransfer: false,
    harvestFinal: false,
    historyDays: 30,
    myGallery: true,
  });
}

function scopeJson(flags: {
  gallery: boolean;
  schedule: boolean;
  history: boolean;
  notes: boolean;
  meds: boolean;
  docs: boolean;
  familyTree: boolean;
  logCare: boolean;
  giveMeds: boolean;
  notesWrite: boolean;
  eventsWrite: boolean;
  harvestLog: boolean;
  breedingLog: boolean;
  canEdit: boolean;
  headCounts: boolean;
  canTransfer: boolean;
  harvestFinal: boolean;
  historyDays: number | null;
  myGallery: boolean;
}): Record<string, unknown> {
  return {
    "photos.view": true,
    "gallery.view": flags.gallery,
    "schedule.view": flags.schedule,
    "care_log.view": flags.history,
    "notes.view": flags.notes ? "all" : "none",
    "meds.view": flags.meds,
    "health.view": flags.meds,
    "money.view": false,
    "docs.view": flags.docs,
    "docs.write": false,
    "family_tree.view": flags.familyTree,
    "care_log.write": flags.logCare,
    "meds.give": flags.meds && flags.giveMeds,
    "notes.write": flags.notesWrite,
    "events.write": flags.eventsWrite,
    "harvest.log": flags.harvestLog,
    "breeding.log": flags.breedingLog,
    edit: flags.canEdit,
    "head_counts.edit": flags.headCounts,
    "pets.transfer": flags.canTransfer,
    "harvest.final": flags.harvestFinal,
    shared_gallery: true,
    my_gallery: flags.myGallery,
    history_days: flags.historyDays,
  };
}

/** Checked before seat_fill, same rules as SeatFill.localProblem. */
export function keyFillProblem(fill: KeyFill): string {
  if (fill.kind === "family") return "";
  if (fill.scope === "location") return UUID.test(fill.locationId.trim()) ? "" : "location_required";
  return fill.petIds.some((id) => UUID.test(id.trim())) ? "" : "pets_required";
}

/** seat_fill body. Family stops after preset and scopes, the way SeatFill.fillBody does. */
export function keyFillBody(fill: KeyFill): Record<string, unknown> {
  const body: Record<string, unknown> = { p_kind: fill.kind };
  const contactId = fill.contactId.trim();
  const email = fill.email.trim();
  if (contactId) body.p_contact_id = contactId;
  else if (email) body.p_email = email;
  if (fill.kind === "family") {
    body.p_preset = fill.child ? "child" : "family";
    body.p_scopes = fill.scopes ?? keyScopes("family", fill.child);
    return body;
  }
  body.p_scope_mode = fill.scope === "location" ? "location" : "pets";
  if (fill.scope === "location") {
    const place = fill.locationId.trim();
    body.p_location_id = UUID.test(place) ? place : null;
  } else {
    body.p_pet_ids = fill.petIds.map((id) => id.trim()).filter((id) => UUID.test(id));
  }
  body.p_preset = "general";
  body.p_scopes = fill.scopes ?? keyScopes("general", false);
  body.p_open_ended = fill.openEnded;
  body.p_end_at = fill.openEnded || !fill.endAt ? null : `${fill.endAt}T23:59:59.000Z`;
  return body;
}

export function parseKeyBoard(raw: unknown): KeyBoard {
  const body = unwrap(raw);
  if (!body) return emptyBoard("Couldn't read the keys.");
  const kinds = record(body.kinds);
  const counts = record(body.counts);
  const seats = [...seatsOf(kinds.family, "family"), ...seatsOf(kinds.general, "general")];
  return {
    plan: text(body.plan),
    householdState: text(body.household_state),
    familyReady: readyCount(counts.family, seats, "family"),
    generalReady: readyCount(counts.general, seats, "general"),
    seats: seats.filter((seat) => seat.state !== "empty"),
    error: "",
  };
}

export function seatMessage(error: { message?: string; details?: string; hint?: string } | null, fallback: string): string {
  const blob = `${error?.message ?? ""} ${error?.details ?? ""} ${error?.hint ?? ""}`.toLowerCase();
  for (const code of Object.keys(SEAT_MESSAGES)) {
    if (blob.includes(code)) return SEAT_MESSAGES[code];
  }
  if (/42501|permission|policy/.test(blob)) return "Your account can't change that key.";
  return fallback;
}

export async function loadKeyBoard(): Promise<KeyBoard> {
  if (readPreview()) return previewKeyBoard();
  const { data, error } = await getSupabase().rpc("seats_owner_list");
  if (error) return emptyBoard(seatMessage(error, "Couldn't load keys."));
  return parseKeyBoard(data);
}

export async function createKey(fill: KeyFill): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const problem = keyFillProblem(fill);
  if (problem) return { ok: false, message: SEAT_MESSAGES[problem] ?? "That key isn't ready." };
  if (!fill.contactId.trim() && !fill.email.trim()) {
    return { ok: false, message: SEAT_MESSAGES.holder_required };
  }
  if (fill.kind === "general" && !fill.openEnded && !fill.endAt.trim()) {
    return { ok: false, message: "Choose the day the key ends, or leave it open-ended." };
  }
  const { error } = await getSupabase().rpc("seat_fill", keyFillBody(fill));
  if (error) return { ok: false, message: seatMessage(error, "Couldn't create that key.") };
  return { ok: true };
}

/** SeatRepository.accept / decline. Same id body as seat_contract_end. */
export async function respondHeldKey(contractId: string, accept: boolean): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const id = contractId.trim();
  if (!UUID.test(id)) return { ok: false, message: "That key is gone." };
  const name = accept ? "seat_contract_accept" : "seat_contract_decline";
  const { error } = await getSupabase().rpc(name, { p_contract_id: id });
  if (error) return { ok: false, message: seatMessage(error, accept ? "Couldn't accept that key." : "Couldn't decline that key.") };
  return { ok: true };
}

export async function endKey(contractId: string): Promise<WriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  const id = contractId.trim();
  if (!UUID.test(id)) return { ok: false, message: "That key is gone." };
  const { error } = await getSupabase().rpc("seat_contract_end", { p_contract_id: id });
  if (error) return { ok: false, message: seatMessage(error, "Couldn't end that key.") };
  return { ok: true };
}

/** AccessSectionFragment keeps CONSUMED and ENDED seats for History. */
export function isHistorySeat(state: string): boolean {
  const value = state.trim().toLowerCase();
  return value === "consumed" || value === "ended";
}

export function historySeats<T extends { state: string }>(seats: readonly T[]): T[] {
  return seats.filter((seat) => isHistorySeat(seat.state));
}

function readyCount(countRow: unknown, seats: KeySeat[], kind: string): number {
  const row = record(countRow);
  const fromCounts = numberOf(row.fillable);
  if (Object.keys(row).length > 0) return fromCounts;
  return seats.filter((seat) => seat.kind === kind && seat.fillable && seat.state === "empty").length;
}

function seatsOf(raw: unknown, fallbackKind: string): KeySeat[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const row = record(item);
    const id = text(row.seat_id) || text(row.id);
    if (!id) return [];
    const contract = record(row.contract);
    const holder = record(contract.holder);
    const state = text(row.state).toLowerCase() || "empty";
    return [
      {
        id,
        kind: text(row.kind) || fallbackKind,
        state,
        fillable: row.fillable === true || (row.fillable == null && state === "empty"),
        holder: text(holder.display_name) || text(holder.name) || text(holder.email),
        holderUserId: text(holder.user_id) || text(holder.userId) || text(contract.holder_user_id),
        preset: text(contract.preset),
        contractId: text(contract.contract_id) || text(contract.id),
      },
    ];
  });
}

function unwrap(raw: unknown): Record<string, unknown> | null {
  const row = record(raw);
  const nested = record(row.data);
  if (nested.kinds || nested.plan) return nested;
  if (row.kinds || row.plan || row.counts) return row;
  return Object.keys(row).length ? row : null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
