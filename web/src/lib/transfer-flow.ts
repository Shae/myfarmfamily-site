/**
 * Rehome payload from RehomeFragment.submit and AnimalRepository.createTransferBatchLocked.
 * p_options keys: AnimalRepository.java 6875–6916 and transferPicksJsonLocked 3993–4076.
 * p_cover_slots: RehomeFragment.java 1581–1582 and 1642–1644, then CloudTransferBatches.create.
 * Tests build these objects. They never call transfer_batch_create.
 */

export const TRANSFER_METHODS = ["qr", "email", "account"] as const;

export type TransferMethod = (typeof TRANSFER_METHODS)[number];

/** TransferPicks.TYPES, in the order TransferSendChoices shows them. Photos start off. */
export const TRANSFER_RECORD_TYPES = ["photos", "docs", "health", "logs", "notes", "meds", "schedule"] as const;

export type TransferRecordType = (typeof TRANSFER_RECORD_TYPES)[number];

export type TransferRecordMode = "all" | "none";

export const TRANSFER_RECORD_LABELS: Record<TransferRecordType, string> = {
  photos: "Photos",
  docs: "Documents",
  health: "Health records",
  logs: "Logs",
  notes: "Notes",
  meds: "Meds",
  schedule: "Care plans",
};

export function defaultTransferRecords(): Record<TransferRecordType, TransferRecordMode> {
  return {
    photos: "none",
    docs: "all",
    health: "all",
    logs: "all",
    notes: "all",
    meds: "all",
    schedule: "all",
  };
}

export type TransferCostState =
  | { kind: "paid" }
  | { kind: "token" }
  | { kind: "pack" }
  | { kind: "behalf"; name: string }
  | { kind: "unknown" };

/** RehomeFragment.paintCost / costSummary. Paid is PlanStatus.notFree. A token is a balance of at least 1. Empty wallet is the $0.99 pack. */
export function transferCostFrom(input: { paid: boolean; tokens: number | null; behalfName?: string }): TransferCostState {
  const behalf = input.behalfName?.trim() ?? "";
  if (behalf) return { kind: "behalf", name: behalf };
  if (input.paid) return { kind: "paid" };
  if (input.tokens == null) return { kind: "unknown" };
  if (input.tokens >= 1) return { kind: "token" };
  return { kind: "pack" };
}

export function transferCostLine(state: TransferCostState): string {
  if (state.kind === "behalf") return `Paid by ${state.name}`;
  if (state.kind === "paid") return "Free";
  if (state.kind === "token") return "1 token";
  if (state.kind === "pack") return "$0.99";
  return "";
}

export function transferCostReady(state: TransferCostState): boolean {
  return state.kind === "paid" || state.kind === "token" || state.kind === "behalf";
}

export type TransferCreateInput = {
  petIds: string[];
  petNames?: string[];
  method: TransferMethod;
  email: string;
  message: string;
  locationId: string;
  records?: Partial<Record<TransferRecordType, TransferRecordMode>>;
  cover: boolean;
  coverAllowed?: boolean;
  cost: TransferCostState;
  personName?: string;
  /** RehomeFragment.submit: contact.cloudId and contact.linkedUserId. */
  contactId?: string;
  recipientUserId?: string;
};

export function transferRecords(input: Partial<Record<TransferRecordType, TransferRecordMode>> | undefined) {
  return { ...defaultTransferRecords(), ...input };
}

/** AnimalRepository options object. Modes are all or none; picked row ids stay empty on the web. */
export function transferOptions(records: Record<TransferRecordType, TransferRecordMode>) {
  const picks: Record<string, { mode: TransferRecordMode; ids: string[] }> = {};
  for (const type of TRANSFER_RECORD_TYPES) {
    picks[type] = { mode: records[type], ids: [] };
  }
  return {
    include_meds: records.meds !== "none",
    include_med_photos: true,
    include_schedule: records.schedule !== "none",
    include_care_logs: records.logs !== "none",
    include_health: records.health !== "none",
    notes_mode: records.notes,
    note_ids: [] as string[],
    gallery_photo_ids: [] as string[],
    include_docs: records.docs !== "none",
    exclude_doc_ids: [] as string[],
    private_doc_ids: [] as string[],
    picks,
  };
}

