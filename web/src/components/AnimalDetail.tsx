"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CareCheckList } from "@/components/CareChecks";
import { DocumentOpen, DocumentUpload } from "@/components/DocumentUpload";
import { CardPhotoButton, PhotoUpload } from "@/components/PhotoUpload";
import { FarmIcon } from "@/components/FarmIcon";
import { QueryState } from "@/components/QueryState";
import { careLogsEnabled } from "@/lib/care-log";
import { loadBreedings, loadDocuments, loadGalleryPhotos, loadKeys, loadPetNotes, textOf } from "@/lib/farm-records";
import { keyKindLabel } from "@/lib/keys";
import { careFactEntries, clockLabel, formatDay, profileFieldEntries, titleCaseToken } from "@/lib/format";
import { loadCarePlans, loadHealth, loadLogs, loadPet, loadPlaceNames } from "@/lib/queries";
import { clampTimes } from "@/lib/today-board";
import { readPreview, withPreview } from "@/lib/preview";
import { repeatLabel } from "@/lib/recurrence";
import { readDb } from "@/lib/supabase";
import { zonedParts, zonedTimeToUtc } from "@/lib/time";
import { saveAnimal, saveHealthRecord, savePetNote } from "@/lib/writes";
import { starterTiles } from "@/lib/pet-board";
import { careLogDetail, careLogTitle } from "@/lib/log-line";

const SECTIONS = ["Today", "Health", "Weight", "Documents", "Meds", "Care", "Logs", "Notes", "Gallery", "Breeding", "Who has access", "Board"] as const;
type Section = (typeof SECTIONS)[number];

const BOARD = [
  ["Tank water", "The water rests level here. On a phone it sloshes when you tilt."],
  ["Egg nest", "The eggs rest. A tap still opens the cell."],
  ["Cat ball", "The ball rests. A click still pushes it."],
  ["Cow bell", "The bell hangs still. A click still pushes it."],
  ["Heat lamp", "The lamp hangs still. A tap still works."],
  ["Id tag", "The tag hangs still. A click still pushes it."],
  ["Horseshoe", "The shoe hangs still. A click still pushes it."],
  ["Squeak toy", "The toy rests. A tap still works."],
] as const;

