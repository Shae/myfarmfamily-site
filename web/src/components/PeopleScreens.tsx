"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { PhotoUpload } from "@/components/PhotoUpload";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { formatBytes } from "@/lib/byte-size";
import { contactList, contactMeta, type ContactListItem } from "@/lib/contact-list";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadConnectRequests, loadContacts, loadFeedbackReplies, loadMessages, loadMyFeedback, loadMyGallery, loadTransfers, textOf } from "@/lib/farm-records";
import { formatDay } from "@/lib/format";
import { KIND, MAIL, compareMessages, liveStatus, messageVisible, typeLabel, type MailMessage } from "@/lib/message-board";
import { readPreview } from "@/lib/preview";
import { loadPlaceNames, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { readDb } from "@/lib/supabase";
import {
  acceptTransfer,
  cancelConnectRequest,
  cancelTransfer,
  declineTransfer,
  deleteContact,
  respondConnectRequest,
  respondGift,
  saveContact,
  sendConnectRequest,
  sendMessage,
  stampMessage,
} from "@/lib/writes";

function useKidLocked() {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  return kidSessionRestricted(profile.data, powers.data);
}

function mailOf(row: Record<string, unknown>): MailMessage {
  return {
    id: String(row.id ?? ""),
    kind: textOf(row, ["kind"]),
    senderId: textOf(row, ["sender_id"]),
    recipientId: textOf(row, ["recipient_id"]),
    title: textOf(row, ["title"]),
    body: textOf(row, ["body"]),
    feedbackId: textOf(row, ["feedback_id"]),
    readAt: textOf(row, ["read_at"]),
    archivedAt: textOf(row, ["archived_at"]),
    handledAt: textOf(row, ["handled_at"]),
    deletedAt: textOf(row, ["deleted_at"]),
    createdAt: textOf(row, ["created_at"]),
    payload: textOf(row, ["payload"]),
    transferBatchId: textOf(row, ["transfer_batch_id"]),
  };
}

export function MessagesScreen() {
  const kid = useKidLocked();
  const query = useQuery({ queryKey: ["messages"], queryFn: loadMessages });
  const people = useQuery({ queryKey: ["message-people"], queryFn: async () => (await import("@/lib/farm-records")).loadMessagePeople() });
  const reports = useQuery({ queryKey: ["feedback"], queryFn: loadMyFeedback });
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const client = useQueryClient();
  const [box, setBox] = useState<string>(MAIL.inbox);
  const [filter, setFilter] = useState<string>(MAIL.all);
  const [sort, setSort] = useState<string>(MAIL.newest);
  const [open, setOpen] = useState<MailMessage | null>(null);
  const [compose, setCompose] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [undo, setUndo] = useState<string | null>(null);
  const [note, setNote] = useState("");
  if (kid) return <Screen title="Messages"><p>That screen is not in My Farm Family.</p></Screen>;
  const names = new Map((people.data ?? []).map((person) => [person.id, person.name]));
  const reader = me.data || (readPreview() ? "me" : "");
  const rows = (query.data?.rows ?? [])
    .map(mailOf)
    .filter((row) => messageVisible(row, box, filter))
    .sort((a, b) => compareMessages(a, b, sort, reader));
  const showReports = box === MAIL.inbox && (filter === MAIL.all || filter === MAIL.reports || filter === MAIL.bug || filter === MAIL.suggestion);
  async function stamp(id: string, action: "archive" | "restore" | "handled" | "undo-handled" | "delete") {
    const result = await stampMessage(id, action);
    setNote(result.ok ? "" : result.message);
    if (result.ok) await client.invalidateQueries({ queryKey: ["messages"] });
    return result.ok;
  }
  return (
    <Screen title="Messages">
      <QueryState query={query} label="messages" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className="btn" aria-pressed={box === MAIL.inbox} onClick={() => setBox(MAIL.inbox)}>Inbox</button>
        <button type="button" className="btn" aria-pressed={box === MAIL.archived} onClick={() => setBox(MAIL.archived)}>Archived</button>
        <button type="button" className="btn" onClick={() => setCompose(true)}>Send</button>
        <button type="button" className="btn" aria-pressed={selecting} onClick={() => { setSelecting((value) => !value); setPicked([]); }}>Select</button>
      </div>
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <SelectField
          label="Filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: MAIL.all, label: "All" },
            { value: MAIL.offers, label: "Offers" },
            { value: MAIL.transfers, label: "Transfers" },
            { value: MAIL.gifts, label: "Gifts" },
            { value: MAIL.invites, label: "Invites" },
            { value: MAIL.reports, label: "My reports" },
            { value: MAIL.blocked, label: "Blocked" },
          ]}
        />
        <SelectField
          label="Sort"
          value={sort}
          onChange={setSort}
          options={[
            { value: MAIL.newest, label: "Newest" },
            { value: MAIL.oldest, label: "Oldest" },
            { value: MAIL.unread, label: "Unread" },
          ]}
        />
      </div>
      {selecting && box === MAIL.inbox ? (
        <p className="flex gap-2">
          <button type="button" className="btn" onClick={() => void Promise.all(picked.map((id) => stamp(id, "archive"))).then(() => setPicked([]))}>Archive</button>
          <button type="button" className="btn" onClick={() => void Promise.all(picked.map((id) => stamp(id, "delete"))).then(() => setPicked([]))}>Delete</button>
        </p>
      ) : null}
      {rows.length === 0 && query.data && !query.data.error ? <p className="card">No messages yet.</p> : null}
      {rows.map((row) => (
        <article key={row.id} className="plant-row card">
          {selecting ? (
            <label className="mr-2">
              <input type="checkbox" checked={picked.includes(row.id)} onChange={() => setPicked((list) => list.includes(row.id) ? list.filter((id) => id !== row.id) : [...list, row.id])} />
            </label>
          ) : null}
          <button
            type="button"
            className={row.recipientId === reader && !row.readAt ? "min-w-0 flex-1 text-left font-bold" : "min-w-0 flex-1 text-left"}
            onClick={() => {
              setOpen(row);
              if (row.recipientId === reader && !row.readAt) void stampMessage(row.id, "read").then(() => client.invalidateQueries({ queryKey: ["messages"] }));
            }}
          >
            <strong className="block text-lg">{row.kind === KIND.direct ? names.get(row.senderId) || row.title || "Message" : row.title || typeLabel(row)}</strong>
            <span className="block text-sm font-normal text-muted">{[typeLabel(row), row.createdAt ? formatDay(row.createdAt) : ""].filter(Boolean).join(" · ")}</span>
          </button>
        </article>
      ))}
      {showReports
        ? (reports.data?.rows ?? []).map((row) => (
            <article key={String(row.id)} className="card">
              <strong>{textOf(row, ["title"], "Report")}</strong>
              <p className="mb-0 text-sm text-muted">{textOf(row, ["kind"]) === "bug" ? "Bug" : "Suggestion"}</p>
            </article>
          ))
        : null}
      {undo ? (
        <p>
          Moved. <button type="button" className="btn" onClick={() => { const id = undo; setUndo(null); void stamp(id, "undo-handled"); }}>Undo</button>
        </p>
      ) : null}
      {note ? <p>{note}</p> : null}
      {open ? (
        <FormPopup title={open.title || typeLabel(open)} onClose={() => setOpen(null)}>
          <p>{open.body}</p>
          <p className="text-sm text-muted">{liveStatus(open)}</p>
          <MessageOffers row={open} onDone={() => void client.invalidateQueries({ queryKey: ["messages"] })} />
          {open.feedbackId ? <FeedbackThread id={open.feedbackId} /> : null}
          <p className="flex flex-wrap gap-2">
            {box === MAIL.inbox ? <button type="button" className="btn" onClick={() => void stamp(open.id, "archive")}>Archive</button> : <button type="button" className="btn" onClick={() => void stamp(open.id, "restore")}>Restore</button>}
            <button type="button" className="btn" onClick={() => { void stamp(open.id, "handled"); setUndo(open.id); setOpen(null); }}>Handled</button>
            <button type="button" className="btn" onClick={() => void stamp(open.id, "delete").then(() => setOpen(null))}>Delete</button>
          </p>
        </FormPopup>
      ) : null}
      {compose ? (
        <ComposePopup people={people.data ?? []} onClose={() => setCompose(false)} onSent={() => void client.invalidateQueries({ queryKey: ["messages"] })} />
      ) : null}
    </Screen>
  );
}

