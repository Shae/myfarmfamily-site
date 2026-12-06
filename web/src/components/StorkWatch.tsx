"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { DocumentUpload } from "@/components/DocumentUpload";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { SeeAllPanel } from "@/components/SeeAllPanel";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { StorkBandView } from "@/components/StorkBandView";
import { TimelineView } from "@/components/TimelineView";
import { kindLabel } from "@/lib/action-icons";
import { DAY_MS, dayStart, mediumDate, shortDate, startMillis } from "@/lib/breeding-dates";
import { deleteCareLog, saveCareLog } from "@/lib/care-log";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { breedingCardRows, loadBreedingNotes, loadBreedings, loadPregChecks, textOf } from "@/lib/farm-records";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { logManyWriteAllowed } from "@/lib/log-many";
import { encodeJpeg, uploadGalleryPhoto } from "@/lib/photos";
import { readPreview, withPreview } from "@/lib/preview";
import { BREEDING_DELETE, BREEDING_DELETE_CONFIRM } from "@/lib/settings-copy";
import { loadCarePlans, loadKeysMine, loadPets, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import {
  BY_KIND,
  BY_NONE,
  BY_STATUS,
  CARD_ROWS,
  countMembers,
  dueEnd as groupDueEnd,
  dueStart as groupDueStart,
  exposureEnd,
  exposureStart,
  groupLine,
  groupSize,
  groupSummary,
  isGroup,
  members as groupMembers,
  seeAllCount,
  sire as groupSire,
  step as groupStep,
  topEntries,
  type ListEntry,
} from "@/lib/group-batch";
import { eventIsAllDay, eventStartMillis, loadBatchBreedings, loadBreedingEvents, loadBreedingReadings } from "@/lib/stork-load";
import {
  addQuickLog,
  containsQuickLog,
  formatQuickLogs,
  kindOf,
  moveQuickLog,
  parseQuickLogs,
  quickLogCareKinds,
  QUICK_CHECK,
  QUICK_PROGESTERONE,
  QUICK_TEMP,
  removeQuickLog,
} from "@/lib/stork-quick-logs";
import { parseReadingValue, readingBody, readingKindLabel, readingUnit, type ReadingKind } from "@/lib/stork-reading";
import {
  KIND_DUE,
  KIND_HEAT,
  KIND_OTHER_DUE,
  KIND_PREGNANCY,
  KIND_RETURN_HEAT,
  KIND_ULTRASOUND,
  storkTimelineRows,
  windowBreedingId,
  windowDays,
  windowKind,
  windowMeaning,
  windowWhenLine,
} from "@/lib/stork-timeline";
import { buildStorkBand } from "@/lib/stork-band";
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
import {
  breedingActive,
  breedingId,
  breedingLabel,
  breedingWatching,
  canClose,
  canSetStatus,
  candidates,
  headerDueLine,
  nextUpLines,
  pillLabel,
  progress,
  progressLine,
  stageLabel,
  toGoLine,
  withSireLine,
  type BreedingLike,
} from "@/lib/stork-watch";
import { readDb, setActingKey } from "@/lib/supabase";
import { isMedicationKind } from "@/lib/today-board";
import type { TimelineRow } from "@/lib/timeline";
import type { PetRow } from "@/lib/types";
import {
  closeBreeding,
  deleteBreeding,
  insertBreeding,
  reopenBreeding,
  saveBreeding,
  saveBreedingAppointment,
  deletePregCheck,
  saveBreedingNote,
  savePregCheck,
} from "@/lib/writes";

const VIEW_KEY = "mff.stork.timeline_view";
const UNIT_KEY = "mff.stork.temp_unit";
const TIMELINE_LEGEND =
  "Drag to scroll, pinch or tap Year / Month / Week / Day to zoom. Rows: her pregnancy, the due window (and a second breeding's, until a check says which took), the heat she was bred on, the return-to-heat watch, suggested ultrasound windows, appointments, and one row of check and reading markers. The red line is today.";

type SheetKind = "edit" | "check" | "note" | "appt" | "close" | "reading" | "logs" | "legend" | "window" | "stack" | "add" | "event" | "photo" | "document" | "delete-breeding" | "list" | "group" | "check-delete" | "";

export function StorkWatch() {
  const query = useQuery({ queryKey: ["breedings"], queryFn: loadBreedings });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const client = useQueryClient();
  const canWrite = useBreedingWrite();
  const canLogCare = useCareWrite();
  const [openId, setOpenId] = useState("");
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const [undo, setUndo] = useState<{ id: string; text: string } | null>(null);
  const cards = breedingCardRows(query.data?.rows ?? [], new Date());
  const open = (query.data?.rows ?? []).find((row) => String(row.id) === openId);
  const females = (pets.data ?? []).filter((pet) => femaleEligible(pet));
  const males = (pets.data ?? []).filter((pet) => String(pet.sex ?? "").toLowerCase() === "male" && !pet.deceased && !pet.archived);

  function saved(text: string) {
    setMessage(text);
    void client.invalidateQueries({ queryKey: ["breedings"] });
    void client.invalidateQueries({ queryKey: ["preg-checks"] });
    void client.invalidateQueries({ queryKey: ["breeding-notes"] });
    void client.invalidateQueries({ queryKey: ["stork-readings"] });
    void client.invalidateQueries({ queryKey: ["stork-events"] });
    void client.invalidateQueries({ queryKey: ["dashboard"] });
    void client.invalidateQueries({ queryKey: ["logs"] });
  }

  return (
    <div data-screen="stork-watch">
      <div className="stork-brand">
        <FarmIcon name="stork" size={64} className="stork-brand-art" />
        <h1>Stork Watch</h1>
      </div>
      {open ? (
        <StorkHub
          row={open}
          allRows={query.data?.rows ?? []}
          pets={pets.data ?? []}
          canWrite={canWrite}
          canLogCare={canLogCare}
          females={females}
          males={males}
          onBack={() => setOpenId("")}
          onOpen={(id) => setOpenId(id)}
          onSaved={saved}
          undo={undo}
          setUndo={setUndo}
        />
      ) : (
        <div className="stork-list">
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
                    <StorkPill kind={card.kind} label={row ? storkPill(row, new Date()) : card.kind} />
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
        </div>
      )}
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
  const gate = useWriteGate();
  return breedingWriteAllowed(gate);
}

function useCareWrite(): boolean {
  const gate = useWriteGate();
  return logManyWriteAllowed(gate);
}

function useWriteGate() {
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
  return {
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key,
  };
}

function StorkHub({
  row,
  allRows,
  pets,
  canWrite,
  canLogCare,
  females,
  males,
  onBack,
  onOpen,
  onSaved,
  undo,
  setUndo,
}: {
  row: Record<string, unknown>;
  allRows: Record<string, unknown>[];
  pets: PetRow[];
  canWrite: boolean;
  canLogCare: boolean;
  females: { id: string; name: string }[];
  males: { id: string; name: string }[];
  onBack: () => void;
  onOpen: (id: string) => void;
  onSaved: (message: string) => void;
  undo: { id: string; text: string } | null;
  setUndo: (value: { id: string; text: string } | null) => void;
}) {
  const client = useQueryClient();
  const id = String(row.id);
  const petId = textOf(row, ["female_pet_id"]);
  const pet = pets.find((item) => item.id === petId);
  const hers = allRows.filter((item) => textOf(item, ["female_pet_id"]) === petId);
  const cand = candidates(row, hers);
  const today = todayIso();
  const p = progress(row, today);
  const watching = breedingWatching(row);
  const checks = useQuery({ queryKey: ["preg-checks", id], queryFn: () => loadPregChecks(id), enabled: Boolean(id) });
  const notes = useQuery({ queryKey: ["breeding-notes", id], queryFn: () => loadBreedingNotes(id), enabled: Boolean(id) });
  const readings = useQuery({
    queryKey: ["stork-readings", petId, dateOnly(row.bred_start)],
    queryFn: () => loadBreedingReadings(petId, dateOnly(row.bred_start)),
    enabled: Boolean(petId),
  });
  const events = useQuery({ queryKey: ["stork-events", id], queryFn: () => loadBreedingEvents(id), enabled: Boolean(id) });
  const batchId = String(row.batch_id ?? "").trim();
  const nameOf = useCallback(
    (item: BreedingLike) => {
      const femaleId = String(item.female_pet_id ?? "");
      return pets.find((pet) => pet.id === femaleId)?.name || textOf(item as Record<string, unknown>, ["female_name"]);
    },
    [pets],
  );
  const loadedGroup = useMemo(
    () => groupMembers(allRows as BreedingLike[], batchId, nameOf),
    [allRows, batchId, nameOf],
  );
  const needBatchFetch = isGroup(row as BreedingLike) && loadedGroup.length < Math.max(2, groupSize(row as BreedingLike));
  const batchQuery = useQuery({
    queryKey: ["stork-batch", batchId],
    queryFn: () => loadBatchBreedings(batchId),
    enabled: Boolean(batchId) && needBatchFetch,
  });
  const group = useMemo(() => {
    const source = batchQuery.data?.rows?.length ? (batchQuery.data.rows as BreedingLike[]) : (allRows as BreedingLike[]);
    return groupMembers(source, batchId, nameOf);
  }, [allRows, batchId, batchQuery.data, nameOf]);
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const photo = useQuery({
    queryKey: ["photo", pet?.photo_thumb_path],
    queryFn: () => readDb().petPhotoUrl(pet?.photo_thumb_path ?? null),
    enabled: Boolean(pet?.photo_thumb_path) && !readPreview(),
  });
  const [sheet, setSheet] = useState<SheetKind>("");
  const [view, setView] = useState<"band" | "full">("full");
  const [tokens, setTokens] = useState<string[]>(["check", "temp", "prog", "care:feed", "care:water"]);
  const [windowRow, setWindowRow] = useState<TimelineRow | null>(null);
  const [stackItems, setStackItems] = useState<StackItem[]>([]);
  const [listSheet, setListSheet] = useState<{
    title: string;
    empty: string;
    rows: ListEntry[];
    add?: () => void;
    addLabel?: string;
    groupBy: number;
  } | null>(null);
  const [eventRow, setEventRow] = useState<Record<string, unknown> | null>(null);
  const [readingPreset, setReadingPreset] = useState<ReadingKind>("temperature");
  const [apptWhen, setApptWhen] = useState("");
  const name = pet?.name || textOf(row, ["female_name"], "Breeding");
  const checkRows = checks.data?.rows ?? [];
  const eventRows = events.data?.rows ?? [];
  const readingRows = readings.data?.rows ?? [];
  const timelineEvents = eventRows.map((item) => ({
    id: String(item.id ?? ""),
    title: textOf(item, ["summary"]),
    icon: textOf(item, ["icon"]),
    allDay: eventIsAllDay(item),
    startMillis: eventStartMillis(item),
  }));
  const band = useMemo(() => {
    const next = buildStorkBand(row, pet, checkRows, timelineEvents, Date.now());
    if (!next) return next;
    next.bredLabel = `Bred ${shortDate(isoFromMillis(next.bred))}`;
    const dueStartIso = isoFromMillis(next.dueStart);
    const dueEndIso = isoFromMillis(next.dueEnd);
    next.dueLabel = next.dueStart === next.dueEnd ? `Due ${shortDate(dueStartIso)}` : `Due ${shortDate(dueStartIso)} to ${shortDate(dueEndIso)}`;
    return next;
  }, [row, pet, checkRows, timelineEvents]);
  const timelineRows = useMemo(
    () =>
      storkTimelineRows(row, cand, pet, checkRows, readingRows, timelineEvents, {
        pregnancy: "Pregnancy",
        due: "Due window",
        otherDue: "Due if %s took",
        heat: "Bred heat",
        returnHeat: "Return-to-heat watch",
        ultrasound: "Ultrasound window",
        marks: "Checks and readings",
        breeding: (item) => breedingLabel(item),
      }),
    [row, cand, pet, checkRows, readingRows, timelineEvents],
  );
  const careKinds = useMemo(
    () =>
      quickLogCareKinds(
        (plans.data ?? []).filter((plan) => String(plan.pet_id) === petId).map((plan) => String(plan.kind ?? "")),
        isMedicationKind,
      ),
    [plans.data, petId],
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      setView(saved === "band" ? "band" : "full");
      const line = window.localStorage.getItem(quickKey(petId));
      setTokens(parseQuickLogs(line, careKinds));
    } catch {
      setTokens(parseQuickLogs(null, careKinds));
    }
  }, [petId, careKinds]);

  const next = nextUpLines({
    row,
    progress: p,
    female: pet,
    events: timelineEvents.map((item) => ({ id: item.id, title: item.title, startMillis: item.startMillis })),
    checks: checkRows,
    today,
  });

  const saveTokens = useCallback(
    (nextTokens: string[] | null) => {
      const value = nextTokens == null ? parseQuickLogs(null, careKinds) : nextTokens;
      setTokens(value);
      try {
        if (nextTokens == null) window.localStorage.removeItem(quickKey(petId));
        else window.localStorage.setItem(quickKey(petId), formatQuickLogs(value));
      } catch {
        /* ignore */
      }
    },
    [careKinds, petId],
  );

  function openWindow(item: TimelineRow) {
    setWindowRow(item);
    setSheet("window");
  }

  function stackTap(from: number, to: number): boolean {
    const items: StackItem[] = [];
    for (const event of eventRows) {
      const at = eventIsAllDay(event) ? dayStart(eventStartMillis(event)) : eventStartMillis(event);
      if (at >= from && at < to) {
        items.push({
          title: textOf(event, ["summary"]),
          sub: eventWhen(event),
          open: () => {
            setEventRow(event);
            setSheet("event");
          },
        });
      }
    }
    for (const check of checkRows) {
      const at = startMillis(check.checked_on);
      if (at > 0 && at >= from && at < to) {
        items.push({
          title: `Pregnancy check · ${labelOf(CHECK_RESULTS, textOf(check, ["result"]))}`,
          sub: textOf(check, ["checked_on"]),
          open: () => setSheet("check"),
        });
      }
    }
    for (const log of readingRows) {
      const at = Date.parse(String(log.happened_at ?? log.created_at ?? ""));
      if (at >= from && at < to) {
        items.push({
          title: textOf(log, ["body"]) || kindLabel(textOf(log, ["kind"])),
          sub: mediumDate(String(log.happened_at ?? "").slice(0, 10)),
          open: () => {
            setEventRow(log);
            setSheet("event");
          },
        });
      }
    }
    if (items.length === 0) return false;
    if (items.length === 1) {
      items[0].open();
      return true;
    }
    setStackItems(items);
    setSheet("stack");
    return true;
  }

  function bandTap(day: number, reach: number) {
    if (stackTap(day - reach, day + DAY_MS + reach)) return;
    let best: TimelineRow | null = null;
    for (const item of timelineRows) {
      if (!item.itemId || item.windowStart > day || item.windowEnd + DAY_MS <= day) continue;
      const pregnancy = windowKind(item.itemId) === KIND_PREGNANCY;
      if (
        !best ||
        (!pregnancy &&
          (item.windowEnd - item.windowStart < best.windowEnd - best.windowStart || windowKind(best.itemId) === KIND_PREGNANCY))
      ) {
        best = item;
      }
    }
    if (best) openWindow(best);
  }

  function onTimelineTap(item: TimelineRow) {
    if (item.strip) {
      stackTap(item.hitFrom || item.windowStart, item.hitTo || item.windowEnd + 1);
      return;
    }
    if (item.layer === 1 && item.planId) {
      const day = dayStart(item.windowStart);
      if (!stackTap(day, day + DAY_MS)) {
        const found = eventRows.find((event) => String(event.id) === item.planId);
        if (found) {
          setEventRow(found);
          setSheet("event");
        }
      }
      return;
    }
    if (item.itemId) openWindow(item);
  }

  async function logCare(kind: string) {
    if (!petId || !canLogCare) return;
    const result = await saveCareLog(
      { petId, kind, title: kindLabel(kind), action: "given", dueAt: new Date().toISOString() },
      Boolean(readPreview()),
    );
    if (result.ok) {
      setUndo({ id: result.id, text: "Done" });
      onSaved("Done");
    } else onSaved(result.message);
  }

  const history = hers.filter((item) => String(item.id) !== id);
  const groupPrev = groupStep(group, id, -1);
  const groupNext = groupStep(group, id, 1);
  const showGroup = isGroup(row as BreedingLike) && Boolean(batchId);

  function openList(title: string, empty: string, rows: ListEntry[], add?: () => void, addLabel?: string, groupBy = BY_NONE) {
    setListSheet({ title, empty, rows, add, addLabel, groupBy });
    setSheet("list");
  }

  const checkEntries: ListEntry[] = checkRows.map((check) => ({
    id: String(check.id),
    title: `${labelOf(CHECK_METHODS, textOf(check, ["method"]))} · ${labelOf(CHECK_RESULTS, textOf(check, ["result"]))}`,
    sub: textOf(check, ["checked_on"]),
    dueMillis: startMillis(check.checked_on),
    done: true,
    onOpen: () => {
      setEventRow(check as Record<string, unknown>);
      setSheet("event");
    },
  }));
  const readingEntries: ListEntry[] = readingRows.map((log) => ({
    id: String(log.id),
    title: textOf(log, ["body"]) || kindLabel(textOf(log, ["kind"])),
    sub: mediumDate(String(log.happened_at ?? "").slice(0, 10)),
    dueMillis: Date.parse(String(log.happened_at ?? log.created_at ?? "")) || 0,
    done: true,
    kind: kindLabel(textOf(log, ["kind"])),
    onOpen: () => {
      setEventRow(log);
      setSheet("event");
    },
  }));
  const eventEntries: ListEntry[] = eventRows.map((event) => ({
    id: String(event.id),
    title: textOf(event, ["summary"]),
    sub: eventWhen(event),
    dueMillis: eventStartMillis(event),
    done: eventStartMillis(event) > 0 && eventStartMillis(event) < startMillis(today),
    onOpen: () => {
      setEventRow(event);
      setSheet("event");
    },
  }));
  const noteEntries: ListEntry[] = (notes.data?.rows ?? []).map((note) => ({
    id: String(note.id),
    title: textOf(note, ["body"]),
    sub: mediumDate(String(note.created_at ?? "").slice(0, 10)),
    dueMillis: Date.parse(String(note.created_at ?? "")) || 0,
    done: true,
    onOpen: () => {
      setEventRow(note);
      setSheet("event");
    },
  }));
  const historyEntries: ListEntry[] = history.map((item) => ({
    id: String(item.id),
    title: breedingLabel(item),
    sub: pillLabel(progress(item, today).pill),
    dueMillis: startMillis(dateOnly(item.bred_start)),
    done: true,
    onOpen: () => onOpen(String(item.id)),
  }));

  return (
    <div className="stork-hub">
      <button type="button" className="stork-back" onClick={onBack}>
        ← Back
      </button>
      {showGroup ? (
        <div className="stork-group-row">
          <button
            type="button"
            className="stork-group-step is-back"
            aria-label="Previous female in the group"
            disabled={!groupPrev || !String(groupPrev.female_pet_id ?? "")}
            onClick={() => groupPrev && onOpen(String(groupPrev.id))}
          >
            <FarmIcon name="chevron_right" size={24} />
          </button>
          <button type="button" className="stork-group-label" onClick={() => setSheet("group")} aria-label="Open the group breeding">
            {groupLine(group, row as BreedingLike)}
          </button>
          <button
            type="button"
            className="stork-group-step"
            aria-label="Next female in the group"
            disabled={!groupNext || !String(groupNext.female_pet_id ?? "")}
            onClick={() => groupNext && onOpen(String(groupNext.id))}
          >
            <FarmIcon name="chevron_right" size={24} />
          </button>
        </div>
      ) : null}
      <section className="card">
        <div className="stork-corner">
          <span className="stork-corner-gap" />
          <StorkPill kind={p.pill.replace("_", "-")} label={pillLabel(p.pill)} />
        </div>
        {petId ? (
          <a className="stork-pet-row" href={withPreview(`/app/animals/${petId}/`)} aria-label={`Open ${name}'s page`}>
            <PetFace photo={photo.data} name={name} />
            <span className="stork-pet-copy">
              <strong className="block text-xl">{name}</strong>
              <span className="block text-sm text-muted">{withSireLine(row)}</span>
            </span>
            <FarmIcon name="chevron_right" size={24} className="stork-pet-chevron" />
          </a>
        ) : (
          <div className="stork-pet-row">
            <PetFace photo={photo.data} name={name} />
            <span className="stork-pet-copy">
              <strong className="block text-xl">{name}</strong>
              <span className="block text-sm text-muted">{withSireLine(row)}</span>
            </span>
          </div>
        )}
        {p.pill === "delivered" ? (
          <p>
            {Number(row.offspring_count) > 0
              ? `Delivered ${mediumDate(dateOnly(row.outcome_date))} · ${Number(row.offspring_count)} babies`
              : `Delivered ${mediumDate(dateOnly(row.outcome_date))}`}
          </p>
        ) : null}
        {p.pill === "open" ? <p>Open: this breeding didn't take.</p> : null}
        {p.pill !== "delivered" && p.pill !== "open" && p.total > 0 ? (
          <>
            <p>
              <strong>{progressLine(p)}</strong>
            </p>
            <p>{toGoLine(p)}</p>
            <div className="stork-progress" aria-hidden="true">
              <span style={{ width: `${p.percent}%` }} />
            </div>
          </>
        ) : null}
        {p.pill !== "delivered" && p.pill !== "open" && p.total <= 0 ? (
          <>
            <p>
              <strong>{progressLine(p)}</strong>
            </p>
            <p className="text-sm text-muted">Due date not known yet. Edit the breeding to add one.</p>
          </>
        ) : null}
        {headerDueLine(row) ? <p className="text-sm text-muted">{headerDueLine(row)}</p> : null}
        {cand.length > 1 ? (
          <p>
            Two breedings may be this pregnancy: {cand.map((item) => breedingLabel(item)).join(" and ")}. A pregnancy check marks which one took. Both due
            windows show until then.
          </p>
        ) : null}
        {textOf(row, ["closed_on"]) ? <p className="text-sm text-muted">Pregnancy closed {mediumDate(dateOnly(row.closed_on))}</p> : null}
        {canWrite && canClose(row) ? (
          <button type="button" className="btn" onClick={() => setSheet("close")}>
            Close pregnancy
          </button>
        ) : null}
        {canWrite ? (
          <button type="button" className="btn danger" onClick={() => setSheet("delete-breeding")}>
            {BREEDING_DELETE}
          </button>
        ) : null}
      </section>
      {watching && breedingActive(row) ? (
        <section className="card stork-next">
          <h2>Next up</h2>
          {next.length === 0 ? <p className="text-sm text-muted">Nothing planned yet. Add an appointment or log a pregnancy check.</p> : null}
          {next.map((line, index) => (
            <p key={`${line.text}-${index}`}>
              {line.text}
              {line.action === "schedule" && canWrite ? (
                <>
                  {" "}
                  <button
                    type="button"
                    className="btn alt"
                    onClick={() => {
                      setApptWhen(line.when || today);
                      setSheet("appt");
                    }}
                  >
                    Schedule
                  </button>
                </>
              ) : null}
            </p>
          ))}
        </section>
      ) : null}
      {dateOnly(row.bred_start) ? (
        <section className="card">
          <div className="stork-card-head">
            <h2>Timeline</h2>
            <button type="button" className="stork-icon-btn" aria-label="Timeline, info" onClick={() => setSheet("legend")}>
              <FarmIcon name="info" size={22} />
            </button>
          </div>
          {band ? (
            <SelectField
              label="Timeline view"
              value={view}
              onChange={(value) => {
                const nextView = value === "band" ? "band" : "full";
                setView(nextView);
                try {
                  window.localStorage.setItem(VIEW_KEY, nextView);
                } catch {
                  /* ignore */
                }
              }}
              options={[
                { value: "band", label: "Pregnancy" },
                { value: "full", label: "Full timeline" },
              ]}
            />
          ) : null}
          {view === "band" && band ? (
            <>
              <StorkBandView band={band} onDayTap={bandTap} />
              <p className="text-sm text-muted">Pinch to zoom, drag to move. Tap the band for details.</p>
            </>
          ) : (
            <TimelineView rows={timelineRows} nowMillis={Date.now()} onTap={onTimelineTap} />
          )}
        </section>
      ) : null}
      {canWrite && watching ? (
        <section className="card">
          <div className="stork-card-head">
            <h2>Quick logs</h2>
            <button type="button" className="stork-icon-btn" aria-label="Edit quick logs" onClick={() => setSheet("logs")}>
              <FarmIcon name="edit" size={20} />
            </button>
          </div>
          {tokens.length === 0 ? <p className="text-sm text-muted">No quick logs yet. Tap the pencil to add some.</p> : null}
          <div className="stork-tiles">
            {tokens.map((token) => {
              const tile = tileFor(token, { active: breedingActive(row), canLogCare });
              if (!tile) return null;
              return (
                <button
                  key={token}
                  type="button"
                  className="stork-tile"
                  onClick={() => {
                    if (token === QUICK_CHECK) setSheet("check");
                    else if (token === QUICK_TEMP) {
                      setReadingPreset("temperature");
                      setSheet("reading");
                    } else if (token === QUICK_PROGESTERONE) {
                      setReadingPreset("progesterone");
                      setSheet("reading");
                    } else void logCare(kindOf(token));
                  }}
                >
                  <FarmIcon name={tile.icon} size={22} />
                  {tile.label}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
      <button type="button" className="card w-full text-left" onClick={() => canWrite && setSheet("edit")}>
        <strong>Breeding details</strong>
        <span className="block text-sm text-muted">Dates, father, status, delivered</span>
      </button>
      {!canWrite ? <p className="card">You can see this pregnancy but not change it.</p> : null}
      <ListCard
        title="Pregnancy checks"
        empty="No pregnancy checks yet."
        rows={checkEntries}
        onAdd={canWrite && breedingActive(row) ? () => setSheet("check") : undefined}
        addLabel="Add check"
        onSeeAll={() =>
          openList(
            "Pregnancy checks",
            "No pregnancy checks yet.",
            checkEntries,
            canWrite && breedingActive(row) ? () => setSheet("check") : undefined,
            "Add check",
            BY_NONE,
          )
        }
      />
      <ListCard
        title="Temperature and progesterone"
        empty="No readings yet. Some animals' temperature drops shortly before birth; ask your vet what to watch for."
        rows={readingEntries}
        onAdd={canWrite ? () => { setReadingPreset("temperature"); setSheet("reading"); } : undefined}
        addLabel="Log a reading"
        onSeeAll={() =>
          openList(
            "Temperature and progesterone",
            "No readings yet. Some animals' temperature drops shortly before birth; ask your vet what to watch for.",
            readingEntries,
            canWrite ? () => { setReadingPreset("temperature"); setSheet("reading"); } : undefined,
            "Log a reading",
            BY_KIND,
          )
        }
      />
      <ListCard
        title="Appointments"
        empty="No appointments yet."
        rows={eventEntries}
        onAdd={canWrite ? () => setSheet("appt") : undefined}
        addLabel="Add appointment"
        onSeeAll={() =>
          openList(
            "Appointments",
            "No appointments yet.",
            eventEntries,
            canWrite ? () => setSheet("appt") : undefined,
            "Add appointment",
            BY_STATUS,
          )
        }
      />
      <ListCard
        title="Notes"
        empty="No notes for this pregnancy yet."
        rows={noteEntries}
        onAdd={canWrite ? () => setSheet("note") : undefined}
        addLabel="Add note"
        onSeeAll={() =>
          openList(
            "Notes",
            "No notes for this pregnancy yet.",
            noteEntries,
            canWrite ? () => setSheet("note") : undefined,
            "Add note",
            BY_NONE,
          )
        }
      />
      <ListCard
        title="Breeding History"
        empty="None yet"
        rows={historyEntries}
        onSeeAll={() => openList("Breeding History", "None yet", historyEntries, undefined, undefined, BY_NONE)}
      />
      {canWrite && watching ? (
        <button type="button" className="btn stork-fab" onClick={() => setSheet("add")}>
          + Add
        </button>
      ) : null}
      {undo ? (
        <div className="mff-snack" role="status">
          <span>{undo.text}</span>
          <button
            type="button"
            onClick={() => {
              const idToUndo = undo.id;
              setUndo(null);
              void deleteCareLog(idToUndo, Boolean(readPreview())).then((result) => onSaved(result.ok ? "Undone" : result.message));
            }}
          >
            Undo
          </button>
        </div>
      ) : null}

      {sheet === "edit" ? (
        <BreedingForm females={females} males={males} initial={row} nested onClose={() => setSheet("")} onSaved={(text) => { setSheet(""); onSaved(text); }} />
      ) : null}
      {sheet === "check" ? <CheckForm nested row={row} candidates={cand} onClose={() => setSheet("")} onSaved={(text) => { setSheet(""); onSaved(text); }} /> : null}
      {sheet === "note" ? <NoteForm nested breedingId={id} onClose={() => setSheet("")} onSaved={(text) => { setSheet(""); onSaved(text); }} /> : null}
      {sheet === "appt" ? (
        <ApptForm nested row={row} presetDate={apptWhen} onClose={() => { setSheet(""); setApptWhen(""); }} onSaved={(text) => { setSheet(""); setApptWhen(""); onSaved(text); }} />
      ) : null}
      {sheet === "reading" ? (
        <ReadingForm
          petId={petId}
          preset={readingPreset}
          onClose={() => setSheet("")}
          onSaved={(idSaved, text) => {
            setSheet("");
            setUndo({ id: idSaved, text });
            onSaved(text);
          }}
        />
      ) : null}
      {sheet === "logs" ? (
        <QuickLogsEditor
          petName={name}
          tokens={tokens}
          careKinds={careKinds}
          canLogCare={canLogCare}
          onChange={saveTokens}
          onClose={() => setSheet("")}
        />
      ) : null}
      {sheet === "legend" ? (
        <FormPopup title="Timeline" front onClose={() => setSheet("")}>
          <p>{TIMELINE_LEGEND}</p>
        </FormPopup>
      ) : null}
      {sheet === "window" && windowRow ? (
        <WindowSheet
          row={windowRow}
          hub={row}
          progress={p}
          canWrite={canWrite}
          onClose={() => setSheet("")}
          onSchedule={() => {
            setApptWhen(today);
            setSheet("appt");
          }}
          onCheck={() => setSheet("check")}
          onTemp={() => {
            setReadingPreset("temperature");
            setSheet("reading");
          }}
          onEdit={() => setSheet("edit")}
          onOpenOther={(otherId) => {
            setSheet("");
            onOpen(otherId);
          }}
        />
      ) : null}
      {sheet === "stack" ? (
        <FormPopup title={`${stackItems.length} things here`} front onClose={() => setSheet("")}>
          {stackItems.map((item, index) => (
            <button
              key={`${item.title}-${index}`}
              type="button"
              className="w-full text-left"
              onClick={() => {
                setSheet("");
                item.open();
              }}
            >
              <strong className="block">{item.title}</strong>
              <span className="text-sm text-muted">{item.sub}</span>
            </button>
          ))}
        </FormPopup>
      ) : null}
      {sheet === "event" && eventRow ? (
        <FormPopup
          title={isPregCheck(eventRow) ? "Pregnancy check" : textOf(eventRow, ["summary", "body", "kind", "method"], "Details")}
          front
          onClose={() => setSheet("")}
        >
          <p>{eventWhen(eventRow) || mediumDate(String(eventRow.happened_at ?? eventRow.starts_at ?? eventRow.checked_on ?? eventRow.created_at ?? "").slice(0, 10))}</p>
          {textOf(eventRow, ["method"]) ? <p>{labelOf(CHECK_METHODS, textOf(eventRow, ["method"]))}</p> : null}
          {textOf(eventRow, ["result"]) ? <p>{labelOf(CHECK_RESULTS, textOf(eventRow, ["result"]))}</p> : null}
          {textOf(eventRow, ["vet"]) ? <p>{textOf(eventRow, ["vet"])}</p> : null}
          {textOf(eventRow, ["notes", "description"]) ? <p>{textOf(eventRow, ["notes", "description"])}</p> : null}
          {canWrite && isPregCheck(eventRow) ? (
            <button type="button" className="btn danger" onClick={() => setSheet("check-delete")}>
              Delete check
            </button>
          ) : null}
        </FormPopup>
      ) : null}
      {sheet === "check-delete" && eventRow ? (
        <FormPopup title="Delete this check?" front onClose={() => setSheet("event")}>
          <p>This check leaves the list.</p>
          <button
            type="button"
            className="btn danger"
            onClick={() =>
              void deletePregCheck(String(eventRow.id)).then((result) => {
                if (result.ok) {
                  setSheet("");
                  setEventRow(null);
                  client.invalidateQueries({ queryKey: ["preg-checks", id] });
                  onSaved("Deleted");
                } else onSaved(result.message);
              })
            }
          >
            Delete check
          </button>
          <button type="button" className="btn alt" onClick={() => setSheet("event")}>
            Cancel
          </button>
        </FormPopup>
      ) : null}
      {sheet === "list" && listSheet ? (
        <SeeAllPanel
          title={listSheet.title}
          empty={listSheet.empty}
          entries={listSheet.rows}
          listKey={`stork_${listSheet.title}`}
          groupBy={listSheet.groupBy}
          addLabel={listSheet.addLabel}
          onAdd={listSheet.add}
          doneLabel="Past"
          onClose={() => {
            setSheet("");
            setListSheet(null);
          }}
        />
      ) : null}
      {sheet === "group" ? (
        <GroupSheet
          members={group}
          currentId={id}
          pets={pets}
          canWrite={canWrite}
          onClose={() => setSheet("")}
          onOpenFemale={(breedingId) => {
            setSheet("");
            onOpen(breedingId);
          }}
          onStatus={(breedingId, status) => {
            void saveBreeding(breedingId, { status }).then((result) => {
              if (result.ok) {
                client.invalidateQueries({ queryKey: ["breedings"] });
                client.invalidateQueries({ queryKey: ["stork-batch"] });
                onSaved(status === "confirmed" ? "Pregnant" : "Open");
              } else onSaved(result.message);
            });
          }}
        />
      ) : null}
      {sheet === "add" ? (
        <FormPopup title="Add or log" front onClose={() => setSheet("")}>
          <button type="button" className="btn" onClick={() => setSheet("check")}>Log pregnancy check</button>
          <button type="button" className="btn" onClick={() => { setReadingPreset("temperature"); setSheet("reading"); }}>Log temperature</button>
          <button type="button" className="btn" onClick={() => setSheet("appt")}>Add appointment</button>
          <button type="button" className="btn" onClick={() => setSheet("note")}>Add note</button>
          {canLogCare ? (
            <>
              <button type="button" className="btn" onClick={() => void logCare("feed")}>Feed</button>
              <button type="button" className="btn" onClick={() => void logCare("water")}>Water</button>
            </>
          ) : null}
          <button type="button" className="btn alt" onClick={() => setSheet("photo")}>Photo</button>
          <button type="button" className="btn alt" onClick={() => setSheet("document")}>Document</button>
        </FormPopup>
      ) : null}
      {sheet === "photo" ? (
        <FormPopup title="Photo" front onClose={() => setSheet("")}>
          <label className="btn quiet mff-file">
            Choose a photo
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file || !petId) return;
                void encodeJpeg(file).then((jpeg) => {
                  if (!jpeg) return;
                  void uploadGalleryPhoto(petId, jpeg, Boolean(readPreview())).then((result) => {
                    setSheet("");
                    onSaved(result.ok ? "Photo added." : result.message);
                  });
                });
              }}
            />
          </label>
        </FormPopup>
      ) : null}
      {sheet === "document" && petId ? (
        <FormPopup title="Document" front onClose={() => setSheet("")}>
          <DocumentUpload petId={petId} />
        </FormPopup>
      ) : null}
      {sheet === "delete-breeding" ? (
        <ConfirmDelete
          title={BREEDING_DELETE}
          message={BREEDING_DELETE_CONFIRM}
          action={BREEDING_DELETE}
          onClose={() => setSheet("")}
          onConfirm={() => {
            void deleteBreeding(id).then((result) => {
              setSheet("");
              if (result.ok) {
                client.invalidateQueries({ queryKey: ["breedings"] });
                onSaved("Deleted");
              } else onSaved(result.message);
            });
          }}
        />
      ) : null}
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
    </div>
  );
}

type StackItem = { title: string; sub: string; open: () => void };

function ListCard({
  title,
  empty,
  rows,
  onAdd,
  onSeeAll,
}: {
  title: string;
  empty: string;
  rows: ListEntry[];
  onAdd?: () => void;
  addLabel?: string;
  onSeeAll: () => void;
}) {
  const shown = topEntries(rows, CARD_ROWS, Date.now());
  return (
    <section className="card stork-list-card" onClick={onSeeAll}>
      <div className="stork-card-head">
        <h3>{title}</h3>
        {onAdd ? (
          <button type="button" className="stork-icon-btn" aria-label={`Add to ${title}`} onClick={(event) => { event.stopPropagation(); onAdd(); }}>
            <FarmIcon name="add" size={20} />
          </button>
        ) : null}
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      {shown.map((row) =>
        row.onOpen ? (
          <button
            key={row.id}
            type="button"
            className={`stork-list-row${row.overdue ? " is-overdue" : ""}`}
            onClick={(event) => {
              event.stopPropagation();
              row.onOpen?.();
            }}
          >
            <strong>{row.title}</strong>
            {row.sub ? <span className="block text-sm text-muted">{row.sub}</span> : null}
          </button>
        ) : (
          <p key={row.id} className={`stork-list-row${row.overdue ? " is-overdue" : ""}`}>
            <strong>{row.title}</strong>
            {row.sub ? <span className="block text-sm text-muted">{row.sub}</span> : null}
          </p>
        ),
      )}
      {rows.length > CARD_ROWS ? (
        <button
          type="button"
          className="stork-see-all"
          onClick={(event) => {
            event.stopPropagation();
            onSeeAll();
          }}
        >
          {seeAllCount(rows.length)}
        </button>
      ) : null}
    </section>
  );
}

function GroupSheet({
  members,
  currentId,
  pets,
  canWrite,
  onClose,
  onOpenFemale,
  onStatus,
}: {
  members: BreedingLike[];
  currentId: string;
  pets: PetRow[];
  canWrite: boolean;
  onClose: () => void;
  onOpenFemale: (id: string) => void;
  onStatus: (id: string, status: "confirmed" | "lost") => void;
}) {
  const male = groupSire(members);
  const from = exposureStart(members);
  const to = exposureEnd(members);
  const dueFrom = groupDueStart(members);
  const dueTo = groupDueEnd(members) || dueFrom;
  const summary = groupSummary(countMembers(members));
  const faces = useQuery({
    queryKey: ["group-faces", members.map((item) => String(item.female_pet_id ?? "")).join(",")],
    queryFn: async () => {
      const db = readDb();
      const out: Record<string, string> = {};
      await Promise.all(
        pets.map(async (pet) => {
          const url = await db.petPhotoUrl(pet.photo_thumb_path ?? null);
          if (url) out[pet.id] = url;
        }),
      );
      return out;
    },
    enabled: pets.some((pet) => pet.photo_thumb_path) && !readPreview(),
  });
  return (
    <FormPopup title="Group breeding" front onClose={onClose}>
      <p>
        <strong>Male</strong>
        <span className="block">{male || "No male set"}</span>
      </p>
      {from ? (
        <p>{to ? `Together ${mediumDate(from)} – ${mediumDate(to)}` : `Together since ${mediumDate(from)} (still with them)`}</p>
      ) : null}
      {dueFrom ? <p>Group due {mediumDate(dueFrom)} – {mediumDate(dueTo)}</p> : null}
      <h3>
        Females ({members.length})
        {summary ? `  ·  ${summary}` : ""}
      </h3>
      {members.map((item) => {
        const femaleId = String(item.female_pet_id ?? "");
        const pet = pets.find((row) => row.id === femaleId);
        const name = pet?.name || textOf(item as Record<string, unknown>, ["female_name"], "Female");
        const current = String(item.id) === currentId;
        const status = String(item.status ?? "").toLowerCase();
        const ended = status === "lost" || status === "delivered";
        const showPregnant = canWrite && !ended && status !== "confirmed" && canSetStatus(status, "confirmed");
        const showOpen = canWrite && !ended && status !== "lost" && canSetStatus(status, "lost");
        return (
          <div key={String(item.id)} className={`stork-group-female${current ? " is-current" : ""}`}>
            <button
              type="button"
              className="stork-group-female-main"
              onClick={() => {
                if (current) {
                  onClose();
                  return;
                }
                onOpenFemale(String(item.id));
              }}
            >
              <PetFace photo={faces.data?.[femaleId]} name={name} size={40} />
              <span className="stork-group-female-copy">
                <strong className="block">{name}</strong>
                <span className="block text-sm text-muted">{groupFemaleLine(item)}</span>
              </span>
            </button>
            {showPregnant || showOpen ? (
              <span className="stork-group-quick">
                {showPregnant ? (
                  <button type="button" onClick={() => onStatus(String(item.id), "confirmed")}>
                    Pregnant
                  </button>
                ) : null}
                {showOpen ? (
                  <button type="button" onClick={() => onStatus(String(item.id), "lost")}>
                    Open
                  </button>
                ) : null}
              </span>
            ) : null}
          </div>
        );
      })}
    </FormPopup>
  );
}

function groupFemaleLine(row: BreedingLike): string {
  const status = String(row.status ?? "").toLowerCase();
  const parts = [
    status === "confirmed" ? "Pregnant" : status === "lost" ? "Open" : status === "delivered" ? "Delivered" : "Possible",
  ];
  if (status === "delivered") {
    const out = dateOnly(row.outcome_date);
    if (out) parts.push(mediumDate(out));
  } else if (status !== "lost") {
    const due = dateOnly(row.due_start);
    const end = dateOnly(row.due_end);
    if (due) {
      parts.push(!end || end === due ? `Due ${shortDate(due)}` : `Due ${shortDate(due)} – ${shortDate(end)}`);
      if (row.due_manual) parts.push("vet date");
    }
  }
  return parts.join(" · ");
}

function WindowSheet({
  row,
  hub,
  progress: p,
  canWrite,
  onClose,
  onSchedule,
  onCheck,
  onTemp,
  onEdit,
  onOpenOther,
}: {
  row: TimelineRow;
  hub: BreedingLike;
  progress: ReturnType<typeof progress>;
  canWrite: boolean;
  onClose: () => void;
  onSchedule: () => void;
  onCheck: () => void;
  onTemp: () => void;
  onEdit: () => void;
  onOpenOther: (id: string) => void;
}) {
  const from = isoFromMillis(row.windowStart);
  const to = isoFromMillis(row.windowEnd);
  const dates = from === to ? mediumDate(from) : `${mediumDate(from)} – ${mediumDate(to)}`;
  const days = windowDays(row);
  const kind = windowKind(row.itemId);
  const meaning = windowMeaning(kind);
  const when = windowWhenLine(from, to, todayIso());
  return (
    <FormPopup title={row.name} front onClose={onClose}>
      <p>
        <strong>{dates}</strong>
      </p>
      <p className="text-sm text-muted">{days === 1 ? "1 day" : `${days} days`}</p>
      {when ? <p className="text-sm text-muted">{when}</p> : null}
      {kind === KIND_PREGNANCY && p.total > 0 ? <p>{progressLine(p)}</p> : null}
      {meaning ? <p>{meaning}</p> : null}
      {kind === KIND_ULTRASOUND && canWrite && startMillis(to) >= startMillis(todayIso()) ? (
        <button type="button" className="btn" onClick={onSchedule}>
          Schedule
        </button>
      ) : null}
      {(kind === KIND_RETURN_HEAT || kind === KIND_ULTRASOUND) && canWrite && breedingActive(hub) ? (
        <button type="button" className="btn" onClick={onCheck}>
          Add check
        </button>
      ) : null}
      {kind === KIND_RETURN_HEAT && canWrite ? (
        <button type="button" className="btn" onClick={onTemp}>
          Temperature
        </button>
      ) : null}
      {kind === KIND_OTHER_DUE ? (
        <button type="button" className="btn" onClick={() => onOpenOther(windowBreedingId(row.itemId))}>
          Open that breeding
        </button>
      ) : null}
      {(kind === KIND_DUE || kind === KIND_HEAT || kind === KIND_PREGNANCY) && canWrite ? (
        <button type="button" className="btn" onClick={onEdit}>
          Breeding details
        </button>
      ) : null}
    </FormPopup>
  );
}

function QuickLogsEditor({
  petName,
  tokens,
  careKinds,
  canLogCare,
  onChange,
  onClose,
}: {
  petName: string;
  tokens: string[];
  careKinds: string[];
  canLogCare: boolean;
  onChange: (tokens: string[] | null) => void;
  onClose: () => void;
}) {
  const options = [QUICK_CHECK, QUICK_TEMP, QUICK_PROGESTERONE, ...(canLogCare ? careKinds.map((kind) => `care:${kind}`) : [])];
  const left = options.filter((option) => !containsQuickLog(tokens, option));
  return (
    <FormPopup title="Quick logs" front onClose={onClose}>
      <p className="text-sm text-muted">Saved for {petName} on this device. Changes apply right away.</p>
      <h3>Buttons, in order</h3>
      {tokens.length === 0 ? <p className="text-sm text-muted">No quick logs yet. Tap the pencil to add some.</p> : null}
      {tokens.map((token, index) => {
        const label = tokenLabel(token);
        return (
          <div key={`${token}-${index}`} className="stork-editor-row">
            <FarmIcon name={tileIcon(token)} size={20} />
            <span>{label}</span>
            <button type="button" className="stork-icon-btn" disabled={index === 0} aria-label={`Move ${label} up`} onClick={() => onChange(moveQuickLog(tokens, index, -1))}>
              ↑
            </button>
            <button type="button" className="stork-icon-btn" disabled={index === tokens.length - 1} aria-label={`Move ${label} down`} onClick={() => onChange(moveQuickLog(tokens, index, 1))}>
              ↓
            </button>
            <button type="button" className="stork-icon-btn" aria-label={`Remove ${label}`} onClick={() => onChange(removeQuickLog(tokens, index))}>
              ×
            </button>
          </div>
        );
      })}
      <h3>Add a button</h3>
      {left.length === 0 ? <p className="text-sm text-muted">Every log is already a button.</p> : null}
      {left.map((option) => (
        <button key={option} type="button" className="stork-editor-row w-full text-left" onClick={() => onChange(addQuickLog(tokens, option))}>
          <FarmIcon name={tileIcon(option)} size={20} />
          <span>Add {tokenLabel(option)}</span>
        </button>
      ))}
      <button type="button" className="btn alt" onClick={() => onChange(null)}>
        Reset to default
      </button>
    </FormPopup>
  );
}

function ReadingForm({
  petId,
  preset,
  onClose,
  onSaved,
}: {
  petId: string;
  preset: ReadingKind;
  onClose: () => void;
  onSaved: (id: string, message: string) => void;
}) {
  const [kind, setKind] = useState<ReadingKind>(preset);
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState<"f" | "c">("f");
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(UNIT_KEY);
      if (saved === "c" || saved === "f") setUnit(saved);
    } catch {
      /* ignore */
    }
  }, []);
  return (
    <FormPopup title="Log a reading" front onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = parseReadingValue(value);
          if (parsed == null) {
            setMessage("Type the reading.");
            return;
          }
          const unitText = readingUnit(kind, unit);
          if (kind === "temperature") {
            try {
              window.localStorage.setItem(UNIT_KEY, unit);
            } catch {
              /* ignore */
            }
          }
          const body = readingBody(kind, value.replace(",", ".").trim(), unitText);
          void saveCareLog(
            { petId, kind, title: body, action: "given", dueAt: new Date().toISOString() },
            Boolean(readPreview()),
          ).then((result) => {
            if (!result.ok) {
              setMessage(result.message);
              return;
            }
            onSaved(result.id, "Reading saved");
          });
        }}
      >
        <SelectField
          label="What did you measure?"
          value={kind}
          onChange={(next) => setKind(next === "progesterone" ? "progesterone" : "temperature")}
          options={[
            { value: "temperature", label: readingKindLabel("temperature") },
            { value: "progesterone", label: readingKindLabel("progesterone") },
          ]}
        />
        <label className="mt-3 block">
          Reading
          <input value={value} onChange={(event) => setValue(event.target.value)} className="mff-input" inputMode="decimal" />
        </label>
        {kind === "temperature" ? (
          <SelectField
            label="Unit"
            value={unit}
            onChange={(next) => setUnit(next === "c" ? "c" : "f")}
            options={[
              { value: "f", label: "°F" },
              { value: "c", label: "°C" },
            ]}
          />
        ) : (
          <p className="text-sm text-muted">ng/mL</p>
        )}
        <button type="submit" className="btn mt-3">
          Save reading
        </button>
        {message ? <p>{message}</p> : null}
      </form>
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
        <button type="submit" className="btn mt-3">
          Save
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function CheckForm({
  row,
  candidates: cand,
  nested,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  candidates?: BreedingLike[];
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
  const [took, setTook] = useState("");
  const [message, setMessage] = useState("");
  const picks = (cand ?? []).filter((item) => breedingId(item));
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
            ...(took ? { tookBreedingId: took } : {}),
          }).then((saved) => {
            if (!saved.ok) {
              setMessage(saved.message);
              return;
            }
            if (result === "pregnant") {
              void saveBreeding(took || String(row.id), { status: "confirmed", confirmed_on: checkedOn }).then(() => onSaved("Check saved"));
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
        {picks.length > 1 && result === "pregnant" ? (
          <SelectField
            label="Which breeding took?"
            value={took}
            onChange={setTook}
            options={[{ value: "", label: "Not sure yet" }, ...picks.map((item) => ({ value: breedingId(item), label: breedingLabel(item) }))]}
          />
        ) : null}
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
        <button type="submit" className="btn mt-3">
          Save check
        </button>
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
        <button type="submit" className="btn mt-3">
          Save note
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ApptForm({
  row,
  nested,
  presetDate,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  nested?: boolean;
  presetDate?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [kind, setKind] = useState("Ultrasound");
  const [name, setName] = useState("");
  const [when, setWhen] = useState(presetDate || "");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Add appointment" front={nested} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const summary = name.trim() || kind;
          const startsAt = when ? new Date(when.includes("T") ? when : `${when}T12:00:00`).toISOString() : "";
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
        <button type="submit" className="btn mt-3">
          Save appointment
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function StorkPill({ kind, label }: { kind: string; label: string }) {
  return (
    <span className={`stork-kind stork-kind-${kind}`}>
      <FarmIcon name="stork" size={16} />
      {label}
    </span>
  );
}

function isPregCheck(row: Record<string, unknown>): boolean {
  return Boolean(row.checked_on) && Boolean(row.method || row.result);
}

function PetFace({ photo, name, size = 56 }: { photo?: string | null; name: string; size?: number }) {
  const style = { width: size, height: size };
  return photo ? (
    <img src={photo} alt="" className="stork-avatar" style={style} />
  ) : (
    <span className="stork-avatar" style={style}>
      {name.slice(0, 1)}
    </span>
  );
}

function labelOf(options: readonly { value: string; label: string }[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

function isoFromMillis(millis: number): string {
  const d = new Date(millis);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function eventWhen(row: Record<string, unknown>): string {
  const start = String(row.starts_at ?? "");
  if (!start) return "";
  const day = mediumDate(start.slice(0, 10));
  if (eventIsAllDay(row) || !start.includes("T")) return day;
  const date = new Date(start);
  if (Number.isNaN(date.getTime())) return day;
  return `${shortDate(start.slice(0, 10))} · ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
}

function quickKey(petId: string): string {
  return `mff.stork.quick_logs_${petId || "local"}`;
}

function tokenLabel(token: string): string {
  if (token === QUICK_CHECK) return "Preg check";
  if (token === QUICK_TEMP) return "Temperature";
  if (token === QUICK_PROGESTERONE) return "Progesterone";
  return kindLabel(kindOf(token));
}

function tileIcon(token: string): string {
  if (token === QUICK_CHECK) return "stethoscope";
  if (token === QUICK_TEMP) return "thermometer";
  if (token === QUICK_PROGESTERONE) return "clipboard";
  return kindOf(token) || "clipboard";
}

function tileFor(token: string, opts: { active: boolean; canLogCare: boolean }): { label: string; icon: string } | null {
  if (token === QUICK_CHECK) return opts.active ? { label: "Preg check", icon: "stethoscope" } : null;
  if (token === QUICK_TEMP) return { label: "Temperature", icon: "thermometer" };
  if (token === QUICK_PROGESTERONE) return { label: "Progesterone", icon: "clipboard" };
  const kind = kindOf(token);
  if (!kind || !opts.canLogCare || isMedicationKind(kind)) return null;
  return { label: kindLabel(kind), icon: kind };
}