export function AnimalDetail() {
  const [id, setId] = useState<string | null>(null);
  const [view, setView] = useState<"tiles" | "cards">("tiles");
  const [open, setOpen] = useState<string | null>(null);
  const [order, setOrder] = useState<Section[]>([...SECTIONS]);
  const [logOpen, setLogOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const match = window.location.pathname.match(/\/app\/animals\/([^/]+)/);
    const raw = match ? decodeURIComponent(match[1]) : "";
    setId(/^[0-9a-f-]{8,80}$/i.test(raw) ? raw : "");
    const query = new URLSearchParams(window.location.search);
    if (query.get("edit") === "1") setEditing(true);
    if (query.get("log") === "1") setLogOpen(true);
  }, []);
  const pet = useQuery({ queryKey: ["pet", id], queryFn: () => loadPet(id || ""), enabled: Boolean(id) });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames, enabled: Boolean(id) });
  const logs = useQuery({ queryKey: ["logs", id], queryFn: () => loadLogs(id || ""), enabled: Boolean(id) });
  const health = useQuery({ queryKey: ["health", id], queryFn: () => loadHealth(id || ""), enabled: Boolean(id) });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans, enabled: Boolean(id) });
  const docs = useQuery({ queryKey: ["docs", id], queryFn: () => loadDocuments(id || ""), enabled: Boolean(id) });
  const notes = useQuery({ queryKey: ["notes", id], queryFn: () => loadPetNotes(id || ""), enabled: Boolean(id) });
  const gallery = useQuery({ queryKey: ["gallery"], queryFn: loadGalleryPhotos, enabled: Boolean(id) });
  const breedings = useQuery({ queryKey: ["breedings"], queryFn: loadBreedings, enabled: Boolean(id) });
  const photo = useQuery({
    queryKey: ["photo", pet.data?.photo_thumb_path],
    queryFn: () => readDb().petPhotoUrl(pet.data?.photo_thumb_path ?? null),
    enabled: Boolean(pet.data?.photo_thumb_path) && !readPreview(),
  });
  const banner = useQuery({
    queryKey: ["photo", pet.data?.photo_display_path],
    queryFn: () => readDb().petPhotoUrl(pet.data?.photo_display_path ?? null),
    enabled: Boolean(pet.data?.photo_display_path) && !readPreview(),
  });

  if (id === "") {
    return (
      <p>
        That animal link isn't valid. <Link href={withPreview("/app/animals/")}>Back to animals</Link>
      </p>
    );
  }
  if (id === null || pet.isLoading) return <p>Loading animal…</p>;
  if (pet.isError) return <p className="card">{pet.error.message}</p>;
  if (!pet.data) {
    return (
      <p>
        That animal isn't on your account. <Link href={withPreview("/app/animals/")}>Back to animals</Link>
      </p>
    );
  }

  const row = pet.data;
  const place = places.data?.places.find((item) => item.id === row.location_id)?.name;
  const area = places.data?.areas.find((item) => item.id === row.area_id)?.name;
  const mine = (plans.data ?? []).filter((plan) => plan.pet_id === row.id);
  const meds = mine.filter((plan) => /med|pill|dose/i.test(plan.kind));
  const weights = (logs.data ?? []).filter((log) => log.kind === "weight");
  const facts = careFactEntries(row.care_facts);
  const noteRows = notes.data?.rows ?? [];
  const progress = todayProgress(mine, logs.data ?? []);
  const tiles = starterTiles({
    kind: row.common_name || row.kind || row.type || "",
    owner: row.owner_name || "",
    weight: row.weight || "",
    meds: meds.length,
    notes: noteRows.length,
    noteLine: textOf(noteRows[0] ?? {}, ["body", "text", "note"]).slice(0, 80),
    facts: facts[0] ? `${facts[0].label}: ${facts[0].value}` : "",
    todayDone: progress.done,
    todayTotal: progress.total,
  });
  const openTile = tiles.find((tile) => tile.id === open) ?? null;
  const shown: Section[] = view === "cards" ? order : openTile && isSection(openTile.section) ? [openTile.section] : [];

  function move(section: Section, direction: -1 | 1) {
    setOrder((current) => {
      const index = current.indexOf(section);
      const next = index + direction;
      if (next < 0 || next >= current.length) return current;
      const copy = [...current];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item);
      return copy;
    });
  }

  return (
    <article data-screen="animal">
      <p className="m-0">
        <Link href={withPreview("/app/animals/")}>Animals</Link>
      </p>
      {banner.data ? (
        <img src={banner.data} alt="" className="mt-3 h-40 w-full rounded-xl object-cover" />
      ) : null}
      <div className="mt-3 flex items-center gap-4">
        {photo.data ? (
          <img src={photo.data} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <span className="avatar">{row.name.slice(0, 1)}</span>
        )}
        <div>
          <h1 className="m-0 text-4xl font-bold">{row.name}</h1>
          <p className="m-0 text-muted">
            {[row.breed || row.common_name || row.kind, row.sex ? titleCaseToken(row.sex) : null, place, area].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <dl className="field-list card mt-3">
        {[
          ["Breed", row.breed],
          ["Species", row.common_name || row.kind],
          ["Scientific name", row.scientific_name],
          ["Sex", row.sex ? titleCaseToken(row.sex) : ""],
          ["Birthday", row.birthday ? formatDay(row.birthday, "UTC") : ""],
          ["Weight", row.weight],
          ["Head count", row.head_count && row.head_count > 1 ? String(row.head_count) : ""],
          ["Place", place],
          ["Area", area],
          ["Status", row.status ? titleCaseToken(row.status) : ""],
          ["Code", row.pet_code],
          ["Owner", row.owner_name],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <div className="my-4 flex flex-wrap gap-2">
        <button type="button" className={view === "tiles" ? "chip on" : "chip"} onClick={() => setView("tiles")}>
          Detailed
        </button>
        <button type="button" className={view === "cards" ? "chip on" : "chip"} onClick={() => setView("cards")}>
          Simple
        </button>
        <button type="button" className="chip" onClick={() => setEditing((value) => !value)}>
          Edit
        </button>
        <CardPhotoButton petId={row.id} kind="thumb" />
        <CardPhotoButton petId={row.id} kind="banner" />
      </div>
      {editing ? <AnimalForm pet={row} places={places.data?.places ?? []} areas={places.data?.areas ?? []} onDone={() => setEditing(false)} /> : null}
      {view === "tiles" ? (
        <div className="pet-board">
          {tiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              className={tile.wide ? "card board-cell wide" : "card board-cell"}
              aria-pressed={open === tile.id}
              onClick={() => setOpen(open === tile.id ? null : tile.id)}
            >
              <span className="text-sm text-muted">{tile.title}</span>
              <strong className="pet-tile-value">{tile.value}</strong>
            </button>
          ))}
        </div>
      ) : null}
      {shown.map((section) => (
        <section key={section} className="card mt-3">
          <h2 className="serif mt-0 text-2xl">{section}</h2>
          {section === "Today" || section === "Care" ? (
            <CareList plans={mine} logs={logs.data ?? []} />
          ) : null}
          {section === "Health" ? <HealthList petId={row.id} rows={health.data ?? []} error={health.isError ? health.error.message : ""} /> : null}
          {section === "Weight" ? (
            <>
              <p>{row.weight ? `Current weight ${row.weight}` : "No weight on the profile yet."}</p>
              {weights.length === 0 ? <p className="text-sm text-muted">No weight logs yet.</p> : null}
              {weights.map((log) => (
                <p key={log.id}>{formatDay(log.happened_at)} · {log.body}</p>
              ))}
            </>
          ) : null}
          {section === "Today" ? <PhotoUpload petId={row.id} /> : null}
          {section === "Documents" ? (
            <>
              <DocumentUpload petId={row.id} />
              {docs.data?.error ? <p>{docs.data.error}</p> : null}
              {(docs.data?.rows ?? []).length === 0 && !docs.data?.error ? <p>No documents yet.</p> : null}
              {(docs.data?.rows ?? []).map((doc) => (
                <p key={String(doc.id)}>
                  {textOf(doc, ["name"], "Document")} · {textOf(doc, ["doc_type", "status"])}
                  <DocumentOpen docId={String(doc.id)} />
                </p>
              ))}
            </>
          ) : null}
          {section === "Meds" ? <CareList plans={meds} logs={logs.data ?? []} empty="No medications on the schedule." /> : null}
          {section === "Logs" ? (
            <>
              <QueryState query={logs} label="logs" />
              {(logs.data ?? []).length === 0 ? <p>No logs yet.</p> : null}
              {(logs.data ?? []).map((log) => (
                <p key={log.id}>
                  <strong>{careLogTitle(log.kind, log.body)}</strong>
                  <span className="block text-sm text-muted">
                    {careLogDetail({ kind: log.kind, action: log.data?.action ?? "", at: log.happened_at })}
                  </span>
                </p>
              ))}
            </>
          ) : null}
          {section === "Notes" ? <PetNotes petId={row.id} notes={notes.data?.rows ?? []} error={notes.data?.error ?? ""} /> : null}
          {section === "Gallery" ? <GalleryStrip rows={(gallery.data?.rows ?? []).filter((item) => textOf(item, ["pet_id"]) === row.id)} /> : null}
          {section === "Breeding" ? <BreedingNote rows={(breedings.data?.rows ?? []).filter((item) => textOf(item, ["pet_id"]) === row.id)} /> : null}
          {section === "Who has access" ? <AccessNote locationId={row.location_id} /> : null}
          {section === "Board" ? (view === "tiles" ? <p>{openTile?.value}</p> : <BoardCells name={row.name} />) : null}
          {view === "cards" ? (
            <p>
              <button type="button" className="chip" onClick={() => move(section, -1)}>Move up</button>{" "}
              <button type="button" className="chip" onClick={() => move(section, 1)}>Move down</button>
            </p>
          ) : null}
        </section>
      ))}
      {view === "cards" || openTile?.section === "Profile" ? <ProfileFacts row={row} /> : null}
      {logOpen ? (
        <section className="card mt-3" data-screen="care-log">
          <h2 className="serif mt-0 text-2xl">Log</h2>
          {!careLogsEnabled() ? <p className="text-sm text-muted">The circle is here. Logging sends nothing until the care-log flag is on.</p> : null}
          <CareList plans={mine} logs={logs.data ?? []} />
        </section>
      ) : null}
      <button type="button" className="log-fab" aria-label="Log care" onClick={() => setLogOpen((value) => !value)}>
        <FarmIcon name="add" size={28} />
      </button>
    </article>
  );
}

