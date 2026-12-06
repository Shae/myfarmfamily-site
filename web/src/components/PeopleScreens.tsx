"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FormPopup } from "@/components/FormPopup";
import { Switch } from "@/components/Switch";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { formatBytes } from "@/lib/byte-size";
import { EMAIL_LABELS, PHONE_LABELS, WEBSITE_LABELS, type ContactAddress, type ContactChannel } from "@/lib/contact-channels";
import { TextField } from "@/components/TextField";
import { contactLink, contactList, contactMeta, type ContactListItem } from "@/lib/contact-list";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadAutoShare, loadConnectRequests, loadContacts, loadFeedbackReplies, loadGalleryPhotosForPets, loadMessages, loadMyFeedback, loadMyGallery, loadSharedInbox, loadSharedPhotos, loadSharedViewers, loadTransfers, textOf } from "@/lib/farm-records";
import { formatDay } from "@/lib/format";
import { KIND, MAIL, compareMessages, liveStatus, messageVisible, typeLabel, type MailMessage } from "@/lib/message-board";
import { readPreview } from "@/lib/preview";
import { loadPlaceNames, loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { loadStoreWallet } from "@/lib/store-wallet";
import { defaultTransferRecords, transferCostFrom, transferCostLine, transferCreateReady, transferPreviewLines, TRANSFER_RECORD_LABELS, TRANSFER_RECORD_TYPES, type TransferCostState, type TransferMethod, type TransferRecordMode } from "@/lib/transfer-flow";
import { galleryEmptyLine, transferEmptyLine } from "@/lib/section-empty";
import { readDb } from "@/lib/supabase";
import {
  acceptTransfer,
  cancelConnectRequest,
  cancelTransfer,
  createTransfer,
  inviteGalleryViewer,
  removeGalleryViewer,
  saveGalleryAutoShare,
  unshareGalleryPhotos,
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
  const [menu, setMenu] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [undo, setUndo] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<"bulk" | "one" | null>(null);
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
    <Screen
      title="Messages"
      actions={
        <>
          <button type="button" className="btn" onClick={() => setCompose(true)}>Send</button>
          <button type="button" className="btn quiet" aria-label="More" onClick={() => setMenu(true)}>⋮</button>
        </>
      }
    >
      <QueryState query={query} label="messages" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      <div className="mb-3">
        <Segment value={box} onChange={setBox} options={[{ value: MAIL.inbox, label: "Inbox" }, { value: MAIL.archived, label: "Archived" }]} />
      </div>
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
      {selecting && box === MAIL.inbox ? (
        <p className="flex gap-2">
          <button type="button" className="btn ghost" onClick={() => void Promise.all(picked.map((id) => stamp(id, "archive"))).then(() => setPicked([]))}>Archive</button>
          <button type="button" className="btn danger" onClick={() => { if (picked.length) setConfirmDelete("bulk"); }}>Delete</button>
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
            {box === MAIL.inbox ? <button type="button" className="btn ghost" onClick={() => void stamp(open.id, "archive")}>Archive</button> : <button type="button" className="btn ghost" onClick={() => void stamp(open.id, "restore")}>Restore</button>}
            <button type="button" className="btn" onClick={() => { void stamp(open.id, "handled"); setUndo(open.id); setOpen(null); }}>Handled</button>
            <button type="button" className="btn danger" onClick={() => setConfirmDelete("one")}>Delete</button>
          </p>
        </FormPopup>
      ) : null}
      {confirmDelete ? (
        <ConfirmDelete
          title="Delete"
          message="Delete this message?"
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => {
            const ids = confirmDelete === "bulk" ? picked : open ? [open.id] : [];
            void Promise.all(ids.map((id) => stamp(id, "delete"))).then(() => {
              setPicked([]);
              setOpen(null);
              setConfirmDelete(null);
            });
          }}
        />
      ) : null}
      {menu ? (
        <FormPopup title="Messages" onClose={() => setMenu(false)}>
          <button type="button" className="btn" onClick={() => { setSelecting((value) => !value); setPicked([]); setMenu(false); }}>{selecting ? "Done selecting" : "Select"}</button>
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
        <TextField label="Message" value={body} onChange={setBody} multiline />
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
  const [connect, setConnect] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const linkRows = (requests.data?.rows ?? []).map((row) => ({
    fromUser: textOf(row, ["from_user"]),
    toUser: textOf(row, ["to_user"]),
    status: textOf(row, ["status"]),
  }));
  const items = (query.data?.rows ?? []).map((row) => contactItem(row, linkRows));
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
      <p className="text-sm text-muted">QR and contact import are not on the web yet. Use the My Farm Family mobile app for now.</p>
      {(requests.data?.rows ?? []).map((row) => (
        <article key={String(row.id)} className="card">
          <p>{textOf(row, ["note"], "Connect request")}</p>
          <p className="flex gap-2">
            <button type="button" className="btn" onClick={() => void respondConnectRequest(String(row.id), true)}>Accept</button>
            <button type="button" className="btn quiet" onClick={() => void respondConnectRequest(String(row.id), false)}>Decline</button>
            <button type="button" className="btn quiet" onClick={() => void cancelConnectRequest(String(row.id))}>Cancel</button>
          </p>
        </article>
      ))}
      {!kid ? <button type="button" className="btn mt-3" onClick={() => setConnect(true)}>Send a connect request</button> : null}
      {connect ? <ConnectForm onClose={() => setConnect(false)} onSent={() => void client.invalidateQueries({ queryKey: ["connect-requests"] })} /> : null}
      {open ? (
        <FormPopup title={contactName(open)} onClose={() => { setOpen(null); setConfirmDelete(false); }}>
          <ContactFacts row={open} />
          {!kid ? (
            <p className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => { setEditing(open); setOpen(null); }}>Edit</button>
              <button type="button" className="btn danger" onClick={() => setConfirmDelete(true)}>Delete</button>
            </p>
          ) : null}
          {confirmDelete ? (
            <ConfirmDelete
              title="Delete contact"
              message="This cannot be undone."
              onClose={() => setConfirmDelete(false)}
              onConfirm={() => void deleteContact(String(open.id)).then(() => { setOpen(null); setConfirmDelete(false); void client.invalidateQueries({ queryKey: ["contacts"] }); })}
            />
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
    ["Phones", channelLines(row.phones) || textOf(row, ["phone"])],
    ["Emails", channelLines(row.emails) || textOf(row, ["email"])],
    ["Addresses", channelLines(row.addresses) || textOf(row, ["address"])],
    ["Websites", channelLines(row.websites)],
    ["Birthday", textOf(row, ["birthday"])],
    ["Linked account", textOf(row, ["linked_user_id"])],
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
  const [phones, setPhones] = useState<ContactChannel[]>(() => readChannels(initial?.phones, initial ? textOf(initial, ["phone"]) : ""));
  const [emails, setEmails] = useState<ContactChannel[]>(() => readChannels(initial?.emails, initial ? textOf(initial, ["email"]) : ""));
  const [websites, setWebsites] = useState<ContactChannel[]>(() => readChannels(initial?.websites, ""));
  const [addresses, setAddresses] = useState<ContactAddress[]>(() => readAddresses(initial?.addresses, initial ? textOf(initial, ["address"]) : ""));
  const [birthday, setBirthday] = useState(initial ? textOf(initial, ["birthday"]) : "");
  const [company, setCompany] = useState(initial ? textOf(initial, ["company"]) : "");
  const [notes, setNotes] = useState(initial ? textOf(initial, ["notes"]) : "");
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
            phones,
            emails,
            websites,
            addresses,
            birthday,
            company,
            notes,
          }).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) {
              onSaved();
              onClose();
            }
          });
        }}
      >
        <TextField label="Name" value={name} onChange={setName} />
        <SelectField label="Type" value={type} onChange={setType} options={["", "person", "company", "vet"].map((value) => ({ value, label: value || "Type" }))} />
        <TextField label="Relation" value={relation} onChange={setRelation} />
        <TextField label="Nickname" value={nickname} onChange={setNickname} />
        <ChannelFields label="Phones" labels={PHONE_LABELS} rows={phones} onChange={setPhones} />
        <ChannelFields label="Emails" labels={EMAIL_LABELS} rows={emails} onChange={setEmails} />
        <ChannelFields label="Websites" labels={WEBSITE_LABELS} rows={websites} onChange={setWebsites} />
        <AddressFields rows={addresses} onChange={setAddresses} />
        <TextField label="Birthday" value={birthday} onChange={setBirthday} />
        <TextField label="Company" value={company} onChange={setCompany} />
        <TextField label="Notes" value={notes} onChange={setNotes} multiline />
        <button type="submit" className="btn">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ChannelFields({
  label,
  labels,
  rows,
  onChange,
}: {
  label: string;
  labels: readonly string[];
  rows: ContactChannel[];
  onChange: (rows: ContactChannel[]) => void;
}) {
  const options = labels.map((value) => ({ value, label: value }));
  return (
    <fieldset className="mb-3">
      <legend className="font-bold">{label}</legend>
      {rows.map((row, index) => (
        <div key={`${label}-${index}`} className="mb-2 grid gap-2 md:grid-cols-2">
          <SelectField
            label="Label"
            value={labels.includes(row.label) ? row.label : labels[0]}
            onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, label: value } : item)))}
            options={options}
          />
          <TextField label={label.slice(0, -1)} value={row.value} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, value } : item)))} />
        </div>
      ))}
      <button type="button" className="btn quiet" onClick={() => onChange([...rows, { label: labels[0], value: "" }])}>Add</button>
    </fieldset>
  );
}

