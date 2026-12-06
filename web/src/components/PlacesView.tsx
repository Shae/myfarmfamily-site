"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { Switch } from "@/components/Switch";
import { TextField } from "@/components/TextField";
import { sessionReady } from "@/lib/auth-ready";
import { loadAreas, loadKeys, loadLocations, loadPlacePeople, textOf } from "@/lib/farm-records";
import { loadPets, loadSessionUserId } from "@/lib/queries";
import {
  AREA_TYPES,
  PLACE_KINDS,
  PLACE_ZONES,
  areaDepth,
  areaIcon,
  canParent,
  emptyPlace,
  hoursText,
  listText,
  type PlaceDraft,
  type PlacePerson,
} from "@/lib/place-records";
import { areaDeleteCopy, placeDeleteCopy } from "@/lib/delete-copy";
import { readPreview, withPreview } from "@/lib/preview";
import { archiveArea, archivePlace, deleteArea, deletePlace, moveAreaPets, saveAreaRecord, savePlaceDraft } from "@/lib/writes";

type AreaRow = {
  id: string;
  name: string;
  location_id: string | null;
  parent_id: string | null;
  type_id: string;
  icon: string;
  photo_path: string;
};

export function PlacesBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const ready = sessionReady(me.data, Boolean(readPreview()));
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations, enabled: ready });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas, enabled: ready });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets, enabled: ready });
  const keys = useQuery({ queryKey: ["keys"], queryFn: loadKeys, enabled: ready });
  const placeId = params.get("place") ?? "";
  const people = useQuery({
    queryKey: ["location-people", placeId],
    queryFn: () => loadPlacePeople(placeId),
    enabled: ready && Boolean(placeId),
  });
  const areaId = params.get("area") ?? "";
  const edit = params.get("edit") ?? "";
  const [draft, setDraft] = useState<PlaceDraft | null>(null);
  const [areaDraft, setAreaDraft] = useState<AreaForm | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [message, setMessage] = useState("");
  const [movePet, setMovePet] = useState("");

  const rows = places.data?.rows ?? [];
  const areaRows = useMemo(() => (areas.data?.rows ?? []).map(asArea), [areas.data]);
  const place = rows.find((row) => String(row.id) === placeId) ?? null;
  const area = areaRows.find((row) => row.id === areaId) ?? null;

  function go(query: string) {
    router.push(withPreview(`/app/section/places/${query ? `?${query}` : ""}`));
  }

  function refresh() {
    void client.invalidateQueries({ queryKey: ["locations"] });
    void client.invalidateQueries({ queryKey: ["areas"] });
    void client.invalidateQueries({ queryKey: ["pets"] });
  }

  const showPlaceForm = draft !== null || edit === "place";
  const placeForm = draft ?? (edit === "place" ? draftFrom(place) : null);
  const showAreaForm = areaDraft !== null || edit === "area";
  const areaForm = areaDraft ?? (edit === "area" ? areaFormFrom(area, placeId) : null);

  return (
    <div>
      <QueryState query={{ ...places, isLoading: !ready || places.isLoading }} label="places" />
      {places.data?.error ? <p className="card">{places.data.error}</p> : null}
      {!placeId ? (
        <div data-place-list="true">
          {places.data && !places.data.error && rows.length === 0 ? <p className="card">No Places yet.</p> : null}
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((row) => (
              <button key={String(row.id)} type="button" className="card text-left" onClick={() => go(`place=${row.id}`)}>
                <h2 className="serif mt-0 text-2xl">{textOf(row, ["display_name", "name"], "Place")}</h2>
                <p className="m-0 text-sm text-muted">{textOf(row, ["kind", "primary_type"]) || "Place"}</p>
              </button>
            ))}
          </div>
          <button type="button" className="btn mt-4" onClick={() => setDraft(emptyPlace())}>Add a Place</button>
        </div>
      ) : null}

      {place && !area ? (
        <PlaceDetail
          place={place}
          areas={areaRows.filter((row) => row.location_id === place.id)}
          people={people.data?.rows ?? []}
          keyCount={(keys.data?.rows ?? []).filter((row) => String(row.location_id ?? "") === place.id && String(row.status ?? "active") === "active").length}
          onArea={(id) => go(`place=${place.id}&area=${id}`)}
          onEdit={() => setDraft(draftFrom(place))}
          onAddArea={() => setAreaDraft({ id: "", locationId: String(place.id), name: "", typeId: "area_barn", parentId: "" })}
          onArchive={() => setConfirm({ kind: "archive-place", id: String(place.id), title: "Archive this Place?" })}
          onDelete={() => setConfirm({ kind: "delete-place", id: String(place.id), title: "Delete this Place?" })}
          onBack={() => go("")}
        />
      ) : null}

      {place && area ? (
        <AreaDetail
          area={area}
          pets={(pets.data ?? []).filter((pet) => pet.area_id === area.id).map((pet) => ({ id: pet.id, name: pet.name }))}
          others={(pets.data ?? []).filter((pet) => pet.area_id !== area.id && !pet.archived).map((pet) => ({ id: pet.id, name: pet.name }))}
          movePet={movePet}
          onMovePet={setMovePet}
          onMove={() => {
            void moveAreaPets([movePet], area.id).then((result) => {
              setMessage(result.ok ? "Pet moved." : result.message);
              if (result.ok) {
                setMovePet("");
                refresh();
              }
            });
          }}
          onEdit={() => setAreaDraft(areaFormFrom(area, String(place.id)))}
          onArchive={() => setConfirm({ kind: "archive-area", id: area.id, title: "Archive this Area?" })}
          onDelete={() => setConfirm({ kind: "delete-area", id: area.id, title: "Delete this Area?" })}
          onBack={() => go(`place=${place.id}`)}
        />
      ) : null}
      {placeId && !place && places.data && !places.data.error ? <p className="card">That Place isn't on this list.</p> : null}
      {message ? <p>{message}</p> : null}
      <p className="text-sm text-muted">Areas nest up to four levels.</p>

      {showPlaceForm && placeForm ? (
        <PlaceForm
          draft={placeForm}
          onChange={setDraft}
          onClose={() => {
            setDraft(null);
            if (edit) go(placeId ? `place=${placeId}` : "");
          }}
          onSaved={() => {
            setDraft(null);
            setMessage("Place saved.");
            refresh();
            if (edit) go(placeId ? `place=${placeId}` : "");
          }}
        />
      ) : null}
      {showAreaForm && areaForm ? (
        <AreaForm
          draft={areaForm}
          areas={areaRows.filter((row) => row.location_id === areaForm.locationId)}
          onChange={setAreaDraft}
          onClose={() => setAreaDraft(null)}
          onSaved={() => {
            setAreaDraft(null);
            setMessage("Area saved.");
            refresh();
          }}
        />
      ) : null}
      {confirm && (confirm.kind === "delete-place" || confirm.kind === "delete-area") ? (
        <ConfirmDelete
          title={deleteCopy(confirm, rows, areaRows).title}
          message={deleteCopy(confirm, rows, areaRows).message}
          onClose={() => setConfirm(null)}
          onConfirm={() => {
            const run = confirm.kind === "delete-place" ? deletePlace(confirm.id) : deleteArea(confirm.id);
            void run.then((result) => {
              setMessage(result.ok ? "Saved." : result.message);
              setConfirm(null);
              if (result.ok) {
                refresh();
                if (confirm.kind === "delete-place") go("");
                else if (place) go(`place=${place.id}`);
              }
            });
          }}
        />
      ) : null}
      {confirm && (confirm.kind === "archive-place" || confirm.kind === "archive-area") ? (
        <FormPopup title={confirm.title} onClose={() => setConfirm(null)}>
          <p>It leaves the list.</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const run = confirm.kind === "archive-place" ? archivePlace(confirm.id) : archiveArea(confirm.id);
              void run.then((result) => {
                setMessage(result.ok ? "Saved." : result.message);
                setConfirm(null);
                if (result.ok) {
                  refresh();
                  if (confirm.kind === "archive-place") go("");
                  else if (place) go(`place=${place.id}`);
                }
              });
            }}
          >
            Archive
          </button>
        </FormPopup>
      ) : null}
    </div>
  );
}

