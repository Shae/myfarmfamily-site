"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { loadContacts, loadLocations, textOf } from "@/lib/farm-records";
import { createKey, endKey, keyKindLabel, loadKeyBoard, type KeyKind } from "@/lib/keys";
import { loadPets } from "@/lib/queries";
import { titleCaseToken } from "@/lib/format";

const fieldClass = "mff-input";

export function KeysScreen() {
  const params = useSearchParams();
  const board = useQuery({ queryKey: ["key-board"], queryFn: loadKeyBoard });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: loadContacts });
  const client = useQueryClient();
  const [kind, setKind] = useState<KeyKind>(params.get("pets") ? "general" : "family");
  const [email, setEmail] = useState("");
  const [contactId, setContactId] = useState("");
  const [child, setChild] = useState(false);
  const [scope, setScope] = useState<"pets" | "location">(params.get("pets") ? "pets" : "pets");
  const [petIds, setPetIds] = useState<string[]>(() =>
    (params.get("pets") ?? "").split(",").map((id) => id.trim()).filter(Boolean),
  );
  const [locationId, setLocationId] = useState("");
  const [openEnded, setOpenEnded] = useState(true);
  const [endAt, setEndAt] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  const data = board.data;
  const live = (data?.seats ?? []).filter((seat) => ["pending", "active", "paused"].includes(seat.state));

  function togglePet(id: string) {
    setPetIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div data-screen="access">
      <h1 className="mt-0 text-3xl font-bold">Access</h1>
      <QueryState query={board} label="keys" />
      {data?.error ? <p className="card">{data.error}</p> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <article className="card">
          <h2 className="mt-0 text-lg">Family keys</h2>
          <p className="mb-0">{data ? `${data.familyReady} ready to give` : ""}</p>
          <p className="mb-0 text-sm text-muted">Covers the whole household. A child key can see the basics and log care.</p>
        </article>
        <article className="card">
          <h2 className="mt-0 text-lg">General keys</h2>
          <p className="mb-0">{data ? `${data.generalReady} ready to give` : ""}</p>
          <p className="mb-0 text-sm text-muted">Covers chosen animals or one Place. Starts open-ended.</p>
        </article>
      </div>

      <h2 className="serif text-2xl">Keys in use</h2>
      {data && !data.error && live.length === 0 ? <p className="card">No Family or General keys are out.</p> : null}
      <ul className="grid gap-3 p-0">
        {live.map((seat) => (
          <li key={seat.contractId || seat.id} className="card list-none">
            <strong>
              {keyKindLabel(seat.preset === "child" ? "child" : seat.kind)} key
            </strong>
            <div className="text-sm text-muted">
              {titleCaseToken(seat.state)}
              {seat.holder ? ` · ${seat.holder}` : ""}
            </div>
            {seat.contractId ? (
              <button
                type="button"
                className="btn mt-2"
                onClick={() => {
                  setMessage("");
                  void endKey(seat.contractId).then((result) => {
                    setMessage(result.ok ? "Key ended." : result.message);
                    if (result.ok) void client.invalidateQueries({ queryKey: ["key-board"] });
                  });
                }}
              >
                End key
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      <form
        className="card max-w-lg"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setMessage("");
          void createKey({ kind, email, contactId, child, scope, petIds, locationId, openEnded, endAt }).then((result) => {
            setPending(false);
            setMessage(result.ok ? "Key sent." : result.message);
            if (result.ok) {
              setEmail("");
              setContactId("");
              setPetIds([]);
              void client.invalidateQueries({ queryKey: ["key-board"] });
            }
          });
        }}
      >
        <h2 className="mt-0 text-lg">Give a key</h2>
        <SelectField
          label="Kind"
          value={kind}
          onChange={(value) => {
            setKind(value === "general" ? "general" : "family");
            setOpenEnded(true);
          }}
          options={[
            { value: "family", label: "Family" },
            { value: "general", label: "General" },
          ]}
        />
        <SelectField
          label="Contact"
          value={contactId}
          onChange={setContactId}
          options={[{ value: "", label: "Email instead" }, ...(contacts.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Contact") }))]}
        />
        {contactId ? null : (
          <label className="mt-2 block text-sm">
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="name@example.com" className={fieldClass} />
          </label>
        )}
        {kind === "family" ? (
          <label className="mt-3 block text-sm">
            <input type="checkbox" checked={child} onChange={(event) => setChild(event.target.checked)} /> Child key
          </label>
        ) : (
          <>
            <SelectField
              label="Covers"
              value={scope}
              onChange={(value) => setScope(value === "location" ? "location" : "pets")}
              options={[
                { value: "pets", label: "Animals" },
                { value: "location", label: "One Place" },
              ]}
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
                <legend className="text-sm">Animals</legend>
                {(pets.data ?? []).map((pet) => (
                  <label key={pet.id} className="mr-3 text-sm">
                    <input type="checkbox" checked={petIds.includes(pet.id)} onChange={() => togglePet(pet.id)} /> {pet.name}
                  </label>
                ))}
              </fieldset>
            )}
            <label className="mt-3 block text-sm">
              <input type="checkbox" checked={openEnded} onChange={(event) => setOpenEnded(event.target.checked)} /> Open-ended
            </label>
            {openEnded ? null : (
              <label className="mt-2 block text-sm">
                Ends
                <input type="date" value={endAt} onChange={(event) => setEndAt(event.target.value)} className={fieldClass} />
              </label>
            )}
          </>
        )}
        <button type="submit" className="btn mt-3" disabled={pending}>
          Send key
        </button>
        {message ? <p>{message}</p> : null}
        <p className="mb-0 text-sm text-muted">Buying another key stays on a phone. This uses a key the account already has.</p>
      </form>
    </div>
  );
}
