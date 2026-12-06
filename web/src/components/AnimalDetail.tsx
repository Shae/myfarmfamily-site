"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CircleCheck } from "@/components/CircleCheck";
import { DocumentUpload } from "@/components/DocumentUpload";
import { FarmIcon } from "@/components/FarmIcon";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Sheet } from "@/components/Sheet";
import { loadGalleryPhotos, loadHarvest, loadPetNotes, textOf } from "@/lib/farm-records";
import { awayReasons } from "@/lib/animal-list-cell";
import { payloadText } from "@/lib/animals";
import { kindLabel } from "@/lib/action-icons";
import { deleteCareLog, saveCareLog } from "@/lib/care-log";
import { formatDay } from "@/lib/format";
import {
  loadCarePlans,
  loadHealth,
  loadHousehold,
  loadLogs,
  loadMyPetShares,
  loadPet,
  loadPetAccessGrants,
  loadPlaceNames,
  loadPlan,
  loadSessionUserId,
} from "@/lib/queries";
import { aboutFields, holdBannerText, logMenuActions, mergeRecent, PET_COPY, petAccess, speciesLine, type LogMenuAction } from "@/lib/pet-page";
import { buildPetToday, firstOpenSlot, overdueLabel, streakLabel, todayHeaderText, type PetTodaySlot } from "@/lib/pet-today";
import { uploadCardPhoto, uploadGalleryPhoto } from "@/lib/photos";
import { readPreview, withPreview } from "@/lib/preview";
import { PET_PEOPLE_ADD, PET_PEOPLE_GIVE, PET_PEOPLE_TITLE } from "@/lib/settings-copy";
import { readDb } from "@/lib/supabase";
import { animalGlyph, animalTypeKey } from "@/lib/type-icons";
import { dialCenterText } from "@/lib/dashboard";
import { saveAnimal, saveHealthRecord, savePetNote } from "@/lib/writes";
import type { CarePlanRow, PetLogRow } from "@/lib/types";

type SheetKind = "log" | "more" | "other" | "note" | "photo" | "document" | "health" | "undo" | "history" | "photos" | "info";

