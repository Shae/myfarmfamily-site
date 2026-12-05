/** Contact list rows from ContactAdapter: name, type or relation, favorites first. */

export type ContactListItem = {
  id: string;
  name: string;
  meta: string;
  favorite: boolean;
  type: string;
  search: string;
};

export type ContactListEntry =
  | { kind: "header"; title: string }
  | { kind: "row"; item: ContactListItem };

export function contactList(items: ContactListItem[], query: string, filter: string): ContactListEntry[] {
  const needle = query.trim().toLowerCase();
  const shown = items.filter((item) => {
    if (filter === "favorites" && !item.favorite) return false;
    if (filter !== "all" && filter !== "favorites" && item.type.toLowerCase() !== filter.toLowerCase()) return false;
    if (needle && !item.search.includes(needle)) return false;
    return true;
  });
  shown.sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
  const out: ContactListEntry[] = [];
  let headed = false;
  for (const item of shown) {
    if (item.favorite && !headed) {
      out.push({ kind: "header", title: "Favorites" });
      headed = true;
    }
    out.push({ kind: "row", item });
  }
  return out;
}

/**
 * CloudContacts.kt: a contact is connected when linked_user_id is set (upsert, lines 73-77).
 * A connect_requests row is pending when its status is pending (listConnectRequests, lines 142-153;
 * ConnectRequest.PENDING). Pending wins when that request names the linked account.
 */
export function contactLink(
  linkedUserId: string,
  requests: { fromUser: string; toUser: string; status: string }[],
): "connected" | "pending" | "" {
  const id = linkedUserId.trim();
  if (!id) return "";
  const pending = requests.some(
    (row) => row.status.trim().toLowerCase() === "pending" && (row.fromUser === id || row.toUser === id),
  );
  return pending ? "pending" : "connected";
}

export function contactMeta(input: { type: string; relation: string; pending: boolean; link?: "connected" | "pending" | "" }): string {
  if (input.pending || input.link === "pending") return "Pending";
  if (input.link === "connected") {
    const type = input.type.trim();
    return type ? `${type} · Connected` : "Connected";
  }
  if (input.type.trim()) return input.type.trim();
  return title(input.relation);
}

function title(raw: string): string {
  return raw
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}
