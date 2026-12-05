/**
 * MessageBoard.java + MessageFolder.java + OfferStatus.java at 19ab78e.
 * Deleted rows are never shown. Handled rows live in Archive, including a
 * finished offer (receipt, accepted or returned gift, or a terminal status).
 */

export const MAIL = {
  inbox: "inbox",
  archived: "archived",
  all: "all",
  offers: "offers",
  transfers: "transfers",
  gifts: "gifts",
  invites: "invites",
  reports: "reports",
  bug: "bug",
  suggestion: "suggestion",
  announcements: "announcements",
  blocked: "blocked",
  newest: "newest",
  oldest: "oldest",
  unread: "unread",
} as const;

export const KIND = {
  ticketReply: "ticket_reply",
  feedbackReply: "feedback_reply",
  announcement: "announcement",
  direct: "direct",
  petTransfer: "pet_transfer",
  petTransferReceipt: "pet_transfer_receipt",
  petTransferUpdate: "pet_transfer_update",
  petTransferOnBehalf: "pet_transfer_on_behalf",
  tokenGift: "token_gift",
  giftReturned: "gift_returned",
  giftAccepted: "gift_accepted",
  seatInvite: "seat_invite",
  petShareInvite: "pet_share_invite",
  locationShareInvite: "location_share_invite",
  galleryInvite: "gallery_invite",
  connectRequest: "connect_request",
  connectAccepted: "connect_accepted",
} as const;

export type MailMessage = {
  id: string;
  kind: string;
  senderId: string;
  recipientId: string;
  title: string;
  body: string;
  feedbackId: string;
  readAt: string;
  archivedAt: string;
  handledAt: string;
  deletedAt: string;
  createdAt: string;
  payload: string;
  transferBatchId: string;
};

const TERMINAL = new Set([
  "accepted",
  "declined",
  "cancelled",
  "canceled",
  "expired",
  "lapsed",
  "completed",
  "complete",
  "undeliverable",
]);

export function messageVisible(
  row: MailMessage,
  mailbox: string,
  type: string,
  blockedIds?: ReadonlySet<string> | null,
): boolean {
  if (row.deletedAt.trim()) return false;
  const fromBlocked = blocked(row.senderId, blockedIds);
  if (type === MAIL.blocked) return fromBlocked && inBox(row, mailbox);
  if (!inBox(row, mailbox)) return false;
  if (fromBlocked) return false;
  if (type === MAIL.offers) return unresolved(row);
  if (type === MAIL.transfers) return transferKind(row.kind);
  if (type === MAIL.gifts) return giftKind(row.kind);
  if (type === MAIL.invites) return inviteKind(row.kind);
  if (type === MAIL.reports) return reportKind(row) && !bugKind(row.kind) && !suggestionKind(row.kind);
  if (type === MAIL.bug) return bugKind(row.kind);
  if (type === MAIL.suggestion) return suggestionKind(row.kind);
  if (type === MAIL.announcements) return announcement(row);
  return true;
}

export function compareMessages(left: MailMessage, right: MailMessage, sort: string, me: string): number {
  if (sort === MAIL.unread) {
    const unread = Number(unreadFor(right, me)) - Number(unreadFor(left, me));
    if (unread !== 0) return unread;
  }
  const time = left.createdAt.localeCompare(right.createdAt);
  return sort === MAIL.oldest ? time : -time;
}

/** MessageFolder.handled: a stamp, or an offer the phone already treats as finished. */
export function messageHandled(row: MailMessage): boolean {
  return Boolean(row.handledAt.trim()) || offerFinished(row);
}

export function messageInbox(row: MailMessage): boolean {
  return !row.deletedAt.trim() && !row.archivedAt.trim() && !messageHandled(row);
}

export function offerFinished(row: MailMessage): boolean {
  if (row.kind === KIND.connectAccepted) return payloadOpened(row.payload);
  if (row.kind === KIND.petTransferReceipt || row.kind === KIND.giftAccepted || row.kind === KIND.giftReturned) return true;
  return TERMINAL.has(liveStatus(row));
}