function MessageOffers({ row, onDone }: { row: MailMessage; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [place, setPlace] = useState("");
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const giftId = payloadId(row.payload, "gift");
  const requestId = payloadId(row.payload, "request") || payloadId(row.payload, "connect");
  async function run(work: Promise<{ ok: boolean; message?: string }>) {
    const result = await work;
    setNote(result.ok ? "Saved." : result.message ?? "");
    if (result.ok) onDone();
  }
  return (
    <>
      {row.kind === KIND.connectRequest && requestId ? (
        <p className="flex gap-2">
          <button type="button" className="btn" onClick={() => void run(respondConnectRequest(requestId, true))}>Accept</button>
          <button type="button" className="btn" onClick={() => void run(respondConnectRequest(requestId, false))}>Decline</button>
        </p>
      ) : null}
      {row.kind === KIND.tokenGift && giftId ? (
        <p className="flex gap-2">
          <button type="button" className="btn" onClick={() => void run(respondGift(giftId, true))}>Accept</button>
          <button type="button" className="btn" onClick={() => void run(respondGift(giftId, false))}>Decline</button>
        </p>
      ) : null}
      {row.kind === KIND.petTransfer && row.transferBatchId ? (
        <>
          <SelectField label="Place" value={place} onChange={setPlace} options={[{ value: "", label: "Choose a Place" }, ...((places.data?.places ?? []).map((item) => ({ value: item.id, label: item.name })))]} />
          <p className="flex gap-2">
            <button type="button" className="btn" onClick={() => void run(acceptTransfer(row.transferBatchId, place))}>Welcome home</button>
            <button type="button" className="btn" onClick={() => void run(declineTransfer(row.transferBatchId))}>Decline</button>
          </p>
        </>
      ) : null}
      {note ? <p>{note}</p> : null}
    </>
  );
}

function payloadId(raw: string, key: string): string {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const direct = parsed[`${key}_id`];
    if (typeof direct === "string") return direct;
    const nested = parsed[key];
    if (nested && typeof nested === "object" && typeof (nested as { id?: unknown }).id === "string") return (nested as { id: string }).id;
  } catch {
    return "";
  }
  return "";
}