function AddressFields({ rows, onChange }: { rows: ContactAddress[]; onChange: (rows: ContactAddress[]) => void }) {
  return (
    <fieldset className="mb-3">
      <legend className="font-bold">Addresses</legend>
      {rows.map((row, index) => (
        <div key={`address-${index}`} className="mb-2 grid gap-2">
          <SelectField
            label="Label"
            value={row.label}
            onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, label: value } : item)))}
            options={["home", "work", "other"].map((value) => ({ value, label: value }))}
          />
          <TextField label="Street" value={row.street} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, street: value } : item)))} />
          <TextField label="Street 2" value={row.street2} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, street2: value } : item)))} />
          <TextField label="City" value={row.city} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, city: value } : item)))} />
          <TextField label="Region" value={row.region} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, region: value } : item)))} />
          <TextField label="Postal code" value={row.postal} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, postal: value } : item)))} />
          <TextField label="Country" value={row.country} onChange={(value) => onChange(rows.map((item, itemIndex) => (itemIndex === index ? { ...item, country: value } : item)))} />
        </div>
      ))}
      <button type="button" className="btn quiet" onClick={() => onChange([...rows, emptyAddress()])}>Add</button>
    </fieldset>
  );
}

function ConnectForm({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [account, setAccount] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Send a connect request" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void sendConnectRequest(account, note).then((result) => {
            setMessage(result.ok ? "Sent." : result.message);
            if (result.ok) {
              onSent();
              onClose();
            }
          });
        }}
      >
        <TextField label="Their account" value={account} onChange={setAccount} />
        <TextField label="Note" value={note} onChange={setNote} />
        <button type="submit" className="btn">Send</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function contactItem(row: Record<string, unknown>, requests: { fromUser: string; toUser: string; status: string }[]): ContactListItem {
  const name = contactName(row);
  const type = textOf(row, ["type"]);
  const relation = textOf(row, ["relation"]);
  const link = contactLink(textOf(row, ["linked_user_id"]), requests);
  return {
    id: String(row.id ?? ""),
    name,
    meta: contactMeta({ type, relation, pending: false, link }),
    favorite: false,
    type,
    search: [name, type, relation, textOf(row, ["company"]), textOf(row, ["phone"]), textOf(row, ["email"]), textOf(row, ["nickname"])].join(" ").toLowerCase(),
  };
}