function PlaceDetail({
  place,
  areas,
  people,
  keyCount,
  onArea,
  onEdit,
  onAddArea,
  onArchive,
  onDelete,
  onBack,
}: {
  place: Record<string, unknown>;
  areas: AreaRow[];
  people: PlacePerson[];
  keyCount: number;
  onArea: (id: string) => void;
  onEdit: () => void;
  onAddArea: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onBack: () => void;
}) {
  const address = [textOf(place, ["formatted_address"]), textOf(place, ["city"]), textOf(place, ["region"]), textOf(place, ["postal"]), textOf(place, ["country"])].filter(Boolean).join(", ");
  const mailing = textOf(place, ["mailing_address1"]) || (place.mailing_same_as_physical === false ? "" : address);
  const hours = hoursText(place.opening_hours);
  const photo = textOf(place, ["photo_path"]);
  const map = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";
  return (
    <div data-place-detail="true" className="grid gap-4 lg:grid-cols-2">
      <section className="card">
        <button type="button" className="btn mb-3" onClick={onBack}>Places</button>
        <Cover photo={photo} />
        <h2 className="serif mt-3 text-2xl">{textOf(place, ["display_name", "name"], "Place")}</h2>
        <Fields
          rows={[
            ["Name", textOf(place, ["name"])],
            ["Legal name", textOf(place, ["legal_name"])],
            ["Kind", kindLabel(textOf(place, ["primary_type", "kind"]))],
            ["Address", address],
            ["Mailing", mailing],
            ["Hours", hours.hours],
            ["Holidays", hours.holidays],
            ["Time zone", textOf(place, ["timezone"])],
            ["Keys", String(keyCount)],
            ["Phones", listText(place.phones) || textOf(place, ["international_phone"])],
            ["Emails", listText(place.emails) || textOf(place, ["email"])],
            ["Website", textOf(place, ["website"])],
            ["Writeup", textOf(place, ["editorial_summary"])],
            ["Gate notes", textOf(place, ["gate_notes"])],
            ["Emergency", [textOf(place, ["emergency_contact_name"]), textOf(place, ["emergency_contact_phone"])].filter(Boolean).join(" · ")],
          ]}
        />
        {map ? <p><a href={map}>Map</a></p> : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={onEdit}>Edit</button>
          <button type="button" className="btn ghost" onClick={onArchive}>Archive</button>
          <button type="button" className="btn danger" onClick={onDelete}>Delete</button>
        </div>
      </section>
      <section className="card">
        <h2 className="mt-0 text-lg">Areas</h2>
        <AreaTree areas={areas} parent={null} depth={0} onOpen={onArea} />
        <button type="button" className="btn mt-3" onClick={onAddArea}>Add an Area</button>
        <h2 className="text-lg">Members</h2>
        {people.filter((person) => !person.owner).length === 0 ? <p className="text-sm text-muted">No one else has this Place.</p> : null}
        <ul className="m-0 list-none p-0">
          {people.map((person) => (
            <li key={person.userId || person.name} className="account-row">
              <span>{person.name}</span>
              <span className="text-sm text-muted">{person.role}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">A share is a role on this Place. It is not every record.</p>
      </section>
    </div>
  );
}

function AreaDetail({
  area,
  pets,
  others,
  movePet,
  onMovePet,
  onMove,
  onEdit,
  onArchive,
  onDelete,
  onBack,
}: {
  area: AreaRow;
  pets: { id: string; name: string }[];
  others: { id: string; name: string }[];
  movePet: string;
  onMovePet: (id: string) => void;
  onMove: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onBack: () => void;
}) {
  return (
    <div data-area-detail="true" className="grid gap-4 lg:grid-cols-2">
      <section className="card">
        <button type="button" className="btn mb-3" onClick={onBack}>Place</button>
        <Cover photo={area.photo_path} />
        <h2 className="serif mt-3 inline-flex items-center gap-2 text-2xl">
          <FarmIcon name={areaIcon(area.type_id, area.icon)} size={28} />
          {area.name}
        </h2>
        <Fields rows={[["Type", areaLabel(area.type_id)]]} />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={onEdit}>Edit</button>
          <button type="button" className="btn ghost" onClick={onArchive}>Archive</button>
          <button type="button" className="btn danger" onClick={onDelete}>Delete</button>
        </div>
      </section>
      <section className="card">
        <h2 className="mt-0 text-lg">Pets in this Area</h2>
        {pets.length === 0 ? <p className="text-sm text-muted">No pets here.</p> : null}
        <ul className="m-0 list-none p-0">
          {pets.map((pet) => (
            <li key={pet.id}><Link href={withPreview(`/app/animals/${pet.id}/`)}>{pet.name}</Link></li>
          ))}
        </ul>
        <SelectField label="Move a pet here" value={movePet} onChange={onMovePet} options={[{ value: "", label: "Choose a pet" }, ...others.map((pet) => ({ value: pet.id, label: pet.name }))]} />
        <button type="button" className="btn mt-2" onClick={onMove}>Move</button>
      </section>
    </div>
  );
}

function AreaTree({ areas, parent, depth, onOpen }: { areas: AreaRow[]; parent: string | null; depth: number; onOpen: (id: string) => void }) {
  if (depth > 3) return null;
  const rows = areas.filter((area) => (area.parent_id ?? null) === parent);
  if (rows.length === 0) return parent === null ? <p className="text-sm text-muted">No Areas yet.</p> : null;
  return (
    <ul className={depth === 0 ? "m-0 list-none p-0" : "nest-list list-none"}>
      {rows.map((area) => (
        <li key={area.id} id={`area-${area.id}`}>
          <button type="button" className="inline-flex items-center gap-2" onClick={() => onOpen(area.id)}>
            <FarmIcon name={areaIcon(area.type_id, area.icon)} size={28} />
            {area.name}
          </button>
          <AreaTree areas={areas} parent={area.id} depth={depth + 1} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

export function PlaceForm({ draft, onChange, onClose, onSaved }: { draft: PlaceDraft; onChange: (next: PlaceDraft) => void; onClose: () => void; onSaved: () => void }) {
  const [message, setMessage] = useState("");
  const zones = draft.timezone && !PLACE_ZONES.includes(draft.timezone) ? [draft.timezone, ...PLACE_ZONES] : PLACE_ZONES;
  function set<K extends keyof PlaceDraft>(key: K, value: PlaceDraft[K]) {
    onChange({ ...draft, [key]: value });
  }
  return (
    <FormPopup title={draft.id ? "Edit Place" : "Add a Place"} onClose={onClose}>
      <form
        data-place-form="true"
        onSubmit={(event) => {
          event.preventDefault();
          void savePlaceDraft(draft).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) onSaved();
          });
        }}
      >
        <TextField label="Name" value={draft.name} onChange={(value) => set("name", value)} />
        <TextField label="Legal name" value={draft.legalName} onChange={(value) => set("legalName", value)} />
        <TextField label="Display name" value={draft.displayName} onChange={(value) => set("displayName", value)} />
        <SelectField label="Kind" value={draft.kind} onChange={(value) => set("kind", value)} options={PLACE_KINDS} />
        {draft.kind === "other" ? <TextField label="Custom kind" value={draft.customKind} onChange={(value) => set("customKind", value)} /> : null}
        <TextField label="Address" value={draft.address1} onChange={(value) => set("address1", value)} />
        <TextField label="Address line 2" value={draft.address2} onChange={(value) => set("address2", value)} />
        <TextField label="City" value={draft.city} onChange={(value) => set("city", value)} />
        <TextField label="Region" value={draft.region} onChange={(value) => set("region", value)} />
        <TextField label="Postal code" value={draft.postal} onChange={(value) => set("postal", value)} />
        <TextField label="Country" value={draft.country} onChange={(value) => set("country", value)} />
        <Switch label="Mailing address is the same" checked={draft.mailingSame} onChange={(value) => set("mailingSame", value)} />
        {draft.mailingSame ? null : (
          <>
            <TextField label="Mailing address" value={draft.mailingAddress1} onChange={(value) => set("mailingAddress1", value)} />
            <TextField label="Mailing city" value={draft.mailingCity} onChange={(value) => set("mailingCity", value)} />
            <TextField label="Mailing region" value={draft.mailingRegion} onChange={(value) => set("mailingRegion", value)} />
            <TextField label="Mailing postal code" value={draft.mailingPostal} onChange={(value) => set("mailingPostal", value)} />
            <TextField label="Mailing country" value={draft.mailingCountry} onChange={(value) => set("mailingCountry", value)} />
          </>
        )}
        <TextField label="Hours" value={draft.hours} onChange={(value) => set("hours", value)} />
        <TextField label="Holidays" value={draft.holidays} onChange={(value) => set("holidays", value)} />
        <SelectField label="Time zone" value={draft.timezone} onChange={(value) => set("timezone", value)} options={[{ value: "", label: "Time zone" }, ...zones.map((zone) => ({ value: zone, label: zone }))]} />
        <TextField label="Phone" value={draft.phone} onChange={(value) => set("phone", value)} />
        <TextField label="Email" value={draft.email} onChange={(value) => set("email", value)} type="email" />
        <TextField label="Website" value={draft.website} onChange={(value) => set("website", value)} />
        <TextField label="Writeup" value={draft.writeup} onChange={(value) => set("writeup", value)} multiline />
        <TextField label="Gate notes" value={draft.gateNotes} onChange={(value) => set("gateNotes", value)} multiline />
        <TextField label="Emergency name" value={draft.emergencyName} onChange={(value) => set("emergencyName", value)} />
        <TextField label="Emergency phone" value={draft.emergencyPhone} onChange={(value) => set("emergencyPhone", value)} />
        <button type="submit" className="btn mt-3">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

type AreaForm = { id: string; locationId: string; name: string; typeId: string; parentId: string };

function AreaForm({
  draft,
  areas,
  onChange,
  onClose,
  onSaved,
}: {
  draft: AreaForm;
  areas: AreaRow[];
  onChange: (next: AreaForm) => void;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [message, setMessage] = useState("");
  const parents = areas.filter((row) => row.id !== draft.id && canParent(areaDepth(row.id, (id) => areas.find((item) => item.id === id)?.parent_id ?? null)));
  const type = AREA_TYPES.find((row) => row.value === draft.typeId);
  return (
    <FormPopup title={draft.id ? "Edit Area" : "Add an Area"} onClose={onClose}>
      <form
        data-area-form="true"
        onSubmit={(event) => {
          event.preventDefault();
          void saveAreaRecord({
            id: draft.id || undefined,
            locationId: draft.locationId,
            name: draft.name,
            typeId: draft.typeId,
            icon: type?.icon ?? "",
            parentId: draft.parentId || null,
          }).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) onSaved();
          });
        }}
      >
        <TextField label="Name" value={draft.name} onChange={(value) => onChange({ ...draft, name: value })} />
        <SelectField label="Type" value={draft.typeId} onChange={(value) => onChange({ ...draft, typeId: value })} options={AREA_TYPES.map((row) => ({ value: row.value, label: row.label }))} />
        <p className="inline-flex items-center gap-2 text-sm"><FarmIcon name={areaIcon(draft.typeId, type?.icon ?? "")} size={28} />{type?.label ?? "Area"}</p>
        <SelectField label="Parent" value={draft.parentId} onChange={(value) => onChange({ ...draft, parentId: value })} options={[{ value: "", label: "No parent" }, ...parents.map((row) => ({ value: row.id, label: row.name }))]} />
        <button type="submit" className="btn mt-3">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function Cover({ photo }: { photo: string }) {
  return (
    <div className="overflow-hidden rounded-lg bg-[var(--mff-track)]" style={{ minHeight: 120 }}>
      {photo.startsWith("http") ? <img src={photo} alt="" className="block w-full" /> : <p className="m-0 p-4 text-sm text-muted">Cover photo</p>}
    </div>
  );
}

function Fields({ rows }: { rows: [string, string][] }) {
  const shown = rows.filter(([, value]) => value.trim());
  if (shown.length === 0) return null;
  return (
    <dl className="field-list">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function asArea(row: Record<string, unknown>): AreaRow {
  return {
    id: String(row.id ?? ""),
    name: textOf(row, ["name"]),
    location_id: row.location_id ? String(row.location_id) : null,
    parent_id: row.parent_id ? String(row.parent_id) : null,
    type_id: textOf(row, ["type_id"]),
    icon: textOf(row, ["icon"]),
    photo_path: textOf(row, ["photo_path"]),
  };
}

function draftFrom(place: Record<string, unknown> | null): PlaceDraft {
  const base = emptyPlace(place ? textOf(place, ["name"]) : "");
  if (!place) return base;
  const hours = hoursText(place.opening_hours);
  const kind = textOf(place, ["kind"]) || "home";
  const known = PLACE_KINDS.some((row) => row.value === kind);
  return {
    ...base,
    id: String(place.id ?? ""),
    legalName: textOf(place, ["legal_name"]),
    displayName: textOf(place, ["display_name"]),
    kind: known ? kind : "other",
    customKind: known ? "" : textOf(place, ["primary_type", "kind"]),
    address1: textOf(place, ["address1", "formatted_address"]),
    address2: textOf(place, ["address2"]),
    city: textOf(place, ["city"]),
    region: textOf(place, ["region"]),
    postal: textOf(place, ["postal"]),
    country: textOf(place, ["country"]),
    mailingSame: place.mailing_same_as_physical !== false,
    mailingAddress1: textOf(place, ["mailing_address1"]),
    mailingCity: textOf(place, ["mailing_city"]),
    mailingRegion: textOf(place, ["mailing_region"]),
    mailingPostal: textOf(place, ["mailing_postal"]),
    mailingCountry: textOf(place, ["mailing_country"]),
    phone: listText(place.phones) || textOf(place, ["international_phone"]),
    email: listText(place.emails) || textOf(place, ["email"]),
    website: textOf(place, ["website"]),
    timezone: textOf(place, ["timezone"]),
    hours: hours.hours,
    holidays: hours.holidays,
    writeup: textOf(place, ["editorial_summary"]),
    gateNotes: textOf(place, ["gate_notes"]),
    emergencyName: textOf(place, ["emergency_contact_name"]),
    emergencyPhone: textOf(place, ["emergency_contact_phone"]),
  };
}

function areaFormFrom(area: AreaRow | null, locationId: string): AreaForm {
  if (!area) return { id: "", locationId, name: "", typeId: "area_barn", parentId: "" };
  return { id: area.id, locationId: area.location_id ?? locationId, name: area.name, typeId: area.type_id || "area_barn", parentId: area.parent_id ?? "" };
}

function areaLabel(typeId: string): string {
  return AREA_TYPES.find((row) => row.value === typeId)?.label ?? typeId;
}

function kindLabel(kind: string): string {
  return PLACE_KINDS.find((row) => row.value === kind)?.label ?? kind;
}

type Confirm = { kind: "archive-place" | "delete-place" | "archive-area" | "delete-area"; id: string; title: string };

function deleteCopy(confirm: Confirm, places: Record<string, unknown>[], areas: AreaRow[]): { title: string; message: string } {
  if (confirm.kind === "delete-area") {
    const area = areas.find((row) => row.id === confirm.id);
    const hasSubAreas = areas.some((row) => row.parent_id === confirm.id);
    return areaDeleteCopy(area?.name ?? "", hasSubAreas);
  }
  const place = places.find((row) => String(row.id) === confirm.id);
  return placeDeleteCopy(textOf(place ?? {}, ["display_name", "name"], "Place"));
}