function FeedbackThread({ id }: { id: string }) {
  const replies = useQuery({ queryKey: ["feedback-replies", id], queryFn: () => loadFeedbackReplies(id) });
  return (
    <ul>
      {(replies.data?.rows ?? []).map((row) => (
        <li key={String(row.id)}>{textOf(row, ["body"])}</li>
      ))}
    </ul>
  );
}

function ComposePopup({ people, onClose, onSent }: { people: { id: string; name: string }[]; onClose: () => void; onSent: () => void }) {
  const [to, setTo] = useState("");
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  return (
    <FormPopup title="Send" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendMessage(to, body).then((result) => {
            setNote(result.ok ? "" : result.message);
            if (result.ok) {
              onSent();
              onClose();
            }
          });
        }}
      >
        <SelectField label="To" value={to} onChange={setTo} options={[{ value: "", label: "To" }, ...people.map((person) => ({ value: person.id, label: person.name }))]} />
        <textarea value={body} onChange={(event) => setBody(event.target.value)} className="mt-2 w-full" />
        <button type="submit" className="btn mt-2" disabled={!to}>Send</button>
        {note ? <p>{note}</p> : null}
      </form>
    </FormPopup>
  );
}

export function ContactsScreen() {
  const kid = useKidLocked();
  const query = useQuery({ queryKey: ["contacts"], queryFn: loadContacts });
  const requests = useQuery({ queryKey: ["connect-requests"], queryFn: loadConnectRequests });
  const client = useQueryClient();
  const [find, setFind] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<Record<string, unknown> | null>(null);
  const [editing, setEditing] = useState<Record<string, unknown> | null | undefined>(undefined);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const items = (query.data?.rows ?? []).map(contactItem);
  const types = [...new Set(items.map((item) => item.type).filter(Boolean))];
  const shown = contactList(items, find, filter);
  const byId = new Map((query.data?.rows ?? []).map((row) => [String(row.id), row]));
  return (
    <Screen title="Contacts">
      <QueryState query={query} label="contacts" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      <label className="mb-2 block">
        Search
        <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Search" className="mt-1 w-full" />
      </label>
      <SelectField
        label="Filter"
        value={filter}
        onChange={setFilter}
        options={[{ value: "all", label: "All" }, ...(items.some((item) => item.favorite) ? [{ value: "favorites", label: "Favorites" }] : []), ...types.map((type) => ({ value: type, label: type }))]}
      />
      {shown.map((entry) =>
        entry.kind === "header" ? (
          <h2 key={entry.title} className="mb-1 mt-3 text-sm text-muted">{entry.title}</h2>
        ) : (
          <button key={entry.item.id} type="button" className="plant-row card w-full text-left" onClick={() => setOpen(byId.get(entry.item.id) ?? null)}>
            <strong className="block text-lg">{entry.item.name}</strong>
            {entry.item.meta ? <span className="block text-sm text-muted">{entry.item.meta}</span> : null}
          </button>
        ),
      )}
      {!kid ? <button type="button" className="btn mt-3" onClick={() => setEditing(null)}>Add a contact</button> : null}
      <h2 className="mt-4 text-lg">Connect requests</h2>
      <p className="text-sm text-muted">QR and phone-contacts import stay on the phone.</p>
      {(requests.data?.rows ?? []).map((row) => (
        <article key={String(row.id)} className="card">
          <p>{textOf(row, ["note"], "Connect request")}</p>
          <p className="flex gap-2">
            <button type="button" className="btn" onClick={() => void respondConnectRequest(String(row.id), true)}>Accept</button>
            <button type="button" className="btn" onClick={() => void respondConnectRequest(String(row.id), false)}>Decline</button>
            <button type="button" className="btn" onClick={() => void cancelConnectRequest(String(row.id))}>Cancel</button>
          </p>
        </article>
      ))}
      {!kid ? <ConnectForm onSent={() => void client.invalidateQueries({ queryKey: ["connect-requests"] })} /> : null}
      {open ? (
        <FormPopup title={contactName(open)} onClose={() => { setOpen(null); setConfirmDelete(false); }}>
          <ContactFacts row={open} />
          {!kid ? (
            <p className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => { setEditing(open); setOpen(null); }}>Edit</button>
              <button type="button" className="btn" onClick={() => setConfirmDelete(true)}>Delete</button>
            </p>
          ) : null}
          {confirmDelete ? (
            <p>
              Delete this contact? This cannot be undone.
              <button type="button" className="btn ml-2" onClick={() => void deleteContact(String(open.id)).then(() => { setOpen(null); void client.invalidateQueries({ queryKey: ["contacts"] }); })}>Delete</button>
            </p>
          ) : null}
        </FormPopup>
      ) : null}
      {editing !== undefined ? (
        <ContactForm initial={editing} onClose={() => setEditing(undefined)} onSaved={() => void client.invalidateQueries({ queryKey: ["contacts"] })} />
      ) : null}
    </Screen>
  );
}

