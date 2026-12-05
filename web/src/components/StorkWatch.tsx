"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { breedingCardRows, loadBreedingNotes, loadBreedings, loadPregChecks, textOf } from "@/lib/farm-records";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { readPreview } from "@/lib/preview";
import { loadKeysMine, loadPets, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import {
  BREEDING_METHODS,
  CHECK_METHODS,
  CHECK_RESULTS,
  breedingWriteAllowed,
  dateOnly,
  femaleEligible,
  storkBredLine,
  storkDueLine,
  storkPill,
  storkSireLine,
  todayIso,
} from "@/lib/stork";
import { setActingKey } from "@/lib/supabase";
import {
  closeBreeding,
  insertBreeding,
  reopenBreeding,
  saveBreeding,
  saveBreedingAppointment,
  saveBreedingNote,
  savePregCheck,
} from "@/lib/writes";

export function StorkWatch() {
  const query = useQuery({ queryKey: ["breedings"], queryFn: loadBreedings });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const client = useQueryClient();
  const canWrite = useBreedingWrite();
  const [openId, setOpenId] = useState("");
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const cards = breedingCardRows(query.data?.rows ?? [], new Date());
  const open = (query.data?.rows ?? []).find((row) => String(row.id) === openId);
  const females = (pets.data ?? []).filter((pet) => femaleEligible(pet));
  const males = (pets.data ?? []).filter((pet) => String(pet.sex ?? "").toLowerCase() === "male" && !pet.deceased && !pet.archived);

  function saved(text: string) {
    setMessage(text);
    void client.invalidateQueries({ queryKey: ["breedings"] });
    void client.invalidateQueries({ queryKey: ["preg-checks"] });
    void client.invalidateQueries({ queryKey: ["breeding-notes"] });
    void client.invalidateQueries({ queryKey: ["dashboard"] });
  }

  return (
    <div data-screen="stork-watch">
      <h1 className="mt-0 text-3xl font-bold">Stork Watch</h1>
      <QueryState query={query} label="breedings" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {query.data && !query.data.error && cards.length === 0 ? (
        <div className="mff-empty card">
          <FarmIcon name="stork" size={52} />
          <p>No females bred right now.</p>
        </div>
      ) : null}
      <ul className="grid gap-3 p-0">
        {cards.map((card) => {
          const row = (query.data?.rows ?? []).find((item) => String(item.id) === card.id);
          return (
            <li key={card.id} className="card list-none">
              <button type="button" className="w-full text-left" onClick={() => setOpenId(card.id)}>
                <span className={`stork-kind stork-kind-${card.kind}`}>{row ? storkPill(row, new Date()) : card.kind}</span>
                <strong className="mt-2 block text-lg">{card.name || "Breeding"}</strong>
                <span className="block text-sm text-muted">{card.line}</span>
                {row ? <span className="block text-sm text-muted">{[storkBredLine(row), storkSireLine(row)].filter(Boolean).join(" · ")}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {canWrite ? (
        <p>
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            Add or log for her
          </button>
        </p>
      ) : null}
      {message ? <p>{message}</p> : null}
      {open ? (
        <StorkDetail
          row={open}
          history={(query.data?.rows ?? []).filter((item) => String(item.female_pet_id ?? "") === String(open.female_pet_id ?? "") && String(item.id) !== String(open.id))}
          canWrite={canWrite}
          females={females}
          males={males}
          onClose={() => setOpenId("")}
          onSaved={saved}
        />
      ) : null}
      {adding ? (
        <BreedingForm
          females={females}
          males={males}
          onClose={() => setAdding(false)}
          onSaved={(text) => {
            setAdding(false);
            saved(text);
          }}
        />
      ) : null}
    </div>
  );
}

function useBreedingWrite(): boolean {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  const keys = useQuery({ queryKey: ["keys-mine"], queryFn: loadKeysMine });
  const [contractId, setContractId] = useState("");
  useEffect(() => {
    if (!me.data || !keys.data) return;
    const last = window.localStorage.getItem(pickStorageKey(me.data)) ?? "";
    const owner = window.localStorage.getItem(ownerStorageKey(me.data)) ?? "";
    const result = applySelection(keys.data, last, owner);
    setContractId(result.contractId);
    setActingKey(result.contractId);
  }, [me.data, keys.data]);
  const key = keys.data ? byContract(keys.data, contractId) : null;
  return breedingWriteAllowed({
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key,
  });
}

function StorkDetail({
  row,
  history,
  canWrite,
  females,
  males,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  history: Record<string, unknown>[];
  canWrite: boolean;
  females: { id: string; name: string }[];
  males: { id: string; name: string }[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const id = String(row.id);
  const checks = useQuery({ queryKey: ["preg-checks", id], queryFn: () => loadPregChecks(id), enabled: Boolean(id) });
  const notes = useQuery({ queryKey: ["breeding-notes", id], queryFn: () => loadBreedingNotes(id), enabled: Boolean(id) });
  const [sheet, setSheet] = useState<"edit" | "check" | "note" | "appt" | "close" | "">("");
  const name = textOf(row, ["female_name"], "Breeding");
  const pill = storkPill(row, new Date());
  return (
    <FormPopup title={name} onClose={onClose}>
      {!canWrite ? <p>You can see this pregnancy but not change it.</p> : null}
      <p>
        <span className={`stork-kind stork-kind-${pill.replace(/\s+/g, "-").toLowerCase()}`}>{pill}</span>
      </p>
      <p>{storkDueLine(row)}</p>
      <p className="text-sm text-muted">{[storkBredLine(row), storkSireLine(row)].filter(Boolean).join(" · ")}</p>
      {textOf(row, ["batch_label"]) ? <p className="text-sm text-muted">Group: {textOf(row, ["batch_label"])}</p> : null}
      {canWrite ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => setSheet("check")}>Preg check</button>
          <button type="button" className="btn" onClick={() => setSheet("appt")}>Add appointment</button>
          <button type="button" className="btn" onClick={() => setSheet("note")}>Add note</button>
          <button type="button" className="btn" onClick={() => setSheet("edit")}>Edit breeding</button>
          {textOf(row, ["closed_on"]) ? (
            <button type="button" className="btn alt" onClick={() => void reopenBreeding(id).then((result) => onSaved(result.ok ? "Saved" : result.message))}>
              Undo close
            </button>
          ) : (
            <button type="button" className="btn alt" onClick={() => setSheet("close")}>
              Close pregnancy
            </button>
          )}
        </div>
      ) : null}
      <h3>Pregnancy checks</h3>
      {(checks.data?.rows ?? []).length === 0 ? <p className="text-sm text-muted">No pregnancy checks yet.</p> : null}
      {(checks.data?.rows ?? []).map((check) => (
        <p key={String(check.id)} className="text-sm">
          {textOf(check, ["checked_on"])} · {labelOf(CHECK_METHODS, textOf(check, ["method"]))} · {labelOf(CHECK_RESULTS, textOf(check, ["result"]))}
        </p>
      ))}
      <h3>Appointments</h3>
      <p className="text-sm text-muted">No appointments yet.</p>
      <h3>Notes</h3>
      {(notes.data?.rows ?? []).length === 0 ? <p className="text-sm text-muted">No notes for this pregnancy yet.</p> : null}
      {(notes.data?.rows ?? []).map((note) => (
        <p key={String(note.id)}>{textOf(note, ["body"])}</p>
      ))}
      <h3>Breeding History</h3>
      {history.length === 0 ? <p className="text-sm text-muted">None yet</p> : null}
      {history.map((item) => (
        <p key={String(item.id)} className="text-sm">
          {textOf(item, ["status"])} · {dateOnly(item.bred_start) || dateOnly(item.due_start) || "—"}
        </p>
      ))}
      {sheet === "edit" ? (
        <BreedingForm
          females={females}
          males={males}
          initial={row}
          nested
          onClose={() => setSheet("")}
          onSaved={(text) => {
            setSheet("");
            onSaved(text);
          }}
        />
      ) : null}
      {sheet === "check" ? <CheckForm nested row={row} onClose={() => setSheet("")} onSaved={(text) => { setSheet(""); onSaved(text); }} /> : null}
      {sheet === "note" ? <NoteForm nested breedingId={id} onClose={() => setSheet("")} onSaved={(text) => { setSheet(""); onSaved(text); }} /> : null}
      {sheet === "appt" ? <ApptForm nested row={row} onClose={() => setSheet("")} onSaved={(text) => { setSheet(""); onSaved(text); }} /> : null}
      {sheet === "close" ? (
        <FormPopup title="Close this pregnancy?" front onClose={() => setSheet("")}>
          <p>It leaves Stork Watch and the Breeding card. The breeding stays in her history.</p>
          <button
            type="button"
            className="btn"
            onClick={() =>
              void closeBreeding(id, todayIso()).then((result) => {
                setSheet("");
                onSaved(result.ok ? "Pregnancy closed" : result.message);
              })
            }
          >
            Close pregnancy
          </button>
        </FormPopup>
      ) : null}
    </FormPopup>
  );
}

function BreedingForm({
  females,
  males,
  initial,
  nested,
  onClose,
  onSaved,
}: {
  females: { id: string; name: string }[];
  males: { id: string; name: string }[];
  initial?: Record<string, unknown>;
  nested?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [femaleId, setFemaleId] = useState(textOf(initial ?? {}, ["female_pet_id"]));
  const [sireId, setSireId] = useState(textOf(initial ?? {}, ["sire_pet_id"]));
  const [sireName, setSireName] = useState(textOf(initial ?? {}, ["sire_name"]));
  const [method, setMethod] = useState(textOf(initial ?? {}, ["method"], "natural"));
  const [bredStart, setBredStart] = useState(dateOnly(initial?.bred_start) || todayIso());
  const [bredEnd, setBredEnd] = useState(dateOnly(initial?.bred_end));
  const [dueStart, setDueStart] = useState(dateOnly(initial?.due_start));
  const [dueEnd, setDueEnd] = useState(dateOnly(initial?.due_end));
  const [status, setStatus] = useState(textOf(initial ?? {}, ["status"], "possible"));
  const [notes, setNotes] = useState(textOf(initial ?? {}, ["notes"]));
  const [message, setMessage] = useState("");
  const femaleName = females.find((pet) => pet.id === femaleId)?.name ?? textOf(initial ?? {}, ["female_name"]);
  return (
    <FormPopup title={initial ? "Edit breeding" : "Log breeding"} front={nested} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const sire = males.find((pet) => pet.id === sireId);
          if (initial) {
            void saveBreeding(String(initial.id), {
              status,
              method,
              bred_start: bredStart,
              bred_end: bredEnd,
              due_start: dueStart,
              due_end: dueEnd,
              due_manual: Boolean(dueStart),
              sire_pet_id: sireId || null,
              sire_name: sire?.name ?? sireName,
              notes,
            }).then((result) => (result.ok ? onSaved("Saved") : setMessage(result.message)));
            return;
          }
          void insertBreeding({
            femalePetId: femaleId,
            femaleName,
            sirePetId: sireId,
            sireName: sire?.name ?? sireName,
            method,
            bredStart,
            bredEnd,
            dueStart,
            dueEnd,
            dueManual: Boolean(dueStart),
            notes,
          }).then((result) => (result.ok ? onSaved("Saved") : setMessage(result.message)));
        }}
      >
        <SelectField
          label="Dam"
          value={femaleId}
          onChange={setFemaleId}
          options={[{ value: "", label: "Choose the female" }, ...females.map((pet) => ({ value: pet.id, label: pet.name }))]}
        />
        <SelectField
          label="Sire"
          value={sireId}
          onChange={setSireId}
          options={[{ value: "", label: "Unknown" }, ...males.map((pet) => ({ value: pet.id, label: pet.name }))]}
        />
        {!sireId ? (
          <label className="mt-3 block">
            Sire name
            <input value={sireName} onChange={(event) => setSireName(event.target.value)} className="mff-input" />
          </label>
        ) : null}
        <SelectField label="Method" value={method} onChange={setMethod} options={[...BREEDING_METHODS]} />
        {initial ? (
          <SelectField
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "possible", label: "Possible" },
              { value: "confirmed", label: "Confirmed" },
              { value: "lost", label: "Lost" },
              { value: "delivered", label: "Delivered" },
            ]}
          />
        ) : null}
        <label className="mt-3 block">
          Bred date
          <input type="date" value={bredStart} onChange={(event) => setBredStart(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Exposed through (optional)
          <input type="date" value={bredEnd} onChange={(event) => setBredEnd(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Due start
          <input type="date" value={dueStart} onChange={(event) => setDueStart(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Due end
          <input type="date" value={dueEnd} onChange={(event) => setDueEnd(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Notes (optional)
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mff-input" />
        </label>
        <button type="submit" className="btn mt-3">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function CheckForm({
  row,
  nested,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  nested?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [checkedOn, setCheckedOn] = useState(todayIso());
  const [method, setMethod] = useState("ultrasound");
  const [result, setResult] = useState("pregnant");
  const [days, setDays] = useState("");
  const [seen, setSeen] = useState("");
  const [vet, setVet] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Pregnancy check" front={nested} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void savePregCheck({
            breedingId: String(row.id),
            petId: textOf(row, ["female_pet_id"]) || undefined,
            checkedOn,
            method,
            result,
            daysPregnant: Number(days) || undefined,
            countSeen: Number(seen) || undefined,
            vet,
            notes,
          }).then((saved) => {
            if (!saved.ok) {
              setMessage(saved.message);
              return;
            }
            if (result === "pregnant") {
              void saveBreeding(String(row.id), { status: "confirmed", confirmed_on: checkedOn }).then(() => onSaved("Check saved"));
              return;
            }
            if (result === "open") {
              void saveBreeding(String(row.id), { took: "no" }).then(() => onSaved("Check saved"));
              return;
            }
            onSaved("Check saved");
          });
        }}
      >
        <label className="mt-3 block">
          Checked on
          <input type="date" value={checkedOn} onChange={(event) => setCheckedOn(event.target.value)} className="mff-input" />
        </label>
        <SelectField label="How was she checked?" value={method} onChange={setMethod} options={[...CHECK_METHODS]} />
        <SelectField label="Result" value={result} onChange={setResult} options={[...CHECK_RESULTS]} />
        <label className="mt-3 block">
          Days pregnant
          <input value={days} onChange={(event) => setDays(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Babies seen (optional)
          <input value={seen} onChange={(event) => setSeen(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Vet (optional)
          <input value={vet} onChange={(event) => setVet(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Notes (optional)
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mff-input" />
        </label>
        <button type="submit" className="btn mt-3">Save check</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function NoteForm({ breedingId, nested, onClose, onSaved }: { breedingId: string; nested?: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Add note" front={nested} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveBreedingNote(breedingId, body).then((result) => (result.ok ? onSaved("Saved") : setMessage(result.message)));
        }}
      >
        <label className="mt-3 block">
          Note
          <textarea value={body} onChange={(event) => setBody(event.target.value)} className="mff-input" />
        </label>
        <button type="submit" className="btn mt-3">Save note</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ApptForm({
  row,
  nested,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  nested?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [kind, setKind] = useState("Ultrasound");
  const [name, setName] = useState("");
  const [when, setWhen] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Add appointment" front={nested} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const summary = name.trim() || kind;
          const startsAt = when ? new Date(when).toISOString() : "";
          void saveBreedingAppointment({
            breedingId: String(row.id),
            femalePetId: textOf(row, ["female_pet_id"]) || undefined,
            summary: `${summary}: ${textOf(row, ["female_name"])}`.trim(),
            startsAt,
            allDay: !when.includes("T"),
          }).then((result) => (result.ok ? onSaved("Saved") : setMessage(result.message)));
        }}
      >
        <SelectField
          label="What is it?"
          value={kind}
          onChange={setKind}
          options={[
            { value: "Ultrasound", label: "Ultrasound" },
            { value: "Pregnancy check", label: "Pregnancy check" },
            { value: "Vet visit", label: "Vet visit" },
            { value: "Other", label: "Other" },
          ]}
        />
        <label className="mt-3 block">
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Date
          <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="mff-input" />
        </label>
        <button type="submit" className="btn mt-3">Save appointment</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function labelOf(options: readonly { value: string; label: string }[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value;
}