function contactName(row: Record<string, unknown>): string {
  const built = [textOf(row, ["first_name"]), textOf(row, ["last_name"])].filter(Boolean).join(" ");
  return built || textOf(row, ["name"], "Contact");
}

function readChannels(raw: unknown, fallback: string): ContactChannel[] {
  if (Array.isArray(raw)) {
    const rows = raw.flatMap((item) => {
      if (typeof item === "string" && item.trim()) return [{ label: "other", value: item.trim() }];
      if (item && typeof item === "object" && "value" in item) {
        const value = String((item as { value?: unknown }).value ?? "").trim();
        const label = String((item as { label?: unknown }).label ?? "other");
        return value ? [{ label, value }] : [];
      }
      return [];
    });
    if (rows.length) return rows;
  }
  return [{ label: "mobile", value: fallback }];
}

function readAddresses(raw: unknown, fallback: string): ContactAddress[] {
  if (Array.isArray(raw)) {
    const rows = raw.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const source = item as Record<string, unknown>;
      return [{
        label: String(source.label ?? "home"),
        street: String(source.street ?? ""),
        street2: String(source.street2 ?? ""),
        city: String(source.city ?? ""),
        region: String(source.region ?? ""),
        postal: String(source.postal ?? ""),
        country: String(source.country ?? ""),
      }];
    });
    if (rows.length) return rows;
  }
  const blank = emptyAddress();
  if (fallback) blank.street = fallback;
  return [blank];
}