function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value);
}

function todayProgress(
  plans: Array<{ id: string; pet_id: string | null; kind: string }>,
  logs: Array<{ happened_at: string; data?: { plan_id?: string } | null }>,
): { done: number; total: number } {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = zonedParts(new Date(), zone);
  const start = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, zone).getTime();
  const end = start + 86_400_000;
  let total = 0;
  let done = 0;
  for (const plan of plans) {
    if (!plan.pet_id || plan.kind.toLowerCase() === "harvest") continue;
    total += 1;
    const marked = logs.some((log) => {
      if (log.data?.plan_id !== plan.id) return false;
      const at = new Date(log.happened_at).getTime();
      return at >= start && at < end;
    });
    if (marked) done += 1;
  }
  return { done, total };
}

function ProfileFacts({ row }: { row: { care_facts: Record<string, unknown> | null; profile_fields: Record<string, unknown>; birthday: string | null; pet_code: string | null; owner_name: string | null } }) {
  const facts = careFactEntries(row.care_facts);
  const fields = profileFieldEntries(row.profile_fields);
  if (facts.length === 0 && fields.length === 0 && !row.birthday) return null;
  return (
    <section className="card mt-3">
      <h2 className="serif mt-0 text-2xl">Profile</h2>
      {row.birthday ? <p>Birthday {formatDay(row.birthday, "UTC")}</p> : null}
      {row.pet_code ? <p>Code {row.pet_code}</p> : null}
      {row.owner_name ? <p>Owner {row.owner_name}</p> : null}
      {fields.map((field) => <p key={field.label}>{field.label}: {field.value}</p>)}
      {facts.map((fact) => <p key={fact.label}>{fact.label}: {fact.value}</p>)}
    </section>
  );
}