/** Cover follows the checkbox only when SlotCover allows it. Off sends a null mode. */
export function transferCover(cover: boolean, petCount: number, allowed = true) {
  const on = cover && allowed && petCount > 0;
  return {
    p_cover_slots: on,
    p_cover_max: on ? petCount : 0,
    p_cover_mode: on ? "shortfall" : null,
  };
}

/**
 * CloudTransferBatches.create, filled the way RehomeFragment.submit does.
 * A contact with a linked sign-in sends p_recipient_user_id and p_contact_id and clears email.
 * A contact with no linked sign-in switches the method to email.
 */
export function transferCreateArgs(input: TransferCreateInput) {
  const records = transferRecords(input.records);
  const cover = transferCover(input.cover, input.petIds.length, input.coverAllowed !== false);
  let method = input.method;
  let email = input.method === "email" ? input.email.trim() : "";
  let recipient = "";
  let contactId = "";
  if (method === "account") {
    contactId = (input.contactId ?? "").trim();
    recipient = (input.recipientUserId ?? "").trim();
    if (!recipient) {
      method = "email";
      email = input.email.trim();
    } else {
      email = "";
    }
  }
  return {
    p_pet_ids: input.petIds,
    p_method: method,
    p_email: email ? email : null,
    p_options: transferOptions(records),
    p_pay_with: "token",
    p_staged: false,
    p_location_id: input.locationId || null,
    p_move_location: false,
    p_recipient_user_id: recipient || null,
    p_contact_id: contactId || null,
    p_message: input.message.trim() || null,
    ...cover,
  };
}

export function transferCreateReady(input: TransferCreateInput): string {
  if (input.petIds.length === 0) return "Choose at least one animal.";
  if (input.method === "email" && !input.email.trim().includes("@")) return "Enter the email they will use.";
  if (input.method === "account" && !(input.recipientUserId ?? "").trim() && !input.email.trim().includes("@")) return "Choose a person.";
  if (!transferCostReady(input.cost)) return "Get 1 token to send this transfer.";
  return "";
}

export function transferPreviewLines(input: TransferCreateInput): string[] {
  const names = input.petNames ?? [];
  const what = names.length === 0
    ? "Choose at least one pet"
    : names.length === 1
      ? `1 pet: ${names[0]}`
      : `${names.length} pets: ${names.slice(0, 2).join(", ")}${names.length > 2 ? ` +${names.length - 2}` : ""}`;
  const how = input.method === "qr"
    ? "QR code"
    : input.method === "email"
      ? `Email to ${maskEmail(input.email)}`
      : `Message to ${(input.personName ?? "").trim() || "them"}`;
  const records = transferRecords(input.records);
  const recordLines = TRANSFER_RECORD_TYPES.map((type) => `• ${TRANSFER_RECORD_LABELS[type]}: ${records[type] === "all" ? "All" : "None"}`);
  const cover = transferCover(input.cover, input.petIds.length, input.coverAllowed !== false);
  const slots = cover.p_cover_slots ? "Slots: cover only what they're short" : "Slots: not included";
  return [what, how, "What the new owner gets", ...recordLines, slots, transferCostLine(input.cost)].filter((line) => line !== "");
}

function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return email.trim();
  return `${email.charAt(0)}***${email.slice(at)}`;
}

/** Live transfer_batch_accept_gate(p_batch_id, p_caller, p_dest_location_id). */
export function transferAcceptGateArgs(batchId: string, callerId: string, destLocationId: string) {
  return {
    p_batch_id: batchId,
    p_caller: callerId,
    p_dest_location_id: destLocationId,
  };
}

/** CloudTransferAccept.invokeBatch body for the transfer-accept Edge Function. */
export function transferAcceptBody(batchId: string, destLocationId: string) {
  return { batch_id: batchId, dest_location_id: destLocationId };
}