function emptyAddress(): ContactAddress {
  return { label: "home", street: "", street2: "", city: "", region: "", postal: "", country: "" };
}

function channelLines(raw: unknown): string {
  if (!Array.isArray(raw)) return "";
  return raw
    .map((item) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return "";
      const source = item as Record<string, unknown>;
      const value = String(source.value ?? source.formatted ?? "");
      const label = String(source.label ?? "");
      return [label, value].filter(Boolean).join(": ");
    })
    .filter(Boolean)
    .join(", ");
}

function Segment({ value, options, onChange }: { value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  return (
    <div className="mff-segment" role="group">
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>
      ))}
    </div>
  );
}

export function GalleryScreen() {
  const params = useSearchParams();
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const pets = useQuery({ queryKey: ["pets"], queryFn: async () => (await import("@/lib/queries")).loadPets() });
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const [view, setView] = useState(() => {
    const tab = params.get("tab");
    return tab === "shared" || tab === "with" || tab === "mine" ? tab : "mine";
  });
  const [place, setPlace] = useState("");
  const [pet, setPet] = useState("");
  const photos = useQuery({
    queryKey: ["my-gallery", pet],
    queryFn: () => (pet && pet !== "untagged" ? loadGalleryPhotosForPets([pet]) : loadMyGallery()),
    enabled: view === "mine",
  });
  const inbox = useQuery({ queryKey: ["shared-inbox"], queryFn: loadSharedInbox, enabled: view === "with" });
  const viewers = useQuery({ queryKey: ["shared-viewers"], queryFn: loadSharedViewers, enabled: view === "shared" });
  const auto = useQuery({ queryKey: ["shared-auto"], queryFn: loadAutoShare, enabled: view === "shared" });
  const mineShared = useQuery({ queryKey: ["shared-photos", me.data], queryFn: () => loadSharedPhotos(me.data ?? "", me.data ?? ""), enabled: view === "shared" && Boolean(me.data) });
  const [open, setOpen] = useState<{ path: string; shared?: boolean; id?: string } | null>(null);
  const [owner, setOwner] = useState("");
  const [adding, setAdding] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [note, setNote] = useState("");
  const [invite, setInvite] = useState("");
  const [confirmUnshare, setConfirmUnshare] = useState("");
  const mineEmpty = galleryEmptyLine("mine");
  const withEmpty = galleryEmptyLine("with");
  const sharedEmpty = galleryEmptyLine("shared");
  const rows = (photos.data?.rows ?? []).filter((row) => {
    if (place && textOf(row, ["location_id"]) !== place) return false;
    if (pet === "untagged") return !textOf(row, ["pet_id"]);
    if (pet && textOf(row, ["pet_id"]) !== pet) return false;
    return true;
  });
  return (
    <Screen title="My Gallery" actions={<button type="button" className="btn" onClick={() => setAdding(true)}>Add photo</button>}>
      <div className="mb-3">
        <Segment
          value={view}
          onChange={setView}
          options={[
            { value: "mine", label: "My photos" },
            { value: "with", label: "Shared with me" },
            { value: "shared", label: "My shared" },
          ]}
        />
      </div>
      {view === "mine" ? (
        <>
          <QueryState query={photos} label="photos" />
          {photos.data?.error ? <p className="card">{photos.data.error}</p> : null}
          <div className="mb-3 grid gap-3 md:grid-cols-2">
            <SelectField label="Place" value={place} onChange={setPlace} options={[{ value: "", label: "Every Place" }, ...(places.data?.places ?? []).map((item) => ({ value: item.id, label: item.name }))]} />
            <SelectField label="Animal" value={pet} onChange={setPet} options={[{ value: "", label: "Every animal" }, { value: "untagged", label: "Untagged" }, ...(pets.data ?? []).map((animal) => ({ value: animal.id, label: animal.name }))]} />
          </div>
          {photos.data && !photos.data.error && rows.length === 0 && mineEmpty ? <EmptyLine icon="gallery" text={mineEmpty} /> : null}
          <ul className="tile-grid">
            {rows.map((row) => (
              <li key={String(row.id)}>
                <button type="button" className="card w-full text-left" onClick={() => { setOpen({ path: textOf(row, ["storage_path", "share_path"]), shared: row.is_shared === true, id: String(row.id) }); setZoom(1); }}>
                  <GalleryThumb path={textOf(row, ["storage_path", "share_path"])} />
                  <span className="text-sm text-muted">{textOf(row, ["pet_id"]) ? "Tagged" : "Untagged"}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {view === "with" ? (
        <>
          <QueryState query={inbox} label="shared galleries" />
          {inbox.data?.error ? <p className="card">{inbox.data.error}</p> : null}
          {inbox.data && !inbox.data.error && inbox.data.rows.length === 0 && withEmpty ? <EmptyLine icon="gallery" text={withEmpty} /> : null}
          {(inbox.data?.rows ?? []).map((item) => (
            <button key={item.ownerId} type="button" className="card w-full text-left" onClick={() => setOwner(item.ownerId)}>
              <strong>{item.displayName}</strong>
              <span className="block text-sm text-muted">{[item.farmName, `${item.photoCount} photos`, item.newCount ? `${item.newCount} new` : ""].filter(Boolean).join(" · ")}</span>
            </button>
          ))}
        </>
      ) : null}
      {view === "shared" ? (
        <>
          <QueryState query={viewers} label="viewers" />
          <Switch label="Share new photos" checked={auto.data === true} onChange={(value) => void saveGalleryAutoShare(value).then((result) => setNote(result.ok ? "Saved." : result.message))} />
          <form className="mff-file" onSubmit={(event) => { event.preventDefault(); void inviteGalleryViewer(invite).then((result) => setNote(result.ok ? "Invite sent." : result.message)); }}>
            <TextField label="Invite by email" value={invite} onChange={setInvite} type="email" />
            <button type="submit" className="btn">Invite</button>
          </form>
          {(viewers.data?.rows ?? []).map((viewer) => (
            <p key={viewer.userId} className="card flex items-center justify-between gap-3">
              <span>{viewer.displayName}</span>
              <button type="button" className="btn quiet" onClick={() => void removeGalleryViewer(viewer.userId).then((result) => setNote(result.ok ? "Removed." : result.message))}>Remove</button>
            </p>
          ))}
          {sharedEmpty && mineShared.data && mineShared.data.rows.length === 0 ? <EmptyLine icon="gallery" text={sharedEmpty} /> : null}
          <ul className="tile-grid">
            {(mineShared.data?.rows ?? []).map((photo) => (
              <li key={photo.id}>
                <button type="button" className="card w-full text-left" onClick={() => { setOpen({ path: photo.sharePath, shared: true, id: photo.id }); setZoom(1); }}>
                  <GalleryThumb path={photo.sharePath} />
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {note ? <p>{note}</p> : null}
      {adding ? (
        <GalleryAdd
          pets={(pets.data ?? []).map((animal) => ({ id: animal.id, name: animal.name }))}
          places={(places.data?.places ?? []).map((item) => ({ id: item.id, name: item.name }))}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {owner ? <SharedGrid ownerId={owner} onClose={() => setOwner("")} onOpen={(path) => { setOpen({ path }); setZoom(1); }} /> : null}
      {open ? (
        <FormPopup title="Photo" onClose={() => setOpen(null)}>
          <div className="overflow-hidden">
            <GalleryThumb path={open.path} zoom={zoom} />
          </div>
          <p className="flex gap-2">
            <button type="button" className="btn" onClick={() => setZoom((value) => Math.min(3, value + 0.25))}>Zoom in</button>
            <button type="button" className="btn" onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>Zoom out</button>
          </p>
          <p className="text-sm text-muted">{open.shared ? "Shared" : "Private"}</p>
          {open.shared && open.id ? <button type="button" className="btn" onClick={() => setConfirmUnshare(open.id ?? "")}>Stop sharing</button> : null}
        </FormPopup>
      ) : null}
      {confirmUnshare ? (
        <FormPopup title="Stop sharing this photo?" onClose={() => setConfirmUnshare("")}>
          <p>People you invited will no longer see it.</p>
          <button type="button" className="btn" onClick={() => void unshareGalleryPhotos([confirmUnshare]).then((result) => { setNote(result.ok ? "No longer shared." : result.message); setConfirmUnshare(""); setOpen(null); })}>Stop sharing</button>
        </FormPopup>
      ) : null}
    </Screen>
  );
}

function SharedGrid({ ownerId, onClose, onOpen }: { ownerId: string; onClose: () => void; onOpen: (path: string) => void }) {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const photos = useQuery({ queryKey: ["shared-grid", ownerId, me.data], queryFn: () => loadSharedPhotos(ownerId, me.data ?? ""), enabled: Boolean(me.data) });
  return (
    <FormPopup title="Shared gallery" onClose={onClose}>
      <QueryState query={photos} label="photos" />
      {photos.data?.error ? <p>{photos.data.error}</p> : null}
      <ul className="tile-grid">
        {(photos.data?.rows ?? []).map((photo) => (
          <li key={photo.id}>
            <button type="button" className="card w-full" onClick={() => onOpen(photo.sharePath)}>
              <GalleryThumb path={photo.sharePath} />
            </button>
          </li>
        ))}
      </ul>
    </FormPopup>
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
  const [welcome, setWelcome] = useState(false);
  const [rehome, setRehome] = useState(false);
  const [cancelId, setCancelId] = useState("");
  const [note, setNote] = useState("");
  const pets = useQuery({ queryKey: ["pets"], queryFn: async () => (await import("@/lib/queries")).loadPets() });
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
      <p className="text-sm text-muted">You choose which pets to send, and which records go with them.</p>
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <button type="button" className="card text-left" onClick={() => setRehome(true)}>
          <strong>Rehome</strong>
          <span className="block text-sm text-muted">Send animals you choose.</span>
        </button>
        <button type="button" className="card text-left" onClick={() => setWelcome(true)}>
          <strong>Welcome home</strong>
          <span className="block text-sm text-muted">Receive animals sent to you.</span>
        </button>
      </div>
      <QueryState query={query} label="transfers" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      <div className="mb-3">
        <Segment value={tab} onChange={(value) => setTab(value === "history" ? "history" : "pending")} options={[{ value: "pending", label: "Pending" }, { value: "history", label: "History" }]} />
      </div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <SelectField label="Sort" value={sort} onChange={setSort} options={[{ value: "newest", label: "Newest" }, { value: "oldest", label: "Oldest" }, { value: "name", label: "Name" }]} />
        </div>
        <button type="button" className="btn quiet" onClick={() => setFilterOpen(true)}>Filter</button>
      </div>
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
            <button type="button" className="btn" onClick={() => setCancelId(String(row.id))}>Cancel</button>
          ) : null}
        </article>
      ))}
      {query.data && !query.data.error && rows.length === 0 ? (
        <EmptyLine icon="transfers" text={transferEmptyLine(tab)} />
      ) : null}
      {note ? <p>{note}</p> : null}
      {filterOpen ? (
        <FormPopup title="Filter" onClose={() => setFilterOpen(false)}>
          <label className="block"><input type="checkbox" checked={sent} onChange={(event) => setSent(event.target.checked)} /> Sent</label>
          <label className="block"><input type="checkbox" checked={received} onChange={(event) => setReceived(event.target.checked)} /> Received</label>
        </FormPopup>
      ) : null}
      {welcome ? (
        <FormPopup title="Welcome home" onClose={() => setWelcome(false)}>
          {(query.data?.rows ?? []).filter((row) => textOf(row, ["direction"]) === "incoming" && /pending|open/i.test(textOf(row, ["status"]))).map((row) => (
            <button key={String(row.id)} type="button" className="card w-full text-left" onClick={() => { setAccepting(row); setWelcome(false); }}>
              {transferTitle(row)}
            </button>
          ))}
        </FormPopup>
      ) : null}
      {rehome ? (
        <RehomeFlow
          pets={(pets.data ?? []).map((animal) => ({ id: animal.id, name: animal.name }))}
          onClose={() => setRehome(false)}
          onSent={(message) => { setNote(message); setRehome(false); }}
        />
      ) : null}
      {cancelId ? (
        <FormPopup title="Cancel this rehome?" onClose={() => setCancelId("")}>
          <p>The animals stay with you.</p>
          <button type="button" className="btn" onClick={() => void cancelTransfer(cancelId).then((result) => { setNote(result.ok ? "Cancelled." : result.message); if (result.ok) setCancelId(""); })}>Cancel rehome</button>
        </FormPopup>
      ) : null}
      {accepting ? (
        <FormPopup title="Welcome them home?" onClose={() => setAccepting(null)}>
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

function RehomeFlow({ pets, onClose, onSent }: { pets: { id: string; name: string }[]; onClose: () => void; onSent: (message: string) => void }) {
  const plan = useQuery({ queryKey: ["plan-status"], queryFn: loadPlan });
  const wallet = useQuery({ queryKey: ["store-wallet"], queryFn: loadStoreWallet });
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: loadContacts });
  const [chosen, setChosen] = useState<string[]>([]);
  const [records, setRecords] = useState(defaultTransferRecords);
  const [cover, setCover] = useState(false);
  const [method, setMethod] = useState<TransferMethod>("qr");
  const [email, setEmail] = useState("");
  const [person, setPerson] = useState("");
  const [contactId, setContactId] = useState("");
  const [recipientUserId, setRecipientUserId] = useState("");
  const linked = (contacts.data?.rows ?? []).flatMap((row) => {
    const id = textOf(row, ["id"]);
    const userId = textOf(row, ["linked_user_id"]);
    if (!id || !userId) return [];
    return [{ id, userId, name: textOf(row, ["name"], "Contact"), email: textOf(row, ["email"]) }];
  });
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");
  const cost: TransferCostState = !plan.isSuccess
    ? { kind: "unknown" }
    : transferCostFrom({
      paid: plan.data.cloud_sync === true || plan.data.plan !== "free",
      tokens: wallet.isSuccess ? wallet.data.balance : null,
    });
  const draft = {
    petIds: chosen,
    petNames: pets.filter((pet) => chosen.includes(pet.id)).map((pet) => pet.name),
    method,
    email,
    message,
    locationId: "",
    records,
    cover,
    cost,
    personName: person,
    contactId,
    recipientUserId,
  };
  const blocked = transferCreateReady(draft);
  return (
    <FormPopup title="Rehome" onClose={onClose}>
      <fieldset>
        <legend>Animals</legend>
        {pets.map((pet) => (
          <Switch
            key={pet.id}
            label={pet.name}
            checked={chosen.includes(pet.id)}
            onChange={(value) => setChosen((current) => (value ? [...current, pet.id] : current.filter((id) => id !== pet.id)))}
          />
        ))}
      </fieldset>
      <fieldset>
        <legend>What the new owner gets</legend>
        {TRANSFER_RECORD_TYPES.map((type) => (
          <Switch
            key={type}
            label={TRANSFER_RECORD_LABELS[type]}
            checked={records[type] === "all"}
            onChange={(value) => setRecords((current) => ({ ...current, [type]: (value ? "all" : "none") as TransferRecordMode }))}
          />
        ))}
        <p className="text-sm text-muted">They get copies. Your kept record keeps everything.</p>
      </fieldset>
      <SelectField
        label="How they receive them"
        value={method}
        onChange={(value) => setMethod(value as TransferMethod)}
        options={[
          { value: "qr", label: "QR code" },
          { value: "email", label: "Send by email" },
          { value: "account", label: "Send to a contact" },
        ]}
      />
      {method === "email" ? <TextField label="Email" value={email} onChange={setEmail} type="email" /> : null}
      {method === "account" ? (
        <SelectField
          label="Choose a person"
          value={contactId}
          onChange={(value) => {
            const row = linked.find((item) => item.id === value);
            setContactId(value);
            setRecipientUserId(row?.userId ?? "");
            setPerson(row?.name ?? "");
            setEmail(row?.email ?? "");
          }}
          options={[{ value: "", label: "Choose a person" }, ...linked.map((item) => ({ value: item.id, label: item.name }))]}
        />
      ) : null}
      <TextField label="Note" value={message} onChange={setMessage} />
      <Switch label="Cover the needed stall if they're short." checked={cover} onChange={setCover} />
      <p className="text-sm text-muted">If they&apos;re short on stalls, yours cover the gap. Only what&apos;s needed is used.</p>
      {transferCostLine(cost) ? <p>{transferCostLine(cost)}</p> : null}
      <button type="button" className="btn" onClick={() => setConfirm(true)}>Review</button>
      {note ? <p>{note}</p> : null}
      {confirm ? (
        <FormPopup title="Send this rehome?" onClose={() => setConfirm(false)}>
          {transferPreviewLines(draft).map((line) => <p key={line}>{line}</p>)}
          {blocked ? <p>{blocked}</p> : null}
          <button
            type="button"
            className="btn"
            disabled={Boolean(blocked)}
            onClick={() => {
              if (blocked) return;
              void createTransfer(draft).then((result) => {
                if (result.ok) onSent("Rehome sent.");
                else setNote(result.message);
                setConfirm(false);
              });
            }}
          >
            Send
          </button>
        </FormPopup>
      ) : null}
    </FormPopup>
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
  if (method === "message" || method === "account") return "Message";
  return "";
}

function byteLabel(row: Record<string, unknown>): string {
  const bytes = Number(row.byte_size ?? row.bytes ?? row.storage_bytes);
  return Number.isFinite(bytes) && bytes >= 0 ? formatBytes(bytes) : "";
}

function GalleryAdd({ pets, places, onClose }: { pets: { id: string; name: string }[]; places: { id: string; name: string }[]; onClose: () => void }) {
  const [animal, setAnimal] = useState("");
  const [place, setPlace] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  const untagged = animal === "untagged";
  return (
    <FormPopup title="Add photo" onClose={onClose}>
      <form
        className="mff-file"
        onSubmit={(event) => {
          event.preventDefault();
          if (!animal) {
            setNote("Choose an animal, or Untagged.");
            return;
          }
          if (!file) {
            setNote("Choose a photo.");
            return;
          }
          const save = untagged
            ? import("@/lib/photos").then(({ uploadUntaggedPhoto }) => uploadUntaggedPhoto(place, file, Boolean(readPreview())))
            : import("@/lib/photos").then(({ uploadGalleryPhoto }) => uploadGalleryPhoto(animal, file, Boolean(readPreview())));
          void save.then((result) => setNote(result.ok ? "Saved." : result.message));
        }}
      >
        <SelectField
          label="Animal"
          value={animal}
          onChange={setAnimal}
          options={[{ value: "", label: "Choose an animal" }, { value: "untagged", label: "Untagged" }, ...pets.map((pet) => ({ value: pet.id, label: pet.name }))]}
        />
        {untagged ? (
          <SelectField label="Place" value={place} onChange={setPlace} options={[{ value: "", label: "Choose a Place" }, ...places.map((item) => ({ value: item.id, label: item.name }))]} />
        ) : null}
        <label className="btn quiet">
          Choose a photo
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              setFile(next);
              setPreview(next ? URL.createObjectURL(next) : "");
            }}
          />
        </label>
        {preview ? <img src={preview} alt="Chosen photo" /> : null}
        <button type="submit" className="btn">Add photo</button>
        {note ? <p>{note}</p> : null}
      </form>
    </FormPopup>
  );
}

function EmptyLine({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="mff-empty card">
      <FarmIcon name={icon} size={52} />
      <p>{text}</p>
    </div>
  );
}

function Screen({ title, actions, children }: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-3xl">{title}</h1>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