export function AnimalDetail() {
  const [id, setId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [undoSlot, setUndoSlot] = useState<PetTodaySlot | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    const match = window.location.pathname.match(/\/app\/animals\/([^/]+)/);
    const query = new URLSearchParams(window.location.search);
    const raw = match ? decodeURIComponent(match[1]) : query.get("id") ?? "";
    setId(/^[0-9a-f-]{8,80}$/i.test(raw) ? raw : "");
    if (query.get("edit") === "1") setEditing(true);
    if (query.get("log") === "1") setSheet("log");
  }, []);

  const pet = useQuery({ queryKey: ["pet", id], queryFn: () => loadPet(id || ""), enabled: Boolean(id) });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames, enabled: Boolean(id) });
  const logs = useQuery({ queryKey: ["logs", id], queryFn: () => loadLogs(id || ""), enabled: Boolean(id) });
  const health = useQuery({ queryKey: ["health", id], queryFn: () => loadHealth(id || ""), enabled: Boolean(id) });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans, enabled: Boolean(id) });
  const gallery = useQuery({ queryKey: ["gallery"], queryFn: loadGalleryPhotos, enabled: Boolean(id) });
  const harvest = useQuery({ queryKey: ["harvest"], queryFn: loadHarvest, enabled: Boolean(id) });
  const notes = useQuery({ queryKey: ["notes", id], queryFn: () => loadPetNotes(id || ""), enabled: Boolean(id) });
  const session = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId, enabled: Boolean(id) });
  const shares = useQuery({ queryKey: ["pet-shares"], queryFn: loadMyPetShares, enabled: Boolean(id) });
  const grants = useQuery({ queryKey: ["pet-grants"], queryFn: loadPetAccessGrants, enabled: Boolean(id) });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan, enabled: Boolean(id) });
  const household = useQuery({ queryKey: ["household"], queryFn: loadHousehold, enabled: Boolean(id) });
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
  const area = places.data?.areas.find((item) => item.id === row.area_id)?.name;
  const familyPlan = Boolean(plan.data?.household) || (household.data?.plan ?? "").toLowerCase() === "family";
  const share = (shares.data ?? []).find((item) => item.pet_id === row.id) ?? null;
  const access = petAccess({
    userId: session.data,
    ownerUserId: row.owner_user_id || row.user_id,
    share,
    familyPlan,
  });
  const mine = (plans.data ?? []).filter((item) => item.pet_id === row.id);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const board = buildPetToday(mine.map(asTodayPlan), (logs.data ?? []).map(asTodayLog), new Date(), zone);
  const visibleRows = access.canSeeMeds ? board.rows : board.rows.filter((item) => item.kind !== "med");
  const visibleDone = visibleRows.reduce((sum, item) => sum + item.slots.filter((slot) => slot.checks > 0).length, 0);
  const visibleTotal = visibleRows.reduce((sum, item) => sum + item.slots.length, 0);
  const menu = logMenuActions({
    planKinds: mine.map((item) => item.kind),
    canLog: access.canLog,
    canLogMed: access.canLogMed,
    canAddNote: access.canAddNote,
    canAddPhoto: access.canAddPhoto,
    canAddDocument: access.canAddDocument,
    canAddEvent: access.canAddEvent,
  });
  const galleryRows = (gallery.data?.rows ?? []).filter((item) => textOf(item, ["pet_id"]) === row.id);
  const harvestRows = (harvest.data?.rows ?? [])
    .filter((item) => textOf(item, ["pet_id"]) === row.id)
    .map((item) => ({
      id: String(item.id ?? ""),
      title: harvestTitle(item),
      happened_at: textOf(item, ["happened_at", "created_at"]),
    }));
  const recent = mergeRecent({
    logs: (logs.data ?? []).map((log) => ({
      id: log.id,
      kind: log.kind,
      body: log.body,
      happened_at: log.happened_at,
      action: log.data?.action,
      who: log.author,
    })),
    health: health.data ?? [],
    harvest: harvestRows,
    seeLogs: true,
    seeMeds: access.canSeeMeds,
    seeHealth: access.canSeeMeds,
    seeHarvest: true,
  });
  const species = speciesLine({
    commonName: row.common_name,
    type: row.type,
    kind: row.kind,
    breed: row.breed,
    headCount: row.head_count,
  });
  const typeIcon = animalGlyph(row.animal_type_id || animalTypeKey(row), row.animal_group);
  const holdUntil = row.server_purged_at ? Date.parse(row.server_purged_at) : 0;
  const hold = holdBannerText(Number.isFinite(holdUntil) ? holdUntil : 0);
  const away = unique(
    (grants.data ?? []).flatMap((grant) => {
      if (!(grant.pet_ids ?? []).includes(row.id)) return [];
      return awayReasons({ preset: grant.preset, role: grant.preset }, familyPlan);
    }),
  );
  const notesText = payloadText(row.payload, "notes") || payloadText(row.profile_fields, "notes") || textOf((notes.data?.rows ?? [])[0] ?? {}, ["body", "text", "note"]);
  const canReproduce = payloadText(row.payload, "can_reproduce") || payloadText(row.profile_fields, "can_reproduce");
  const about = aboutFields({
    birthday: row.birthday,
    typedAge: payloadText(row.payload, "age") || payloadText(row.profile_fields, "age"),
    sex: row.sex,
    breed: row.breed,
    scientificName: row.scientific_name,
    weight: row.weight,
    headCount: row.head_count,
    deceased: row.deceased,
    archived: row.archived,
    status: row.status,
    notes: notesText,
    canReproduce: canReproduce || "",
  });

  async function refreshLogs() {
    await logs.refetch();
  }

  async function logKind(kind: string) {
    const slot = firstOpenSlot(board, kind);
    const result = await saveCareLog(
      {
        petId: row.id,
        kind,
        title: kindLabel(kind),
        planCloudId: slot?.planId ?? null,
        action: "given",
        dueAt: slot?.dueAt || new Date().toISOString(),
        existingId: slot?.missedLogId ?? null,
      },
      Boolean(readPreview()),
    );
    setNote(result.ok ? PET_COPY.logged : result.message);
    if (result.ok) await refreshLogs();
    setSheet(null);
  }

  async function undoLog(slot: PetTodaySlot) {
    if (!slot.logId) return;
    const result = await deleteCareLog(slot.logId, Boolean(readPreview()));
    setNote(result.ok ? PET_COPY.undo : result.message);
    if (result.ok) await refreshLogs();
    setUndoSlot(null);
    setSheet(null);
  }

  function onSlot(slot: PetTodaySlot) {
    if (!access.canLog) return;
    if (slot.done) {
      setUndoSlot(slot);
      setSheet("undo");
      return;
    }
    void saveCareLog(
      {
        petId: row.id,
        kind: slot.kind,
        title: slot.title,
        planCloudId: slot.planId,
        action: "given",
        dueAt: slot.dueAt,
        existingId: slot.missedLogId,
      },
      Boolean(readPreview()),
    ).then(async (result) => {
      setNote(result.ok ? PET_COPY.logged : result.message);
      if (result.ok) await refreshLogs();
    });
  }

  function onMenu(action: LogMenuAction) {
    if (action.special === "note") setSheet("note");
    else if (action.special === "photo") setSheet("photo");
    else if (action.special === "document") setSheet("document");
    else if (action.special === "other_entry") setSheet("other");
    else if (action.special === "health") setSheet("health");
    else if (action.kind) void logKind(action.kind);
  }

  return (
    <article className="pet-page" data-screen="animal">
      <header className="pet-page-header">
        <div className="pet-page-banner-wrap">
          {banner.data ? (
            <img src={banner.data} alt="" className="pet-page-banner" />
          ) : (
            <div className="pet-page-banner is-empty">
              {typeIcon ? <FarmIcon name={typeIcon} size={24} /> : null}
            </div>
          )}
          {access.canChangePhotos ? <HiddenPhoto petId={row.id} kind="banner" /> : null}
        </div>
        <Link href={withPreview("/app/animals/")} className="pet-page-pin is-back" aria-label={PET_COPY.back}>
          <FarmIcon name="back" size={24} />
        </Link>
        <button type="button" className="pet-page-pin is-more" aria-label={PET_COPY.more} onClick={() => setSheet("more")}>
          <FarmIcon name="more" size={24} />
        </button>
        <div className="pet-page-avatar-wrap">
          {photo.data ? (
            <img src={photo.data} alt="" className="pet-page-avatar" />
          ) : (
            <span className="pet-page-avatar-fallback">{row.name.slice(0, 1)}</span>
          )}
          {access.canChangePhotos ? <HiddenPhoto petId={row.id} kind="thumb" /> : null}
        </div>
      </header>
      {hold ? <p className="pet-page-hold">{hold}</p> : null}
      <h1 className="pet-page-name">{row.name}</h1>
      {species ? (
        <p className="pet-page-species">
          {typeIcon ? <FarmIcon name={typeIcon} size={18} /> : null}
          {species}
        </p>
      ) : null}
      {away.length > 0 ? (
        <p className="pet-page-away">
          {away.map((reason) => (
            <span key={reason}>
              <FarmIcon name={reason === "sitter" ? "sitter" : "pill"} size={16} />
              {reason === "sitter" ? "Pet Sitter" : "Vet"}
            </span>
          ))}
        </p>
      ) : null}
      {area && row.area_id ? (
        <Link href={withPreview("/app/section/places/")} className="pet-page-area">
          <FarmIcon name="location" size={18} />
          {PET_COPY.inArea(area)}
        </Link>
      ) : null}

      <div className="pet-page-stacks">
        <div className="pet-page-stack">
          <section className="pet-page-card is-today">
            <div className="pet-page-section">
              <h2>{PET_COPY.today}</h2>
            </div>
            <div className="pet-page-today-top">
              <TodayDial done={visibleDone} total={visibleTotal} />
              <div>
                <p className="pet-page-count">{todayHeaderText(visibleDone, visibleTotal)}</p>
                {board.streak > 0 ? <span className="pet-page-streak">{streakLabel(board.streak)}</span> : null}
              </div>
            </div>
            {visibleRows.length === 0 ? <p className="pet-page-empty">{PET_COPY.todayEmpty}</p> : null}
            {visibleRows.map((item) => (
              <div key={item.kind} className="pet-page-row">
                <FarmIcon name={item.kind} size={28} />
                <div className="pet-page-row-text">
                  <strong>{item.title}</strong>
                  {item.slots.some((slot) => slot.overdue) ? (
                    <div className="pet-page-overdue">
                      <FarmIcon name="clock" size={16} />
                      {overdueLabel(item.slots.find((slot) => slot.overdue)?.overdueDays ?? 0, item.slots.find((slot) => slot.overdue)?.dueAt ?? "", zone)}
                    </div>
                  ) : null}
                </div>
                <div className="pet-page-circles">
                  {item.slots.map((slot, index) => (
                    <CircleCheck
                      key={`${slot.planId}-${slot.dueAt}-${index}`}
                      done={slot.done}
                      overdue={slot.overdue && !slot.done}
                      label={slot.done ? `${PET_COPY.undo} ${slot.title}` : `Log ${slot.title}`}
                      onClick={access.canLog ? () => onSlot(slot) : undefined}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="pet-page-card">
            <div className="pet-page-section">
              <h2>{PET_COPY.recent}</h2>
              <button type="button" className="pet-page-action" onClick={() => setSheet("history")}>
                {PET_COPY.seeAllHistory}
              </button>
            </div>
            {recent.length === 0 ? <p className="pet-page-empty">{PET_COPY.recentEmpty}</p> : null}
            {recent.map((item) => (
              <div key={item.id} className="pet-page-row">
                <FarmIcon name={item.kind} size={24} />
                <div className="pet-page-row-text">
                  <strong>{item.title}</strong>
                  <span>{item.meta}</span>
                </div>
              </div>
            ))}
          </section>
        </div>
        <div className="pet-page-stack">
          <section className="pet-page-card">
            <div className="pet-page-section">
              <h2>{PET_COPY.photos}</h2>
              <button type="button" className="pet-page-action" onClick={() => setSheet("photos")}>
                {PET_COPY.seeAll}
              </button>
            </div>
            {galleryRows.length === 0 ? <p className="pet-page-empty">{PET_COPY.photosEmpty}</p> : null}
            {galleryRows.length > 0 ? (
              <div className="pet-page-photos">
                {galleryRows.map((item) => (
                  <GalleryThumb key={String(item.id)} path={textOf(item, ["storage_path"])} />
                ))}
              </div>
            ) : null}
          </section>

          <section className="pet-page-card">
            <div className="pet-page-section">
              <h2>{PET_PEOPLE_TITLE}</h2>
              <Link className="pet-page-action" href={withPreview("/app/section/keys/")}>
                {PET_PEOPLE_ADD}
              </Link>
            </div>
            <PetPeople grants={grants.data ?? []} petId={row.id} />
          </section>

          <section className="pet-page-card">
            <div className="pet-page-section">
              <h2>{PET_COPY.about}</h2>
              {access.canEdit ? (
                <button type="button" className="pet-page-action" onClick={() => setEditing(true)}>
                  {PET_COPY.edit}
                </button>
              ) : null}
            </div>
            <div className="pet-page-about">
              {about.map((field) => (
                <p key={`${field.label ?? ""}:${field.value}`}>
                  {field.label ? <strong>{field.label}</strong> : null}
                  {field.label ? ` ${field.value}` : field.value}
                </p>
              ))}
            </div>
          </section>
        </div>
      </div>

      {editing && access.canEdit ? (
        <AnimalForm pet={row} places={places.data?.places ?? []} areas={places.data?.areas ?? []} onDone={() => setEditing(false)} />
      ) : null}

      {note ? <p className="pet-page-empty">{note}</p> : null}

      {access.canLog ? (
        <button type="button" className="pet-page-fab" aria-label={PET_COPY.add} onClick={() => setSheet("log")}>
          <FarmIcon name="add" size={28} />
        </button>
      ) : null}

      {sheet === "log" ? (
        <Sheet title={PET_COPY.log} onClose={() => setSheet(null)}>
          <h2 className="pet-page-sheet-title">{PET_COPY.log}</h2>
          <div className="pet-page-menu">
            {menu.map((action) => (
              <button key={action.key} type="button" onClick={() => onMenu(action)}>
                <FarmIcon name={action.icon} size={28} />
                {action.label}
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}
      {sheet === "more" ? (
        <Sheet title={PET_COPY.more} onClose={() => setSheet(null)}>
          <h2 className="pet-page-sheet-title">{PET_COPY.more}</h2>
          <div className="pet-page-menu">
            {access.canEdit ? (
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setSheet(null);
                }}
              >
                <FarmIcon name="clipboard" size={28} />
                {PET_COPY.edit}
              </button>
            ) : null}
            <button type="button" onClick={() => setSheet("info")}>
              <FarmIcon name="info" size={28} />
              Info
            </button>
          </div>
        </Sheet>
      ) : null}
      {sheet === "info" ? (
        <Sheet title="This pet" onClose={() => setSheet(null)}>
          <h2 className="pet-page-sheet-title">This pet</h2>
          <p>Care, logs, and the record for this pet. Log care with +. Open a card for that section.</p>
        </Sheet>
      ) : null}
      {sheet === "undo" && undoSlot ? (
        <Sheet title={PET_COPY.undo} onClose={() => setSheet(null)}>
          <h2 className="pet-page-sheet-title">{undoSlot.title}</h2>
          <p>
            {undoSlot.who || PET_COPY.you}
            {undoSlot.whenMillis ? ` · ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(undoSlot.whenMillis))}` : ""}
          </p>
          <button type="button" className="btn" onClick={() => void undoLog(undoSlot)}>
            {PET_COPY.undo}
          </button>
        </Sheet>
      ) : null}
      {sheet === "other" ? <OtherSheet petId={row.id} onClose={() => setSheet(null)} onSaved={refreshLogs} /> : null}
      {sheet === "note" ? <NoteSheet petId={row.id} onClose={() => setSheet(null)} /> : null}
      {sheet === "photo" ? <PhotoSheet petId={row.id} onClose={() => setSheet(null)} /> : null}
      {sheet === "document" ? (
        <Sheet title={PET_COPY.document} onClose={() => setSheet(null)}>
          <h2 className="pet-page-sheet-title">{PET_COPY.document}</h2>
          <DocumentUpload petId={row.id} />
        </Sheet>
      ) : null}
      {sheet === "health" ? (
        <Sheet title={PET_COPY.health} onClose={() => setSheet(null)}>
          <h2 className="pet-page-sheet-title">{PET_COPY.health}</h2>
          <HealthForm petId={row.id} />
        </Sheet>
      ) : null}
      {sheet === "history" ? (
        <Sheet title={PET_COPY.recent} onClose={() => setSheet(null)} wide>
          <h2 className="pet-page-sheet-title">{PET_COPY.recent}</h2>
          {(logs.data ?? []).length === 0 ? <p className="pet-page-empty">{PET_COPY.recentEmpty}</p> : null}
          {(logs.data ?? []).map((log) => (
            <div key={log.id} className="pet-page-row">
              <FarmIcon name={log.kind} size={24} />
              <div className="pet-page-row-text">
                <strong>{log.body || kindLabel(log.kind)}</strong>
                <span>{formatDay(log.happened_at)}{log.author ? ` · by ${log.author}` : ""}</span>
              </div>
            </div>
          ))}
        </Sheet>
      ) : null}
      {sheet === "photos" ? (
        <Sheet title={PET_COPY.photos} onClose={() => setSheet(null)} wide>
          <h2 className="pet-page-sheet-title">{PET_COPY.photos}</h2>
          {galleryRows.length === 0 ? <p className="pet-page-empty">{PET_COPY.photosEmpty}</p> : null}
          <div className="pet-page-photos">
            {galleryRows.map((item) => (
              <GalleryThumb key={String(item.id)} path={textOf(item, ["storage_path"])} />
            ))}
          </div>
        </Sheet>
      ) : null}
    </article>
  );
}

function TodayDial({ done, total }: { done: number; total: number }) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const dash = 2 * Math.PI * 30;
  return (
    <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">
      <circle cx="36" cy="36" r="30" fill="none" stroke="var(--mff-track)" strokeWidth="8" />
      <circle
        cx="36"
        cy="36"
        r="30"
        fill="none"
        stroke="var(--mff-accent)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${dash * fraction} ${dash}`}
        transform="rotate(-90 36 36)"
      />
      <text x="36" y="36" textAnchor="middle" dominantBaseline="central" fill="var(--mff-ink)" fontSize="12" fontWeight="700">
        {dialCenterText(done, total)}
      </text>
    </svg>
  );
}

function HiddenPhoto({ petId, kind }: { petId: string; kind: "thumb" | "banner" }) {
  const client = useQueryClient();
  return (
    <input
      type="file"
      accept="image/*"
      className="pet-page-photo-input"
      aria-label={kind === "thumb" ? PET_COPY.changePhoto : PET_COPY.changeBanner}
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        void toJpeg(file)
          .then((jpeg) => uploadCardPhoto(petId, jpeg, Boolean(readPreview()), kind))
          .then(async (result) => {
            if (result.ok) await client.invalidateQueries({ queryKey: ["photo"] });
          });
      }}
    />
  );
}

function GalleryThumb({ path }: { path: string }) {
  const photo = useQuery({
    queryKey: ["gallery-photo", path],
    queryFn: () => readDb().petPhotoUrl(path),
    enabled: Boolean(path) && !readPreview(),
  });
  if (!photo.data) return <span className="pet-page-photo" />;
  return <img src={photo.data} alt="" className="pet-page-photo" />;
}

function OtherSheet({ petId, onClose, onSaved }: { petId: string; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [when, setWhen] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Sheet title={PET_COPY.otherAction} onClose={onClose}>
      <form
        className="pet-page-form"
        onSubmit={(event) => {
          event.preventDefault();
          const due = when ? new Date(when).toISOString() : new Date().toISOString();
          void saveCareLog(
            {
              petId,
              kind: "other",
              title: title.trim() || body.trim() || PET_COPY.otherAction,
              action: "given",
              dueAt: due,
              happenedAt: due,
            },
            Boolean(readPreview()),
          ).then(async (result) => {
            setMessage(result.ok ? PET_COPY.otherSaved : result.message);
            if (result.ok) {
              await onSaved();
              onClose();
            }
          });
        }}
      >
        <h2 className="pet-page-sheet-title">{PET_COPY.otherAction}</h2>
        <label>
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          Note
          <textarea value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <label>
          When
          <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
        </label>
        <button type="submit" className="btn">
          Save
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </Sheet>
  );
}

function NoteSheet({ petId, onClose }: { petId: string; onClose: () => void }) {
  const client = useQueryClient();
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  return (
    <Sheet title={PET_COPY.note} onClose={onClose}>
      <form
        className="pet-page-form"
        onSubmit={(event) => {
          event.preventDefault();
          void savePetNote(petId, body).then((result) => {
            setMessage(result.ok ? "Saved." : result.message);
            if (result.ok) {
              void client.invalidateQueries({ queryKey: ["notes", petId] });
              onClose();
            }
          });
        }}
      >
        <h2 className="pet-page-sheet-title">{PET_COPY.note}</h2>
        <label>
          Note
          <textarea value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <button type="submit" className="btn">
          Save
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </Sheet>
  );
}

function PhotoSheet({ petId, onClose }: { petId: string; onClose: () => void }) {
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  return (
    <Sheet title={PET_COPY.photo} onClose={onClose}>
      <form className="pet-page-form">
        <h2 className="pet-page-sheet-title">{PET_COPY.photo}</h2>
        <label>
          Photo
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void toJpeg(file)
                .then((jpeg) => uploadGalleryPhoto(petId, jpeg, Boolean(readPreview())))
                .then(async (result) => {
                  setMessage(result.ok ? "Photo added." : result.message);
                  if (result.ok) {
                    await client.invalidateQueries({ queryKey: ["gallery"] });
                    onClose();
                  }
                })
                .catch(() => setMessage("Use a photo the browser can read."));
            }}
          />
        </label>
        {message ? <p>{message}</p> : null}
      </form>
    </Sheet>
  );
}

function HealthForm({ petId }: { petId: string }) {
  const client = useQueryClient();
  const [kind, setKind] = useState("vaccine");
  const [title, setTitle] = useState("");
  const [givenOn, setGivenOn] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [vetName, setVetName] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  return (
    <form
      className="pet-page-form"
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
      <SelectField
        label="Kind"
        value={kind}
        onChange={setKind}
        options={[
          { value: "vaccine", label: "Vaccine" },
          { value: "vet_visit", label: "Vet visit" },
          { value: "test", label: "Test" },
          { value: "procedure", label: "Procedure" },
        ]}
      />
      <label>
        Title
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label>
        Given
        <input type="date" value={givenOn} onChange={(event) => setGivenOn(event.target.value)} />
      </label>
      <label>
        Next due
        <input type="date" value={nextDue} onChange={(event) => setNextDue(event.target.value)} />
      </label>
      <label>
        Vet
        <input value={vetName} onChange={(event) => setVetName(event.target.value)} />
      </label>
      <label>
        Note
        <textarea value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <button type="submit" className="btn">
        Save health record
      </button>
      {message ? <p>{message}</p> : null}
    </form>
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
      className="pet-page-card pet-page-form"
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
      <TextField label="Name" value={name} onChange={setName} />
      <TextField label="Kind" value={kind} onChange={setKind} />
      <TextField label="Breed" value={breed} onChange={setBreed} />
      <TextField label="Sex" value={sex} onChange={setSex} />
      <TextField label="Birthday" type="date" value={birthday.slice(0, 10)} onChange={setBirthday} />
      <TextField label="Weight" value={weight} onChange={setWeight} />
      <SelectField
        label="Place"
        value={locationId}
        onChange={setLocationId}
        options={[{ value: "", label: "None" }, ...places.map((place) => ({ value: place.id, label: place.name }))]}
      />
      <SelectField
        label="Area"
        value={areaId}
        onChange={setAreaId}
        options={[{ value: "", label: "None" }, ...areas.map((item) => ({ value: item.id, label: item.name }))]}
      />
      <button type="submit" className="btn">
        Save
      </button>
      {message ? <p>{message}</p> : null}
    </form>
  );
}

function PetPeople({ grants, petId }: { grants: { id: string; pet_ids: string[] | null; preset: string | null; status: string | null; revoked_at: string | null }[]; petId: string }) {
  const rows = grants.filter((grant) => (grant.pet_ids ?? []).includes(petId) && !grant.revoked_at && grant.status !== "ended" && grant.status !== "revoked");
  const shown = rows.slice(0, 4);
  const extra = rows.length - shown.length;
  if (rows.length === 0) {
    return (
      <p className="pet-page-empty">
        <Link href={withPreview("/app/section/keys/")}>{PET_PEOPLE_GIVE}</Link>
      </p>
    );
  }
  return (
    <div>
      {shown.map((grant) => (
        <p key={grant.id} className="mb-1">
          {grant.preset === "sitter" ? "Pet Sitter" : grant.preset === "vet" ? "Vet" : grant.preset || "Access"}
        </p>
      ))}
      {extra > 0 ? <p className="text-sm text-muted">+{extra}</p> : null}
    </div>
  );
}

function asTodayPlan(plan: CarePlanRow) {
  return {
    id: plan.id,
    kind: plan.kind,
    title: plan.title,
    hour: plan.hour,
    minute: plan.minute,
    timed: plan.timed,
    repeat: plan.repeat,
    interval: plan.repeat_interval,
    weekdays: plan.weekdays,
    until: plan.until_at ? new Date(plan.until_at) : null,
    start: new Date(plan.first_due || plan.window_start || plan.created_at),
    timesPerPeriod: plan.times_per_period,
    ifMissed: plan.if_missed,
    areaId: plan.area_id,
    plantingId: plan.planting_id,
  };
}

function asTodayLog(log: PetLogRow) {
  return {
    id: log.id,
    planId: log.data?.plan_id ?? null,
    kind: log.kind,
    action: log.data?.action ?? null,
    at: new Date(log.happened_at),
    dueAt: log.data?.due_at ?? null,
    review: log.review_status ?? null,
    who: log.author ?? null,
  };
}

function harvestTitle(row: Record<string, unknown>): string {
  const nested = row.harvest_items;
  const item = nested && typeof nested === "object" && !Array.isArray(nested) ? (nested as Record<string, unknown>) : {};
  const name = textOf(item, ["name"], "Harvest");
  const qty = textOf(row, ["quantity", "original_qty"]);
  const unit = textOf(row, ["original_unit"]) || textOf(item, ["unit"]);
  return [qty, unit, name].filter(Boolean).join(" ");
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function toJpeg(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth || 1;
      canvas.height = image.naturalHeight || 1;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(image, 0, 0);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob);
          else reject(new Error("jpeg"));
        },
        "image/jpeg",
        0.9,
      );
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}
