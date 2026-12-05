/**
 * AlertBuild inbox counts. AlertBuild.java addUnread, addTransfers, addGiftInvite, addSupport.
 * A row counts only for the signed-in recipient. Broadcasts (no recipient) never count.
 */

export type MessageAlertRow = {
  kind?: string | null;
  recipient_id?: string | null;
  read_at?: string | null;
  archived_at?: string | null;
  handled_at?: string | null;
  deleted_at?: string | null;
  payload?: unknown;
};

const TRANSFER_KINDS = new Set(["pet_transfer", "pet_transfer_receipt", "pet_transfer_update", "pet_transfer_on_behalf"]);
const GIFT_KINDS = new Set(["token_gift", "gift_returned", "gift_accepted"]);
const INVITE_KINDS = new Set(["seat_invite", "pet_share_invite", "location_share_invite", "gallery_invite"]);
const SUPPORT_KINDS = new Set(["ticket_reply", "feedback_reply", "report"]);
const OFFER_KINDS = new Set(["pet_transfer", "token_gift", "seat_invite", "pet_share_invite", "location_share_invite", "gallery_invite"]);
const RESOLVED = new Set(["accepted", "declined", "cancelled", "expired", "lapsed", "completed"]);

export type MessageAlertCounts = {
  unread: number;
  transfers: number;
  gifts: number;
  invites: number;
  support: number;
};

export function countMessageAlerts(rows: readonly MessageAlertRow[], userId: string | null | undefined): MessageAlertCounts {
  const counts: MessageAlertCounts = { unread: 0, transfers: 0, gifts: 0, invites: 0, support: 0 };
  const me = (userId ?? "").trim();
  if (!me) return counts;
  for (const row of rows) {
    if ((row.recipient_id ?? "").trim() !== me) continue;
    const kind = String(row.kind ?? "").trim().toLowerCase();
    if (TRANSFER_KINDS.has(kind) && unresolvedOffer(row, kind)) counts.transfers += 1;
    if (GIFT_KINDS.has(kind) && unresolvedOffer(row, kind)) counts.gifts += 1;
    if (INVITE_KINDS.has(kind) && unresolvedOffer(row, kind)) counts.invites += 1;
    if (!inInbox(row, kind)) continue;
    if (!readEmpty(row)) continue;
    if (SUPPORT_KINDS.has(kind)) counts.support += 1;
    else if (!TRANSFER_KINDS.has(kind) && !GIFT_KINDS.has(kind) && !INVITE_KINDS.has(kind) && !SUPPORT_KINDS.has(kind)) counts.unread += 1;
  }
  return counts;
}

function readEmpty(row: MessageAlertRow): boolean {
  return row.read_at == null || String(row.read_at).trim() === "";
}

function inInbox(row: MessageAlertRow, kind: string): boolean {
  if (row.deleted_at) return false;
  if (row.archived_at) return false;
  if (row.handled_at) return false;
  return !finishedOffer(row, kind);
}

function finishedOffer(row: MessageAlertRow, kind: string): boolean {
  if (!OFFER_KINDS.has(kind) && !GIFT_KINDS.has(kind) && !INVITE_KINDS.has(kind) && !TRANSFER_KINDS.has(kind)) return false;
  return RESOLVED.has(offerStatus(row));
}

/** An offer is pet_transfer, token_gift, or an invite kind. Empty, pending, delivered, and open are still open. */
function unresolvedOffer(row: MessageAlertRow, kind: string): boolean {
  if (!OFFER_KINDS.has(kind)) return false;
  const status = offerStatus(row);
  if (!status) return true;
  return status === "pending" || status === "delivered" || status === "open";
}

function offerStatus(row: MessageAlertRow): string {
  const payload = row.payload;
  if (!payload || typeof payload !== "object") return "";
  return String((payload as { status?: unknown }).status ?? "").trim().toLowerCase();
}
