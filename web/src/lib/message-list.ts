/** Inbox row from MessageCells: title, type and time, preview, unread dot. */

export type InboxMessage = {
  id: string;
  title: string;
  body: string;
  kind: string;
  senderId: string;
  recipientId: string;
  read: boolean;
  at: string;
};

export type InboxRow = {
  id: string;
  title: string;
  meta: string;
  preview: string;
  unread: boolean;
  otherId: string;
};

export function inboxRows(
  messages: InboxMessage[],
  names: Map<string, string>,
  me: string,
  whenLabel: (at: string) => string,
): InboxRow[] {
  return messages.map((row) => {
    const sender = names.get(row.senderId) || (row.senderId && row.senderId === me ? "You" : "");
    let title = row.title.trim() || row.body.trim();
    if (row.kind.trim().toLowerCase() === "direct" && sender) title = sender;
    const preview = row.body.trim() && row.body.trim() !== title.trim() ? row.body.trim() : "";
    const type = row.kind.trim().toLowerCase() === "direct" ? "Message" : label(row.kind || "Message");
    const when = whenLabel(row.at);
    const otherId = me && row.senderId === me ? row.recipientId : row.senderId || row.recipientId;
    return {
      id: row.id,
      title: title || "Message",
      meta: [type, when].filter(Boolean).join(" · "),
      preview,
      unread: Boolean(me) && row.recipientId === me && !row.read,
      otherId,
    };
  });
}

function label(kind: string): string {
  return kind
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}
