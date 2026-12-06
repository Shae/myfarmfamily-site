"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { loadContacts, loadLocations, loadPhotoViewerCount, textOf } from "@/lib/farm-records";
import {
  KEY_SCOPE_FIELDS,
  canGiveKeys,
  createKey,
  endKey,
  historySeats,
  isHistorySeat,
  keyKindLabel,
  keyScopes,
  loadKeyBoard,
  respondHeldKey,
  type KeyKind,
} from "@/lib/keys";
import { readPreview, withPreview } from "@/lib/preview";
import { loadPets, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { photoViewerCount } from "@/lib/section-empty";
import { readDb } from "@/lib/supabase";
import { titleCaseToken } from "@/lib/format";
import { ACCESS_HISTORY, ACCESS_HISTORY_EMPTY, ACCESS_HISTORY_LABEL } from "@/lib/settings-copy";

export function KeysScreen() {
  const board = useQuery({ queryKey: ["key-board"], queryFn: loadKeyBoard });
  const shared = useQuery({
    queryKey: ["keys-mine-rows"],
    queryFn: async () => {
      if (readPreview()) {
        return [{ contractId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", owner: "Alex Rivera", kind: "sitter", status: "pending", endAt: 0 }];
      }
      const { data, error } = await readDb().rpc("keys_mine");
      if (error || !data || typeof data !== "object") return [];
      const keys = (data as { keys?: unknown }).keys;
      if (!Array.isArray(keys)) return [];
      return keys.flatMap((row) => {
        if (!row || typeof row !== "object") return [];
        const item = row as { contract_id?: unknown; kind?: unknown; status?: unknown; end_at?: unknown; owner?: { name?: unknown } };
        const contractId = typeof item.contract_id === "string" ? item.contract_id : "";
        if (!contractId) return [];
        const endAt = Date.parse(typeof item.end_at === "string" ? item.end_at : "") || 0;
        return [{
          contractId,
          owner: typeof item.owner?.name === "string" ? item.owner.name : "",
          kind: typeof item.kind === "string" ? item.kind : "",
          status: typeof item.status === "string" ? item.status : "",
          endAt,
        }];
      });
    },
  });
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  const viewers = useQuery({ queryKey: ["photo-viewer-count"], queryFn: loadPhotoViewerCount });
  const [give, setGive] = useState(false);
  const [manage, setManage] = useState(false);
  const [message, setMessage] = useState("");
  const data = board.data;
  const live = (data?.seats ?? []).filter((seat) => !isHistorySeat(seat.state));
  const history = historySeats(data?.seats ?? []);
  const family = live.filter((seat) => seat.kind === "family");
  const outsiders = live.filter((seat) => seat.kind !== "family");
  const mayGive = canGiveKeys(powers.data, me.data ?? "", profile.data?.is_child === true);

  return (
    <div data-screen="access">
      <h1 className="mt-0 text-3xl font-bold">Access</h1>
      <QueryState query={board} label="keys" />
      {data?.error ? <p className="card">{data.error}</p> : null}

      <section className="card">
        <h2 className="mt-0 text-lg">Family keys</h2>
        <p>{data ? `${data.familyReady} ready to give` : ""}</p>
        <p className="text-sm text-muted">Covers the whole household. A child key can see the basics and log care.</p>
        {family.length === 0 ? <p>No Family keys are out.</p> : null}
        <KeyList seats={family} onDone={(text) => { setMessage(text); void board.refetch(); }} />
        <button type="button" className="btn quiet" onClick={() => setManage(true)}>Manage family keys</button>
      </section>

      <section className="card mt-4">
        <h2 className="mt-0 text-lg">Keys for outsiders</h2>
        <p className="text-sm text-muted">Pet Sitters, vets and helpers outside your family.</p>
        {outsiders.length === 0 ? <p>No keys are out to people outside the family.</p> : null}
        <KeyList seats={outsiders} onDone={(text) => { setMessage(text); void board.refetch(); }} />
        {mayGive ? <button type="button" className="btn" onClick={() => setGive(true)}>Give a key</button> : <p className="text-sm text-muted">Ask the head of the household to give a key.</p>}
      </section>

      <section className="card mt-4">
        <h2 className="mt-0 text-lg">{ACCESS_HISTORY}</h2>
        <p className="text-sm text-muted">{ACCESS_HISTORY_LABEL}</p>
        {history.length === 0 ? <p>{ACCESS_HISTORY_EMPTY}</p> : null}
        <KeyList seats={history} onDone={(text) => { setMessage(text); void board.refetch(); }} />
      </section>

      <section className="card mt-4">
        <h2 className="mt-0 text-lg">Shared with me</h2>
          {(shared.data ?? []).length === 0 ? <p>Nobody has shared a key with you.</p> : null}
        <ul className="m-0 list-none p-0">
          {(shared.data ?? []).map((key) => {
            const expired = key.endAt > 0 && key.endAt < Date.now();
            const pending = key.status.toLowerCase() === "pending";
            return (
              <li key={key.contractId} className="mb-3">
                <strong>{key.owner || "Shared key"}</strong>
                <div className="text-sm text-muted">
                  {keyKindLabel(key.kind)}
                  {expired ? " · Expired" : pending ? " · Pending" : ""}
                </div>
                {pending ? (
                  <p className="flex gap-2">
                    <button type="button" className="btn" onClick={() => void respondHeldKey(key.contractId, true).then((result) => setMessage(result.ok ? "Accepted." : result.message))}>Accept</button>
                    <button type="button" className="btn quiet" onClick={() => void respondHeldKey(key.contractId, false).then((result) => setMessage(result.ok ? "Declined." : result.message))}>Decline</button>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <Link href={withPreview("/app/section/gallery/?tab=shared")} className="card mt-4 flex items-center gap-3">
        <FarmIcon name="gallery" size={40} color="var(--mff-mark)" />
        <span className="min-w-0">
          <h2 className="mt-0 text-lg">Photo viewers</h2>
          <p className="text-sm text-muted">People who can see only the photos you share. No key needed.</p>
          {viewers.data && !viewers.data.error ? <p className="mb-0">{photoViewerCount(viewers.data.count)}</p> : null}
        </span>
      </Link>
      {message ? <p>{message}</p> : null}
      {give ? <GiveKey onClose={() => setGive(false)} onSent={() => { setMessage("Key sent."); void board.refetch(); }} /> : null}
      {manage ? (
        <FormPopup title="Manage family keys" onClose={() => setManage(false)}>
          <p className="text-sm text-muted">Add a member with Give a key. Pause a key from the My Farm Family app.</p>
          <KeyList seats={family} onDone={(text) => { setMessage(text); void board.refetch(); }} />
          {mayGive ? <button type="button" className="btn" onClick={() => { setManage(false); setGive(true); }}>Add a member</button> : null}
        </FormPopup>
      ) : null}
    </div>
  );
}

function KeyList({
  seats,
  onDone,
}: {
  seats: { contractId: string; kind: string; state: string; holder: string; preset: string }[];
  onDone: (message: string) => void;
}) {
  return (
    <ul className="m-0 list-none p-0">
      {seats.map((seat) => (
        <li key={seat.contractId || seat.holder} className="mb-3">
          <strong>{keyKindLabel(seat.preset === "child" ? "child" : seat.kind)} key</strong>
          <div className="text-sm text-muted">
            {titleCaseToken(seat.state)}
            {seat.holder ? ` · ${seat.holder}` : ""}
          </div>
          {seat.contractId && !isHistorySeat(seat.state) ? (
            <button
              type="button"
              className="btn quiet"
              onClick={() => {
                void endKey(seat.contractId).then((result) => onDone(result.ok ? "Key ended." : result.message));
              }}
            >
              End key
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function GiveKey({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: loadContacts });
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<KeyKind>("general");
  const [email, setEmail] = useState("");
  const [contactId, setContactId] = useState("");
  const [child, setChild] = useState(false);
  const [scope, setScope] = useState<"pets" | "location">("pets");
  const [petIds, setPetIds] = useState<string[]>([]);
  const [locationId, setLocationId] = useState("");
  const [openEnded, setOpenEnded] = useState(true);
  const [endAt, setEndAt] = useState("");
  const [scopes, setScopes] = useState<Record<string, unknown>>(() => keyScopes("general", false));
  const [message, setMessage] = useState("");
  const titles = ["Who", "What they can see", "How long", "Permissions"];

  function toggle(key: string) {
    setScopes((current) => ({ ...current, [key]: current[key] !== true }));
  }

  return (
    <FormPopup title={`Give a key · ${titles[step]}`} onClose={onClose}>
      <p className="text-sm text-muted">You choose who gets the key, which pets or Place it covers, how long it lasts, and which records they can open. You can revoke it.</p>
      {step === 0 ? (
        <>
          <SelectField
            label="Kind"
            value={kind}
            onChange={(value) => {
              const next = value === "family" ? "family" : "general";
              setKind(next);
              setScopes(keyScopes(next, child));
            }}
            options={[{ value: "family", label: "Family" }, { value: "general", label: "General" }]}
          />
          <SelectField
            label="Contact"
            value={contactId}
            onChange={setContactId}
            options={[{ value: "", label: "Email instead" }, ...(contacts.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Contact") }))]}
          />
          {contactId ? null : <TextField label="Email" value={email} onChange={setEmail} type="email" />}
          {kind === "family" ? (
            <label className="mt-3 block text-sm">
              <input type="checkbox" checked={child} onChange={(event) => { setChild(event.target.checked); setScopes(keyScopes("family", event.target.checked)); }} /> Child key
            </label>
          ) : null}
        </>
      ) : null}
      {step === 1 && kind === "general" ? (
        <>
          <SelectField
            label="Covers"
            value={scope}
            onChange={(value) => setScope(value === "location" ? "location" : "pets")}
            options={[{ value: "pets", label: "Animals" }, { value: "location", label: "One Place" }]}
          />
          {scope === "location" ? (
            <SelectField
              label="Place"
              value={locationId}
              onChange={setLocationId}
              options={[{ value: "", label: "Choose a Place" }, ...(places.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Place") }))]}
            />
          ) : (
            <fieldset className="mt-3">
              <legend className="text-sm font-bold">Animals</legend>
              {(pets.data ?? []).map((pet) => (
                <label key={pet.id} className="mr-3 block text-sm">
                  <input
                    type="checkbox"
                    checked={petIds.includes(pet.id)}
                    onChange={() => setPetIds((current) => (current.includes(pet.id) ? current.filter((id) => id !== pet.id) : [...current, pet.id]))}
                  />{" "}
                  {pet.name}
                </label>
              ))}
            </fieldset>
          )}
        </>
      ) : null}
      {step === 1 && kind === "family" ? <p>A Family key covers the whole household.</p> : null}
      {step === 2 ? (
        <>
          <label className="mt-3 block text-sm">
            <input type="checkbox" checked={openEnded} onChange={(event) => setOpenEnded(event.target.checked)} /> Open-ended
          </label>
          {openEnded || kind === "family" ? null : <TextField label="Ends" value={endAt} onChange={setEndAt} type="date" />}
        </>
      ) : null}
      {step === 3 ? (
        <fieldset>
          <legend className="text-sm font-bold">Permissions</legend>
          {KEY_SCOPE_FIELDS.map((field) => (
            <label key={field.key} className="block text-sm">
              <input type="checkbox" checked={scopes[field.key] === true} onChange={() => toggle(field.key)} /> {field.label}
            </label>
          ))}
        </fieldset>
      ) : null}
      <p className="flex gap-2">
        {step > 0 ? <button type="button" className="btn quiet" onClick={() => setStep((value) => value - 1)}>Back</button> : null}
        {step < 3 ? <button type="button" className="btn" onClick={() => setStep((value) => value + 1)}>Next</button> : (
          <button
            type="button"
            className="btn"
            onClick={() => {
              void createKey({ kind, email, contactId, child, scope, petIds, locationId, openEnded: kind === "family" ? true : openEnded, endAt, scopes }).then((result) => {
                setMessage(result.ok ? "" : result.message);
                if (result.ok) {
                  onSent();
                  onClose();
                }
              });
            }}
          >
            Send key
          </button>
        )}
      </p>
      {message ? <p>{message}</p> : null}
      <p className="mb-0 text-sm text-muted">Buying another key is done in the My Farm Family mobile app. This uses a key the account already has.</p>
    </FormPopup>
  );
}