function ContactFacts({ row }: { row: Record<string, unknown> }) {
  const rows: Array<[string, string]> = [
    ["Nickname", textOf(row, ["nickname"])],
    ["Type", textOf(row, ["type"])],
    ["Relation", textOf(row, ["relation"])],
    ["Phones", textOf(row, ["phone"])],
    ["Emails", textOf(row, ["email"])],
    ["Addresses", textOf(row, ["address"])],
    ["Websites", textOf(row, ["websites"])],
    ["Birthday", textOf(row, ["birthday"])],
    ["Linked account", textOf(row, ["linked_user_id"])],
    ["Favorite", row.favorite === true ? "Yes" : ""],
    ["Notes", textOf(row, ["notes"])],
  ];
  return (
    <dl>
      {rows.filter(([, value]) => value.trim()).map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

function ContactForm({ initial, onClose, onSaved }: { initial: Record<string, unknown> | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(initial ? contactName(initial) : "");
  const [type, setType] = useState(initial ? textOf(initial, ["type"]) : "");
  const [relation, setRelation] = useState(initial ? textOf(initial, ["relation"]) : "");
  const [nickname, setNickname] = useState(initial ? textOf(initial, ["nickname"]) : "");
  const [phone, setPhone] = useState(initial ? textOf(initial, ["phone"]) : "");
  const [email, setEmail] = useState(initial ? textOf(initial, ["email"]) : "");
  const [birthday, setBirthday] = useState(initial ? textOf(initial, ["birthday"]) : "");
  const [company, setCompany] = useState(initial ? textOf(initial, ["company"]) : "");
  const [notes, setNotes] = useState(initial ? textOf(initial, ["notes"]) : "");
  const [favorite, setFavorite] = useState(initial?.favorite === true);
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={initial ? "Edit contact" : "Add a contact"} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveContact({
            id: initial ? String(initial.id) : undefined,
            name,
            type,
            relation,
            nickname,
            phone,
            email,
            birthday,
            company,
            notes,
            favorite,
          }).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) {
              onSaved();
              onClose();
            }
          });
        }}
      >
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className="mb-2 w-full" />
        <SelectField label="Type" value={type} onChange={setType} options={["", "person", "company", "vet"].map((value) => ({ value, label: value || "Type" }))} />
        <input value={relation} onChange={(event) => setRelation(event.target.value)} placeholder="Relation" className="mb-2 w-full" />
        <input value={nickname} onChange={(event) => setNickname(event.target.value)} placeholder="Nickname" className="mb-2 w-full" />
        <textarea value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phones, one per line" className="mb-2 w-full" />
        <textarea value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Emails, one per line" className="mb-2 w-full" />
        <input value={birthday} onChange={(event) => setBirthday(event.target.value)} placeholder="Birthday" className="mb-2 w-full" />
        <input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Company" className="mb-2 w-full" />
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Notes" className="mb-2 w-full" />
        <label className="mb-2 block"><input type="checkbox" checked={favorite} onChange={(event) => setFavorite(event.target.checked)} /> Favorite</label>
        <button type="submit" className="btn">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ConnectForm({ onSent }: { onSent: () => void }) {
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  return (
    <form
      className="card"
      onSubmit={(event) => {
        event.preventDefault();
        void sendConnectRequest(account, note).then((result) => {
          setMessage(result.ok ? "Sent." : result.message);
          if (result.ok) onSent();
        });
      }}
    >
      <h3 className="mt-0">Send a connect request</h3>
      <input value={account} onChange={(event) => setAccount(event.target.value)} placeholder="Their account" className="mb-2 w-full" />
      <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Note" className="mb-2 w-full" />
      <button type="submit" className="btn">Send</button>
      {message ? <p>{message}</p> : null}
    </form>
  );
}