export function liveStatus(row: MailMessage): string {
  const payload = parsePayload(row.payload);
  const direct = text(payload.status) || text(payload.event);
  if (direct && direct.toLowerCase() !== "null") return direct.toLowerCase();
  for (const key of ["batch", "transfer", "gift"]) {
    const obj = payload[key];
    if (!obj || typeof obj !== "object") continue;
    const record = obj as Record<string, unknown>;
    const value = text(record.status) || text(record.state);
    if (value && value.toLowerCase() !== "null") return value.toLowerCase();
  }
  return "";
}

export function typeLabel(row: MailMessage): string {
  if (announcement(row)) return "Announcement";
  if (transferKind(row.kind)) return "Transfer";
  if (giftKind(row.kind)) return "Gift";
  if (inviteKind(row.kind)) return "Invite";
  if (bugKind(row.kind)) return "Bug";
  if (suggestionKind(row.kind)) return "Suggestion";
  if (reportKind(row)) return "My reports";
  if (row.kind === KIND.connectRequest) return "Connect request";
  if (row.kind === KIND.connectAccepted) return "Connected";
  if (row.kind === KIND.direct) return "Message";
  return "Message";
}

function inBox(row: MailMessage, mailbox: string): boolean {
  if (mailbox === MAIL.archived) return Boolean(row.archivedAt.trim()) || messageHandled(row);
  if (mailbox === MAIL.all) return true;
  return messageInbox(row);
}

function blocked(userId: string, blockedIds?: ReadonlySet<string> | null): boolean {
  const id = userId.trim();
  return Boolean(id && blockedIds && blockedIds.has(id));
}

function unresolved(row: MailMessage): boolean {
  return offer(row) && actionable(liveStatus(row), row.kind);
}

function offer(row: MailMessage): boolean {
  return row.kind === KIND.petTransfer || row.kind === KIND.tokenGift || inviteKind(row.kind);
}

function actionable(status: string, kind: string): boolean {
  if (!status || status === "pending" || status === "delivered" || status === "open") return true;
  if (kind !== KIND.petTransfer) return false;
  return !TERMINAL.has(status);
}

function announcement(row: MailMessage): boolean {
  return !row.recipientId.trim() || row.kind === KIND.announcement;
}

function unreadFor(row: MailMessage, me: string): boolean {
  return Boolean(me) && row.recipientId === me && !row.readAt.trim();
}

function transferKind(kind: string): boolean {
  return kind === KIND.petTransfer || kind === KIND.petTransferReceipt || kind === KIND.petTransferUpdate || kind === KIND.petTransferOnBehalf;
}

function giftKind(kind: string): boolean {
  return kind === KIND.tokenGift || kind === KIND.giftReturned || kind === KIND.giftAccepted;
}

function inviteKind(kind: string): boolean {
  return kind === KIND.seatInvite || kind === KIND.petShareInvite || kind === KIND.locationShareInvite || kind === KIND.galleryInvite;
}

function reportKind(row: MailMessage): boolean {
  if (transferKind(row.kind) || giftKind(row.kind) || inviteKind(row.kind)) return false;
  if (row.feedbackId.trim() || row.kind === KIND.ticketReply || row.kind === KIND.feedbackReply) return true;
  const kind = row.kind.toLowerCase();
  return kind.includes("report") || kind.includes("feedback");
}

function bugKind(kind: string): boolean {
  return kind.toLowerCase().includes("bug");
}

function suggestionKind(kind: string): boolean {
  return kind.toLowerCase().includes("suggest") || kind.toLowerCase().includes("wish");
}

function payloadOpened(raw: string): boolean {
  const payload = parsePayload(raw);
  return payload.mff_opened === true;
}

function parsePayload(raw: string): Record<string, unknown> {
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