function CareList({
  plans,
  logs,
  empty = "Nothing on the schedule.",
}: {
  plans: Array<{ id: string; pet_id: string | null; title: string; kind: string; repeat: string; repeat_interval: number; weekdays: number; hour: number | null; minute: number | null; dosage: string | null; times_per_period: number; after_unit: string | null; timed: boolean }>;
  logs: Array<{ id: string; happened_at: string; data?: { plan_id?: string } | null }>;
  empty?: string;
}) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = zonedParts(new Date(), zone);
  const start = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, zone).getTime();
  const end = start + 86_400_000;
  const rows = plans.flatMap((plan) => {
    if (!plan.pet_id) return [];
    const timed = plan.timed && plan.hour != null && plan.hour >= 0;
    const doneIds = logs
      .filter((log) => log.data?.plan_id === plan.id)
      .filter((log) => {
        const at = new Date(log.happened_at).getTime();
        return at >= start && at < end;
      })
      .map((log) => log.id);
    return [{
      key: plan.id,
      planId: plan.id,
      petId: plan.pet_id,
      kind: plan.kind,
      title: plan.title || titleCaseToken(plan.kind),
      detail: `${repeatLabel({ repeat: plan.repeat, interval: plan.repeat_interval, weekdays: plan.weekdays, afterUnit: plan.after_unit })} · ${clockLabel(plan.hour, plan.minute)}${plan.dosage ? ` · ${plan.dosage}` : ""}`,
      dueAt: slotTime(plan.hour, plan.minute),
      slots: timed ? 1 : clampTimes(plan.times_per_period || 1),
      doneIds,
    }];
  });
  return (
    <ul className="m-0 list-none p-0">
      <CareCheckList rows={rows} empty={empty} />
    </ul>
  );
}