function contactItem(row: Record<string, unknown>): ContactListItem {
  const name = contactName(row);
  const type = textOf(row, ["type"]);
  const relation = textOf(row, ["relation"]);
  return {
    id: String(row.id ?? ""),
    name,
    meta: contactMeta({ type, relation, pending: /pending/i.test(textOf(row, ["connect_status"])) }),
    favorite: row.favorite === true,
    type,
    search: [name, type, relation, textOf(row, ["company"]), textOf(row, ["phone"]), textOf(row, ["email"]), textOf(row, ["nickname"])].join(" ").toLowerCase(),
  };
}

function contactName(row: Record<string, unknown>): string {
  const built = [textOf(row, ["first_name"]), textOf(row, ["last_name"])].filter(Boolean).join(" ");
  return built || textOf(row, ["name"], "Contact");
}

export function GalleryScreen() {
  const photos = useQuery({ queryKey: ["my-gallery"], queryFn: loadMyGallery });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const pets = useQuery({ queryKey: ["pets"], queryFn: async () => (await import("@/lib/queries")).loadPets() });
  const [place, setPlace] = useState("");
  const [pet, setPet] = useState("");
  const [open, setOpen] = useState<Record<string, unknown> | null>(null);
  const [zoom, setZoom] = useState(1);
  const rows = (photos.data?.rows ?? []).filter((row) => {
    if (place && textOf(row, ["location_id"]) !== place) return false;
    if (pet === "untagged") return !textOf(row, ["pet_id"]);
    if (pet && textOf(row, ["pet_id"]) !== pet) return false;
    return true;
  });
  return (
    <Screen title="My Gallery">
      <PhotoUpload pets={(pets.data ?? []).map((animal) => ({ id: animal.id, name: animal.name }))} allowUntagged />
      <QueryState query={photos} label="photos" />
      {photos.data?.error ? <p className="card">{photos.data.error}</p> : null}
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <SelectField label="Place" value={place} onChange={setPlace} options={[{ value: "", label: "Every Place" }, ...(places.data?.places ?? []).map((item) => ({ value: item.id, label: item.name }))]} />
        <SelectField label="Animal" value={pet} onChange={setPet} options={[{ value: "", label: "Every animal" }, { value: "untagged", label: "Untagged" }, ...(pets.data ?? []).map((animal) => ({ value: animal.id, label: animal.name }))]} />
      </div>
      <ul className="tile-grid">
        {rows.map((row) => (
          <li key={String(row.id)}>
            <button type="button" className="card w-full text-left" onClick={() => { setOpen(row); setZoom(1); }}>
              <GalleryThumb path={textOf(row, ["storage_path"])} />
              <span className="text-sm text-muted">{textOf(row, ["pet_id"]) ? "Tagged" : "Untagged"}</span>
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <FormPopup title="Photo" onClose={() => setOpen(null)}>
          <div className="overflow-hidden">
            <GalleryThumb path={textOf(open, ["storage_path"])} zoom={zoom} />
          </div>
          <p className="flex gap-2">
            <button type="button" className="btn" onClick={() => setZoom((value) => Math.min(3, value + 0.25))}>Zoom in</button>
            <button type="button" className="btn" onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>Zoom out</button>
          </p>
          <p className="text-sm text-muted">{open.is_shared === true ? "Shared" : "Private"}</p>
        </FormPopup>
      ) : null}
    </Screen>
  );
}

function GalleryThumb({ path, zoom = 1 }: { path: string; zoom?: number }) {
  const photo = useQuery({
    queryKey: ["gallery-photo", path],
    queryFn: () => readDb().petPhotoUrl(path),
    enabled: Boolean(path) && !readPreview(),
  });
  if (!photo.data) return <span className="block h-28">Photo</span>;
  return <img src={photo.data} alt="" className="h-28 w-full object-cover" style={{ transform: `scale(${zoom})` }} />;
}

export function TransfersScreen() {
  const kid = useKidLocked();
  const query = useQuery({ queryKey: ["transfers"], queryFn: loadTransfers });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [sort, setSort] = useState("newest");
  const [sent, setSent] = useState(true);
  const [received, setReceived] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [place, setPlace] = useState("");
  const [accepting, setAccepting] = useState<Record<string, unknown> | null>(null);
  const [note, setNote] = useState("");
  if (kid) return <Screen title="Transfers"><p>That screen is not in My Farm Family.</p></Screen>;
  const rows = (query.data?.rows ?? [])
    .filter((row) => {
      const pending = /pending|open|delivered/i.test(textOf(row, ["status"]));
      if (tab === "pending" ? !pending : pending) return false;
      const direction = textOf(row, ["direction"]);
      if (direction === "outgoing" && !sent) return false;
      if (direction === "incoming" && !received) return false;
      return true;
    })
    .sort((a, b) => {
      if (sort === "name") return transferTitle(a).localeCompare(transferTitle(b));
      const time = textOf(a, ["created_at"]).localeCompare(textOf(b, ["created_at"]));
      return sort === "oldest" ? time : -time;
    });
  return (
    <Screen title="Transfers">
      <p className="text-sm text-muted">You choose which pets or Place to send, and which records go with them. A key is limited to the pets or Place you pick, for a time, and you can revoke it.</p>
      <QueryState query={query} label="transfers" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className="btn" aria-pressed={tab === "pending"} onClick={() => setTab("pending")}>Pending</button>
        <button type="button" className="btn" aria-pressed={tab === "history"} onClick={() => setTab("history")}>History</button>
        <button type="button" className="btn" onClick={() => setFilterOpen(true)}>Filter</button>
      </div>
      <SelectField label="Sort" value={sort} onChange={setSort} options={[{ value: "newest", label: "Newest" }, { value: "oldest", label: "Oldest" }, { value: "name", label: "Name" }]} />
      {rows.map((row) => (
        <article key={String(row.id)} className="card">
          <h3 className="mt-0">{transferTitle(row)}</h3>
          <p className="text-sm text-muted">{[directionLabel(row), methodLabel(row), byteLabel(row)].filter(Boolean).join(" · ")}</p>
          {textOf(row, ["direction"]) === "incoming" && /pending|open/i.test(textOf(row, ["status"])) ? (
            <p className="flex gap-2">
              <button type="button" className="btn" onClick={() => setAccepting(row)}>Welcome home</button>
              <button type="button" className="btn" onClick={() => void declineTransfer(String(row.id)).then((result) => setNote(result.ok ? "Declined." : result.message))}>Decline</button>
            </p>
          ) : null}
          {textOf(row, ["direction"]) === "outgoing" && /pending|open/i.test(textOf(row, ["status"])) ? (
            <button type="button" className="btn" onClick={() => void cancelTransfer(String(row.id)).then((result) => setNote(result.ok ? "Cancelled." : result.message))}>Cancel</button>
          ) : null}
        </article>
      ))}
      {note ? <p>{note}</p> : null}
      {filterOpen ? (
        <FormPopup title="Filter" onClose={() => setFilterOpen(false)}>
          <label className="block"><input type="checkbox" checked={sent} onChange={(event) => setSent(event.target.checked)} /> Sent</label>
          <label className="block"><input type="checkbox" checked={received} onChange={(event) => setReceived(event.target.checked)} /> Received</label>
        </FormPopup>
      ) : null}
      {accepting ? (
        <FormPopup title="Welcome home" onClose={() => setAccepting(null)}>
          <p>Choose the Place that will welcome them home. If the gate says the stalls are short, pick a Place that has room.</p>
          <SelectField label="Place" value={place} onChange={setPlace} options={[{ value: "", label: "Choose a Place" }, ...(places.data?.places ?? []).map((item) => ({ value: item.id, label: item.name }))]} />
          <button
            type="button"
            className="btn mt-2"
            onClick={() => void acceptTransfer(String(accepting.id), place).then((result) => { setNote(result.ok ? "Welcomed home." : result.message); if (result.ok) setAccepting(null); })}
          >
            Welcome home
          </button>
        </FormPopup>
      ) : null}
    </Screen>
  );
}

function transferTitle(row: Record<string, unknown>): string {
  const name = textOf(row, ["title", "message"], "Animals");
  const status = textOf(row, ["status"]).toLowerCase();
  const incoming = textOf(row, ["direction"]) === "incoming";
  if (status === "pending" || status === "open") return incoming ? `Welcome home · ${name}` : `Rehome · ${name}`;
  if (status === "accepted" || status === "completed" || status === "complete") return `Welcomed home · ${name}`;
  if (status === "declined") return `Declined · ${name}`;
  if (status === "cancelled" || status === "canceled") return `Cancelled · ${name}`;
  return name;
}

function directionLabel(row: Record<string, unknown>): string {
  return textOf(row, ["direction"]) === "outgoing" ? "Sent" : "Received";
}

function methodLabel(row: Record<string, unknown>): string {
  const method = textOf(row, ["method"]).toLowerCase();
  if (method === "email") return "Email";
  if (method === "qr") return "QR";
  if (method === "message") return "Message";
  return "";
}

function byteLabel(row: Record<string, unknown>): string {
  const bytes = Number(row.byte_size ?? row.bytes ?? row.storage_bytes);
  return Number.isFinite(bytes) && bytes >= 0 ? formatBytes(bytes) : "";
}

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h1 className="mb-4 text-3xl">{title}</h1>
      {children}
    </section>
  );
}