function GalleryStrip({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return <p>No photos in the gallery yet.</p>;
  return (
    <ul className="tile-grid">
      {rows.map((row) => (
        <GalleryThumb key={String(row.id)} path={textOf(row, ["storage_path"])} when={textOf(row, ["created_at"])} />
      ))}
    </ul>
  );
}

function GalleryThumb({ path, when }: { path: string; when: string }) {
  const photo = useQuery({
    queryKey: ["gallery-photo", path],
    queryFn: () => readDb().petPhotoUrl(path),
    enabled: Boolean(path) && !readPreview(),
  });
  return (
    <li className="card list-none">
      {photo.data ? <img src={photo.data} alt="" className="h-28 w-full rounded-lg object-cover" /> : <FarmIcon name="gallery" size={36} />}
      <div className="text-sm text-muted">{when ? formatDay(when) : "Photo"}</div>
    </li>
  );
}

function BreedingNote({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return <p>No breeding on record.</p>;
  return (
    <>
      {rows.map((row) => (
        <p key={String(row.id)}>
          {titleCaseToken(textOf(row, ["status"], "breeding"))}
          {textOf(row, ["bred_on"]) ? ` · Bred ${textOf(row, ["bred_on"])}` : ""}
          {textOf(row, ["due_on"]) ? ` · Due ${textOf(row, ["due_on"])}` : ""}
        </p>
      ))}
    </>
  );
}

function HealthList({ petId, rows, error }: { petId: string; rows: Array<{ id: string; title: string; kind: string; given_on: string; next_due: string | null; product?: string; lot?: string; result?: string; vet_name: string; note: string }>; error: string }) {
  const client = useQueryClient();
  const [kind, setKind] = useState("vaccine");
  const [title, setTitle] = useState("");
  const [givenOn, setGivenOn] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [vetName, setVetName] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  return (
    <>
      {error ? <p>{error}</p> : null}
      {rows.length === 0 && !error ? <p>No health records yet.</p> : null}
      {rows.map((row) => (
        <p key={row.id}>
          <strong>{row.title || titleCaseToken(row.kind)}</strong>
          <span className="block text-sm text-muted">
            {titleCaseToken(row.kind)}
            {" · "}
            {formatDay(row.given_on, "UTC")}
            {row.next_due ? ` · Next ${formatDay(row.next_due, "UTC")}` : ""}
            {row.vet_name ? ` · ${row.vet_name}` : ""}
            {row.product ? ` · ${row.product}` : ""}
            {row.lot ? ` · Lot ${row.lot}` : ""}
            {row.result ? ` · ${row.result}` : ""}
          </span>
          {row.note}
        </p>
      ))}
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          void saveHealthRecord({ petId, kind, title, givenOn, nextDue, vetName, note }).then((result) => {
            setMessage(result.ok ? "Saved." : result.message);
            if (result.ok) {
              setTitle("");
              setNote("");
              void client.invalidateQueries({ queryKey: ["health", petId] });
            }
          });
        }}
      >
        <label>
          Kind
          <select value={kind} onChange={(event) => setKind(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2">
            <option value="vaccine">Vaccine</option>
            <option value="vet_visit">Vet visit</option>
            <option value="test">Test</option>
            <option value="procedure">Procedure</option>
          </select>
        </label>
        <label className="mt-2 block">
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <label className="mt-2 block">
          Given
          <input type="date" value={givenOn} onChange={(event) => setGivenOn(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <label className="mt-2 block">
          Next due
          <input type="date" value={nextDue} onChange={(event) => setNextDue(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <label className="mt-2 block">
          Vet
          <input value={vetName} onChange={(event) => setVetName(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <label className="mt-2 block">
          Note
          <textarea value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <button type="submit" className="btn mt-2">Save health record</button>
        {message ? <p>{message}</p> : null}
      </form>
    </>
  );
}

function AccessNote({ locationId }: { locationId: string | null }) {
  const keys = useQuery({ queryKey: ["keys"], queryFn: loadKeys });
  const here = (keys.data?.rows ?? []).filter((row) => !locationId || row.location_id === locationId || !row.location_id);
  return (
    <>
      {keys.data?.error ? <p>{keys.data.error}</p> : null}
      {here.length === 0 && keys.data && !keys.data.error ? <p>Nobody else has a key on this Place.</p> : null}
      {here.map((row) => (
        <p key={String(row.id)}>{keyKindLabel(textOf(row, ["preset", "seat_kind"], "key"))} key · {textOf(row, ["status"])}</p>
      ))}
    </>
  );
}

function BoardCells({ name }: { name: string }) {
  const [note, setNote] = useState("");
  return (
    <>
      <p className="text-sm text-muted">{name}&apos;s board. Motion stays off here. The cells stay and still take a click.</p>
      <div className="board-grid">
        {BOARD.map(([title, body]) => (
          <button key={title} type="button" className="card board-cell" onClick={() => setNote(body)}>
            <strong>{title}</strong>
          </button>
        ))}
      </div>
      {note ? <p>{note}</p> : null}
    </>
  );
}

function AnimalForm({
  pet,
  places,
  areas,
  onDone,
}: {
  pet: { id: string; name: string; kind: string | null; breed: string | null; sex: string | null; birthday: string | null; weight: string | null; location_id: string | null; area_id: string | null };
  places: { id: string; name: string }[];
  areas: { id: string; name: string }[];
  onDone: () => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState(pet.name);
  const [kind, setKind] = useState(pet.kind ?? "");
  const [breed, setBreed] = useState(pet.breed ?? "");
  const [sex, setSex] = useState(pet.sex ?? "");
  const [birthday, setBirthday] = useState(pet.birthday ?? "");
  const [weight, setWeight] = useState(pet.weight ?? "");
  const [locationId, setLocationId] = useState(pet.location_id ?? "");
  const [areaId, setAreaId] = useState(pet.area_id ?? "");
  const [message, setMessage] = useState("");
  return (
    <form
      className="card mb-4 grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void saveAnimal({ id: pet.id, name, kind, breed, sex, birthday, weight, locationId, areaId }).then((result) => {
          setMessage(result.ok ? "Saved." : result.message);
          if (result.ok) {
            void client.invalidateQueries({ queryKey: ["pet", pet.id] });
            onDone();
          }
        });
      }}
    >
      <label>Name <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" /></label>
      <label>Kind <input value={kind} onChange={(event) => setKind(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" /></label>
      <label>Breed <input value={breed} onChange={(event) => setBreed(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" /></label>
      <label>Sex <input value={sex} onChange={(event) => setSex(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" /></label>
      <label>Birthday <input type="date" value={birthday.slice(0, 10)} onChange={(event) => setBirthday(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" /></label>
      <label>Weight <input value={weight} onChange={(event) => setWeight(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" /></label>
      <label>Place
        <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2">
          <option value="">None</option>
          {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
        </select>
      </label>
      <label>Area
        <select value={areaId} onChange={(event) => setAreaId(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2">
          <option value="">None</option>
          {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
        </select>
      </label>
      <button type="submit" className="btn">Save</button>
      {message ? <p>{message}</p> : null}
    </form>
  );
}

function PetNotes({ petId, notes, error }: { petId: string; notes: Record<string, unknown>[]; error: string }) {
  const client = useQueryClient();
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  return (
    <>
      {error ? <p>{error}</p> : null}
      {notes.length === 0 && !error ? <p>No notes yet.</p> : null}
      {notes.map((note) => (
        <p key={String(note.id)} className="card">
          <span className="block">{textOf(note, ["body"])}</span>
        </p>
      ))}
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          void savePetNote(petId, body).then((result) => {
            setMessage(result.ok ? "Saved." : result.message);
            if (result.ok) {
              setBody("");
              void client.invalidateQueries({ queryKey: ["notes", petId] });
            }
          });
        }}
      >
        <label>
          Note
          <textarea value={body} onChange={(event) => setBody(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        </label>
        <button type="submit" className="btn mt-2">Save note</button>
        {message ? <p>{message}</p> : null}
      </form>
    </>
  );
}

function slotTime(hour: number | null, minute: number | null): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = zonedParts(new Date(), timeZone);
  const h = hour != null && hour >= 0 ? hour : 0;
  const m = minute != null && minute >= 0 ? minute : 0;
  return zonedTimeToUtc(parts.year, parts.month, parts.day, h, m, timeZone).toISOString();
}
