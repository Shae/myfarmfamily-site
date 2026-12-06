"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { animalCards } from "@/lib/animal-card";
import {
  CHOOSE_PET,
  accessOut,
  animalsCsv,
  awayReasons,
  canExportHealth,
  grantHealthScope,
  countLine,
  daysLeftLabel,
  healthCsv,
  listTodayMarks,
  rowMenu,
  shareRoleLabel,
  sharedLine,
  storkFor,
  type CsvHealth,
  type ListMark,
} from "@/lib/animal-list-cell";
import { AddPetForm } from "@/components/AddPetForm";
import { FarmIcon } from "@/components/FarmIcon";
import { SelectField } from "@/components/SelectField";
import { Sheet } from "@/components/Sheet";
import {
  EMPTY_COPY,
  SORT_KEYS,
  SORT_LABELS,
  applyAnimalFilters,
  areaWithDescendants,
  caringPetIds,
  countdownLabel,
  currentFarmId,
  filterAnimals,
  filterChoices,
  grantActive,
  grantIncoming,
  normalizeOwnership,
  normalizeSort,
  onlyMinePets,
  ownedByLine,
  payloadFlag,
  payloadNumber,
  payloadText,
  searchMatches,
  type AnimalBucket,
  type ListPet,
  type Ownership,
  type SortKey,
} from "@/lib/animals";
import { loadAreas, loadBreedings } from "@/lib/farm-records";
import { sharedWithMe } from "@/lib/animal-own";
import {
  loadCarePlans,
  loadEvents,
  loadHousehold,
  loadMyPetShares,
  loadPetAccessGrants,
  loadPets,
  loadPlaceNames,
  loadPlan,
  loadStallPool,
  loadProfile,
  loadSessionUserId,
  loadTagIndex,
} from "@/lib/queries";
import { previewHealth, readPreview, withPreview } from "@/lib/preview";
import { animalGlyph, animalTypeKey } from "@/lib/type-icons";
import { canAddPet, countsTowardSlot, slotsFullMessage, stallPoolLimits, ADD_PET, RECEIVE_PETS, SLOTS_DISMISS, STORE, type SlotLimits } from "@/lib/add-pet";
import { acceptTransfer, restoreFromTrash } from "@/lib/writes";
import { readDb } from "@/lib/supabase";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "@/lib/time";
import type { HealthRow, PetRow } from "@/lib/types";
import { QueryState } from "./QueryState";

const SORT_STORAGE = "mff.animalListSort";
const TYPE_RECENT = "mff.animalListTypeRecent";

const STATUS: Array<{ id: AnimalBucket; label: string }> = [
  { id: "active", label: "Active" },
  { id: "former", label: "Archived" },
  { id: "trash", label: "Pending removal" },
];

export function AnimalsView() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const household = useQuery({ queryKey: ["household"], queryFn: loadHousehold });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const shares = useQuery({ queryKey: ["pet-shares"], queryFn: loadMyPetShares });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const grants = useQuery({ queryKey: ["pet-access"], queryFn: loadPetAccessGrants });
  const tags = useQuery({ queryKey: ["pet-tags"], queryFn: loadTagIndex });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const userId = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({
    queryKey: ["profile", userId.data],
    queryFn: () => loadProfile(userId.data || ""),
    enabled: Boolean(userId.data),
  });
  const day = useMemo(() => dayWindow(), []);
  const logs = useQuery({
    queryKey: ["mark-logs", day.start],
    queryFn: () => loadMarkLogs(day.lookback, day.end),
  });
  const events = useQuery({ queryKey: ["events"], queryFn: loadEvents });
  const eventPets = useQuery({ queryKey: ["event-animals"], queryFn: loadEventAnimals });
  const breedings = useQuery({ queryKey: ["breedings"], queryFn: loadBreedings });
  const client = useQueryClient();
  const params = useSearchParams();
  const kid = profile.data?.is_child === true;
  const [bucket, setBucket] = useState<AnimalBucket>("active");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("name");
  const [assignedMine, setAssignedMine] = useState(false);
  const [types, setTypes] = useState<string[]>(() => seedType(params.get("type")));
  const [farms, setFarms] = useState<string[]>(() => seedId(params.get("farm")));
  const [placeIds, setPlaceIds] = useState<string[]>([]);
  const [areaIds, setAreaIds] = useState<string[]>([]);
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [ownership, setOwnership] = useState<Ownership>(() => normalizeOwnership(params.get("own")));
  const [filterOpen, setFilterOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formClosed, setFormClosed] = useState(false);
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [receiveCode, setReceiveCode] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState("");
  const seenGrants = useRef<Set<string> | null>(null);
  const status = kid ? "active" : bucket;

  useEffect(() => {
    setSort(normalizeSort(window.localStorage.getItem(SORT_STORAGE)));
  }, []);

  const stallPool = useQuery({ queryKey: ["stall-pool"], queryFn: loadStallPool });
  const family = household.data?.effective_plan === "family";
  const me = userId.data ?? "";
  const placeRows = places.data?.places ?? [];
  const currentFarm = currentFarmId(placeRows, params.get("farm"));
  const shareByPet = useMemo(() => {
    const map = new Map<string, { shared: boolean; role: string; preset: string; shareMeds: boolean }>();
    for (const row of shares.data ?? []) {
      map.set(row.pet_id, {
        shared: sharedWithMe(row, family),
        role: row.role ?? "",
        preset: row.preset ?? "",
        shareMeds: row.share_meds === true,
      });
    }
    return map;
  }, [shares.data, family]);
  const listed = useMemo(
    () => (pets.data ?? []).map((pet) => toListPet(pet, shareByPet.get(pet.id)?.shared === true)),
    [pets.data, shareByPet],
  );
  const slotLimits = useMemo<SlotLimits>(() => {
    const used = listed.filter((pet) => countsTowardSlot({
      archived: pet.archived,
      status: pet.status,
      purged: Boolean(pet.server_purged_at) || pet.payload_purged === true,
      shared: pet.shared,
    })).length;
    const pool = stallPoolLimits(stallPool.data);
    return {
      used,
      maxPets: plan.data?.pet_slots ?? 0,
      unlimited: plan.data?.pet_unlimited === true,
      poolTotal: pool.poolTotal,
      poolOthers: pool.poolOthers,
    };
  }, [listed, plan.data, stallPool.data]);
  const showForm = (formOpen || params.get("add") === "1") && !formClosed;
  const bucketRows = useMemo(() => {
    const ids = new Set(filterAnimals(listed, status, currentFarm).map((row) => row.id));
    return listed.filter((pet) => ids.has(pet.id));
  }, [listed, status, currentFarm]);
  const access = useMemo(() => (grants.data ?? []).map(toGrant), [grants.data]);
  const caringIds = useMemo(() => caringPetIds(access, me, day.now.getTime()), [access, me, day.now]);
  const minePets = useMemo(
    () =>
      onlyMinePets(
        (plans.data ?? []).map((plan) => ({
          petId: plan.pet_id,
          assigneeUserId: plan.assignee_id ?? null,
          assigneeKidKeyId: plan.assignee_kid_key_id ?? null,
        })),
        me,
      ),
    [plans.data, me],
  );
  const areaNodes = (areas.data?.rows ?? []).map((row) => ({
    id: String(row.id ?? ""),
    parentId: row.parent_id ? String(row.parent_id) : null,
  }));
  const expandedAreas = useMemo(() => areaWithDescendants(areaIds, areaNodes), [areaIds, areas.data]);
  const tagMap = useMemo(() => new Map(Object.entries(tags.data?.byPet ?? {})), [tags.data]);
  const farmNames = useMemo(() => new Map(placeRows.map((place) => [place.id, place.name])), [placeRows]);
  const shown = useMemo(
    () =>
      applyAnimalFilters(bucketRows, {
        assignedMine,
        minePetIds: minePets,
        types: new Set(types),
        farms: new Set(farms),
        places: new Set(placeIds),
        areas: expandedAreas,
        tags: new Set(tagIds),
        tagsByPet: tagMap,
        ownership,
        sort,
        farmNames,
        query,
        caringPetIds: caringIds,
      }, status),
    [bucketRows, assignedMine, minePets, types, farms, placeIds, expandedAreas, tagIds, tagMap, ownership, sort, farmNames, query, caringIds, status],
  );
  const caring = useMemo(() => {
    if (status !== "active" || ownership !== "all") return [];
    return bucketRows.filter((pet) => caringIds.has(pet.id) && searchMatches(pet, query));
  }, [bucketRows, caringIds, status, ownership, query]);
  const menu = filterChoices(bucketRows, {
    types: new Set(types),
    farms: new Set(farms),
    places: new Set(placeIds),
    areas: new Set(areaIds),
    tags: new Set(tagIds),
    ownership,
  }, {
    trash: status === "trash",
    many: bucketRows.length > 1,
    places: placeRows.map((place) => ({ id: place.id, label: place.name })),
    areas: (areas.data?.rows ?? []).map((row) => ({ id: String(row.id ?? ""), label: String(row.name ?? "") })),
    tags: (tags.data?.tags ?? []).map((tag) => ({ id: tag.id, label: tag.name })),
    recentTypes: readRecent(),
  });
  const cards = useMemo(() => {
    const byId = new Map((pets.data ?? []).map((pet) => [pet.id, pet]));
    const ordered = shown.map((pet) => byId.get(pet.id)).filter((pet): pet is PetRow => Boolean(pet));
    return animalCards({
      pets: ordered,
      plans: plans.data ?? [],
      logs: logs.data ?? [],
      places: placeRows,
      carers: [],
      now: day.now,
      timeZone: day.timeZone,
    });
  }, [shown, pets.data, plans.data, logs.data, placeRows, day]);
  const byList = new Map(shown.map((pet) => [pet.id, pet]));
  const bred = useMemo(() => {
    const ids = new Set<string>();
    for (const row of breedings.data?.rows ?? []) {
      const id = String(row.female_pet_id ?? "");
      if (id && storkFor(String(row.status ?? ""), false)) ids.add(id);
    }
    return ids;
  }, [breedings.data]);
  const eventLinks = useMemo(() => {
    const links = eventPets.data ?? {};
    return (events.data ?? []).map((event) => ({
      id: event.id,
      startsAt: event.starts_at,
      rrule: event.rrule,
      petIds: links[event.id] ?? [],
    }));
  }, [events.data, eventPets.data]);
  const petById = useMemo(() => new Map((pets.data ?? []).map((pet) => [pet.id, pet])), [pets.data]);
  const paths = [...new Set(
    [...cards.map((card) => card.photoPath), ...caring.map((pet) => petById.get(pet.id)?.photo_thumb_path)]
      .filter((path): path is string => Boolean(path)),
  )];
  const thumbs = useQuery({
    queryKey: ["thumbs", paths.join("|")],
    enabled: paths.length > 0 && !readPreview(),
    queryFn: () => signThumbs(paths),
  });

  useEffect(() => {
    const live = new Set(access.filter((grant) => grantIncoming(grant, me) && grantActive(grant, day.now.getTime())).map((grant) => grant.id));
    if (seenGrants.current) {
      const ended = [...seenGrants.current].filter((id) => !live.has(id));
      if (ended.length > 0) {
        const names = ended.map((id) => grantNames(access.find((grant) => grant.id === id), pets.data ?? [])).filter(Boolean);
        if (names.length > 0) setNotice(`Your access to ${names.join(", ")} ended.`);
      }
    }
    seenGrants.current = live;
  }, [access, me, day.now, pets.data]);

  useEffect(() => {
    if (!toolsOpen && !rowMenu) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setToolsOpen(false);
        setRowMenu(null);
      }
    }
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest(".mini-menu, .animal-overflow, .animal-menu")) return;
      setToolsOpen(false);
      setRowMenu(null);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [toolsOpen, rowMenu]);

  function openRowMenu(id: string, x: number, y: number) {
    setToolsOpen(false);
    setRowMenu((current) => (current?.id === id ? null : { id, x, y }));
  }

  const empty = cards.length === 0 && caring.length === 0;
  const emptyCopy = query.trim()
    ? { title: EMPTY_COPY.searchTitle, body: EMPTY_COPY.searchBody(query.trim()) }
    : status === "former"
      ? { title: EMPTY_COPY.formerTitle, body: EMPTY_COPY.formerBody }
      : status === "trash"
        ? { title: EMPTY_COPY.trashTitle, body: EMPTY_COPY.trashBody }
        : { title: EMPTY_COPY.activeTitle, body: kid ? EMPTY_COPY.kidBody : EMPTY_COPY.activeBody };

  function chooseSort(next: SortKey) {
    setSort(next);
    window.localStorage.setItem(SORT_STORAGE, next);
  }

  function toggle(list: string[], id: string, set: (next: string[]) => void, remember = false) {
    const has = list.includes(id);
    const next = has ? list.filter((item) => item !== id) : [...list, id];
    set(next);
    if (!has && remember) rememberType(id);
  }

  return (
    <div data-screen="animals">
      {showForm ? null : (
        <div className="animal-head">
          <h1>Animals</h1>
          <input
            className="animal-search"
            value={query}
            placeholder="Search"
            aria-label="Search name, kind, breed…"
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="animal-overflow">
            <button
              type="button"
              aria-label="More"
              aria-expanded={toolsOpen}
              aria-haspopup="menu"
              onClick={() => {
                setRowMenu(null);
                setToolsOpen((open) => !open);
              }}
            >
              <FarmIcon name="more" size={22} />
            </button>
            {toolsOpen ? (
              <div className="mini-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setToolsOpen(false); setExportOpen(true); }}>Export…</button>
                {!kid && me ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolsOpen(false);
                      setSelecting(true);
                      setPicked([]);
                    }}
                  >
                    Give access
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      )}
      <QueryState query={pets} label="animals" />
      {notice ? <p className="card mb-4">{notice}</p> : null}
      {showForm ? null : <div className="farm-bar">
        {kid ? null : (
          <SelectField
            label="Status"
            value={status}
            options={STATUS.map((item) => ({ value: item.id, label: item.label }))}
            onChange={(next) => setBucket(next as AnimalBucket)}
          />
        )}
        {menu.show ? (
          <button type="button" className="animal-filter" onClick={() => setFilterOpen(true)}>
            <FilterMark />
            {menu.count > 0 ? `Filter & sort (${menu.count})` : "Filter & sort"}
          </button>
        ) : null}
      </div>}
      {showForm || !selecting ? null : (
        <div className="select-bar">
          <button type="button" onClick={() => { setSelecting(false); setPicked([]); }}>Cancel</button>
          <button
            type="button"
            className="select-go"
            onClick={() => {
              if (picked.length === 0) {
                setToast(CHOOSE_PET);
                return;
              }
              window.location.assign(withPreview(`/app/section/access/?pets=${picked.map(encodeURIComponent).join(",")}`));
            }}
          >
            Give access
          </button>
        </div>
      )}
      {toast ? <p className="card">{toast}</p> : null}
      {filterOpen ? (
        <Sheet title="Filter & sort" onClose={() => setFilterOpen(false)}>
          <h2 className="mt-0 font-bold">Filter & sort</h2>
          <fieldset className="filter-group">
            <legend>Sort by</legend>
            {SORT_KEYS.map((key) => (
              <label key={key}>
                <input type="radio" name="animal-sort" checked={sort === key} onChange={() => chooseSort(key)} />
                {SORT_LABELS[key]}
              </label>
            ))}
          </fieldset>
          {status === "trash" ? null : (
            <fieldset className="filter-group">
              <legend>Assigned</legend>
              <label>
                <input type="checkbox" checked={assignedMine} onChange={(event) => setAssignedMine(event.target.checked)} />
                Mine
              </label>
            </fieldset>
          )}
          <Checks title="Species" rows={menu.types} selected={types} onToggle={(id) => toggle(types, id, setTypes, true)} />
          <Checks title="Older farm records" rows={menu.farms} selected={farms} onToggle={(id) => toggle(farms, id, setFarms)} />
          <Checks title="Places" rows={menu.places} selected={placeIds} onToggle={(id) => toggle(placeIds, id, setPlaceIds)} />
          <Checks title="Areas" rows={menu.areas} selected={areaIds} onToggle={(id) => toggle(areaIds, id, setAreaIds)} />
          <Checks title="Tag" rows={menu.tags} selected={tagIds} onToggle={(id) => toggle(tagIds, id, setTagIds)} />
          {menu.shared || menu.owned ? (
            <fieldset className="filter-group">
              <legend>Sharing</legend>
              {menu.shared ? (
                <label>
                  <input
                    type="checkbox"
                    checked={ownership === "shared"}
                    onChange={(event) => setOwnership(event.target.checked ? "shared" : "all")}
                  />
                  Shared with me
                </label>
              ) : null}
              {menu.owned ? (
                <label>
                  <input
                    type="checkbox"
                    checked={ownership === "mine"}
                    onChange={(event) => setOwnership(event.target.checked ? "mine" : "all")}
                  />
                  Owned by me
                </label>
              ) : null}
            </fieldset>
          ) : null}
          <button
            type="button"
            className="filter-clear"
            onClick={() => {
              setTypes([]);
              setFarms([]);
              setPlaceIds([]);
              setAreaIds([]);
              setTagIds([]);
              setAssignedMine(false);
              setOwnership("all");
            }}
          >
            Clear
          </button>
        </Sheet>
      ) : null}
      {exportOpen ? (
        <Sheet title="Export" onClose={() => setExportOpen(false)}>
          <h2 className="mt-0 font-bold">Export</h2>
          <p>The animals in this list. Health records leave out anyone whose health you cannot see.</p>
          <div className="animal-tools">
            <button type="button" className="btn" onClick={() => downloadCsv("Animal list.csv", animalsCsv(shown.map((pet) => csvPet(pet, placeRows))))}>
              Animal list
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void healthExport(shown, shareByPet, access, me, day.now.getTime()).then((body) => downloadCsv("Health records.csv", body));
              }}
            >
              Health records
            </button>
          </div>
        </Sheet>
      ) : null}
      {showForm ? (
        <AddPetForm
          places={placeRows}
          pets={pets.data ?? []}
          limits={slotLimits}
          onClose={() => { setFormOpen(false); setFormClosed(true); }}
        />
      ) : null}
      {addOpen ? (
        <Sheet title="Add" onClose={() => setAddOpen(false)}>
          <div className="row-menu">
            <button type="button" onClick={() => { setAddOpen(false); if (canAddPet(slotLimits)) setFormOpen(true); else setSlotsOpen(true); }}>{ADD_PET}</button>
            <button type="button" onClick={() => { setAddOpen(false); setReceiveOpen(true); }}>{RECEIVE_PETS}</button>
          </div>
        </Sheet>
      ) : null}
      {slotsOpen ? (
        <Sheet title="Pet slots" onClose={() => setSlotsOpen(false)}>
          <p>{slotsFullMessage(slotLimits)}</p>
          <div className="add-actions">
            <button type="button" onClick={() => setSlotsOpen(false)}>{SLOTS_DISMISS}</button>
            <Link className="btn" href={withPreview("/app/section/store/?topic=slots")}>{STORE}</Link>
          </div>
        </Sheet>
      ) : null}
      {receiveOpen ? (
        <Sheet title="Receive pet" onClose={() => setReceiveOpen(false)}>
          <p>Scan the QR, then import the packet file if there are photos. A transfer creates a COPY at the place you choose (not a move). A share goes to Shared with me as a read-only snapshot and deletes itself when time is up. A link QR adds a party, not a pet.</p>
          <p>On the web, paste the transfer code. The My Farm Family mobile app scans it with the camera.</p>
          <label>
            Transfer code
            <input value={receiveCode} onChange={(event) => setReceiveCode(event.target.value)} />
          </label>
          <div className="add-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                const code = receiveCode.trim();
                if (!code) {
                  setToast("Could not read that code.");
                  return;
                }
                void acceptTransfer(code).then((result) => {
                  setToast(result.ok ? "Accepted." : result.message);
                  if (result.ok) setReceiveOpen(false);
                });
              }}
            >
              Accept
            </button>
            <Link href={withPreview("/app/section/transfers/")}>Transfers</Link>
          </div>
        </Sheet>
      ) : null}
      {rowMenu ? (
        <RowMenu
          pet={byList.get(rowMenu.id) ?? caring.find((pet) => pet.id === rowMenu.id) ?? null}
          child={kid}
          role={shareByPet.get(rowMenu.id)?.role ?? ""}
          x={rowMenu.x}
          y={rowMenu.y}
          onClose={() => setRowMenu(null)}
        />
      ) : null}
      {showForm ? null : pets.data && empty ? (
        <div>
          <p className="mb-2 font-bold">{emptyCopy.title}</p>
          <p>{emptyCopy.body}</p>
        </div>
      ) : null}
      {showForm ? null : caring.length > 0 ? <h2 className="animal-section">Pets I&apos;m caring for</h2> : null}
      {showForm || caring.length === 0 ? null : (
        <ul className="animal-list">
          {caring.map((pet) => {
            const grant = access.find((row) => grantIncoming(row, me) && grantActive(row, day.now.getTime()) && row.petIds.includes(pet.id));
            return (
              <AnimalLine
                key={`care-${pet.id}`}
                pet={pet}
                photo={photoOf(pet, petById, thumbs.data)}
                line={grant ? countdownLabel(grant, day.now.getTime()) : ""}
                owner=""
                marks={marksFor(pet, plans.data ?? [], logs.data ?? [], eventLinks, day.now, day.timeZone)}
                stork={bred.has(pet.id) && !pet.deceased}
                access={accessOut(pet.id, access, me)}
                away={awayReasons(shareByPet.get(pet.id) ?? null, family)}
                selecting={selecting}
                selected={picked.includes(pet.id)}
                onToggle={() => togglePick(pet.id, picked, setPicked)}
                onMenu={(x, y) => openRowMenu(pet.id, x, y)}
                trash={false}
                onRestore={() => undefined}
              />
            );
          })}
        </ul>
      )}
      {showForm || caring.length === 0 ? null : <h2 className="animal-section">Your pets</h2>}
      {showForm ? null : <ul className="animal-list">
        {cards.map((card) => {
          const owner = byList.get(card.id);
          if (!owner) return null;
          const photo = card.photoPath ? thumbs.data?.[card.photoPath] : "";
          const share = shareByPet.get(card.id);
          return (
            <AnimalLine
              key={card.id}
              pet={owner}
              photo={photo || ""}
              line={countLine({
                group: owner.group,
                headCount: owner.headCount ?? 0,
                typeLabel: owner.typeLabel,
                place: card.place,
                status: owner.status ?? "",
                stub: owner.is_stub,
                transferredAt: payloadNumber(owner.payload, "transferred_at"),
                recipient: payloadText(owner.payload, "recipient_name"),
              })}
              shared={sharedLine(owner.shared ? shareRoleLabel(share ?? null) : "", payloadFlag(owner.payload, "no_slot_backup"))}
              owner={ownedByLine(owner, me, family) ?? ""}
              marks={marksFor(owner, plans.data ?? [], logs.data ?? [], eventLinks, day.now, day.timeZone)}
              stork={bred.has(owner.id) && !owner.deceased}
              access={accessOut(owner.id, access, me)}
              away={awayReasons(share ?? null, family)}
              selecting={selecting}
              selected={picked.includes(card.id)}
              onToggle={() => togglePick(card.id, picked, setPicked)}
              onMenu={(x, y) => openRowMenu(card.id, x, y)}
              trash={status === "trash"}
              days={daysLeftLabel(owner.purge_at ?? 0, day.now.getTime())}
              onRestore={(active) => {
                void restoreFromTrash(owner.id, owner.payload, active).then((result) => {
                  setToast(result.ok ? "" : result.message);
                  if (result.ok) void client.invalidateQueries({ queryKey: ["pets"] });
                });
              }}
            />
          );
        })}
      </ul>}
      {showForm || kid || !me || status !== "active" ? null : (
        <button type="button" className="farm-fab" aria-label="Add" onClick={() => setAddOpen(true)}>+</button>
      )}
    </div>
  );
}

function Checks({ title, rows, selected, onToggle }: { title: string; rows: { id: string; label: string }[]; selected: string[]; onToggle: (id: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <fieldset className="filter-group">
      <legend>{title}</legend>
      {rows.map((row) => (
        <label key={row.id}>
          <input type="checkbox" checked={selected.includes(row.id)} onChange={() => onToggle(row.id)} />
          {row.label}
        </label>
      ))}
    </fieldset>
  );
}

function AnimalLine({
  pet,
  photo,
  line,
  shared = "",
  owner,
  marks,
  stork,
  access,
  away,
  selecting,
  selected,
  onToggle,
  onMenu,
  trash,
  days = "",
  onRestore,
}: {
  pet: ListPet;
  photo: string;
  line: string;
  shared?: string;
  owner: string;
  marks: ListMark[];
  stork: boolean;
  access: boolean;
  away: Array<"sitter" | "vet">;
  selecting: boolean;
  selected: boolean;
  onToggle: () => void;
  onMenu: (x: number, y: number) => void;
  trash: boolean;
  days?: string;
  onRestore: (active: boolean) => void;
}) {
  const glyph = animalGlyph(pet.typeKey, pet.animalGroup);
  const deceased = Boolean(pet.deceased);
  const recipient = (pet.status ?? "").trim().toLowerCase() === "transferred"
    ? payloadText(pet.payload, "recipient_name").trim()
    : "";
  const hold = useRef(0);
  const held = useRef(false);
  return (
    <li className={`animal-row mff-card${away.length > 0 ? " is-away" : ""}`}>
      <span className={`kind-badge${pet.epet ? " is-epet" : ""}`} style={deceased ? { opacity: 0.6 } : undefined}>
        <FarmIcon name={pet.epet ? "epet" : glyph || "group_unknown"} size={18} />
      </span>
      <div className="animal-row-main">
        <Link
          href={withPreview(`/app/animals/${pet.id}/`)}
          prefetch={false}
          className="animal-row-link"
          onClick={(event) => {
            if (held.current) {
              event.preventDefault();
              held.current = false;
              return;
            }
            if (selecting) {
              event.preventDefault();
              if (event.target instanceof Element && event.target.closest("input")) return;
              onToggle();
            }
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            onMenu(event.clientX, event.clientY);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ContextMenu") return;
            event.preventDefault();
            const box = event.currentTarget.getBoundingClientRect();
            onMenu(box.left + 24, box.top + 24);
          }}
          onPointerDown={(event) => {
            if (event.pointerType === "mouse") return;
            held.current = false;
            const x = event.clientX;
            const y = event.clientY;
            window.clearTimeout(hold.current);
            hold.current = window.setTimeout(() => {
              held.current = true;
              onMenu(x, y);
            }, 500);
          }}
          onPointerUp={() => window.clearTimeout(hold.current)}
          onPointerCancel={() => window.clearTimeout(hold.current)}
        >
          {selecting ? <input type="checkbox" checked={selected} aria-label={`Select ${pet.name}`} onChange={onToggle} /> : null}
          <span className="animal-photo" style={deceased ? { opacity: 0.5 } : undefined}>
            {photo ? <img src={photo} alt="" /> : <FarmIcon name={glyph || "group_unknown"} size={40} />}
          </span>
          <span className="animal-copy">
            <strong>{pet.name}</strong>
            {recipient ? <span className="animal-avatar" title={recipient}>{recipient.slice(0, 1).toUpperCase()}</span> : null}
            {line ? <span className="animal-species">{line}</span> : null}
            {shared ? <span className="animal-shared">{shared}</span> : null}
            {owner ? <span className="animal-owner">{owner}</span> : null}
            {stork || marks.length > 0 ? (
              <span className="animal-marks" aria-label="Today">
                {stork ? <FarmIcon name="stork" size={18} /> : null}
                {marks.map((mark) => (
                  <FarmIcon key={`${mark.kind}-${mark.label}`} name={mark.icon} size={18} />
                ))}
              </span>
            ) : null}
          </span>
          {access && !trash ? (
            <span className="access-badge" aria-label="Access">
              <FarmIcon name="access" size={18} />
            </span>
          ) : null}
        </Link>
        {trash ? (
          <span className="animal-trash">
            <button type="button" onClick={() => onRestore(false)}>{days}</button>
            <button type="button" onClick={() => onRestore(true)}>Active</button>
          </span>
        ) : null}
      </div>
      {away.length > 0 ? (
        <span className="away-strip" aria-label="Away">
          {away.map((reason) => (
            <FarmIcon key={reason} name={reason} size={18} />
          ))}
        </span>
      ) : null}
      {selecting ? null : (
        <button
          type="button"
          className="animal-menu"
          aria-label={`Options for ${pet.name}`}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            onMenu(box.left, box.bottom);
          }}
        >
          <FarmIcon name="more" size={20} />
        </button>
      )}
    </li>
  );
}

function RowMenu({
  pet,
  child,
  role,
  x,
  y,
  onClose,
}: {
  pet: ListPet | null;
  child: boolean;
  role: string;
  x: number;
  y: number;
  onClose: () => void;
}) {
  if (!pet) return null;
  const gates = rowMenu({ epet: Boolean(pet.epet), child, shared: pet.shared, role });
  const left = Math.max(8, Math.min(x, (typeof window === "undefined" ? x : window.innerWidth) - 200));
  const top = Math.max(8, Math.min(y, (typeof window === "undefined" ? y : window.innerHeight) - 160));
  return (
    <>
      <button type="button" className="mini-menu-scrim" aria-label="Close" onClick={onClose} />
      <div className="mini-menu mini-menu-fixed" role="menu" style={{ left, top }} aria-label={pet.name}>
        <div className="row-menu">
          <Link href={withPreview(`/app/animals/${pet.id}/`)} prefetch={false} role="menuitem" onClick={onClose}>Open</Link>
          {gates.edit ? <Link href={withPreview(`/app/animals/${pet.id}/?edit=1`)} prefetch={false} role="menuitem" onClick={onClose}>Edit</Link> : null}
          {gates.log ? <Link href={withPreview(`/app/animals/${pet.id}/?log=1`)} prefetch={false} role="menuitem" onClick={onClose}>Log</Link> : null}
        </div>
      </div>
    </>
  );
}

function FilterMark() {
  return (
    <svg className="animal-filter-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 5h16l-6.2 7.4V19l-3.6 2v-8.6z" />
    </svg>
  );
}

function seedType(value: string | null): string[] {
  const text = (value ?? "").trim().toLowerCase();
  if (!text || text === "all") return [];
  return [text];
}

function seedId(value: string | null): string[] {
  const text = (value ?? "").trim();
  if (!text || text.toLowerCase() === "all") return [];
  return [text];
}

function toListPet(pet: PetRow, shared: boolean): ListPet {
  const payload = pet.payload ?? {};
  const created = payloadNumber(payload, "created_at") || Date.parse(pet.created_at ?? "") || 0;
  const farm = (pet.location_id ?? "").trim() || payloadText(payload, "farm_id");
  return {
    ...pet,
    purge_at: payloadNumber(payload, "purge_at"),
    farm_id: farm,
    payload_purged: payloadFlag(payload, "purged"),
    createdAt: Number.isFinite(created) ? created : 0,
    typeKey: animalTypeKey(pet),
    typeLabel: (pet.common_name || pet.type || animalTypeKey(pet) || "Animal").trim(),
    animalGroup: pet.animal_group ?? "",
    placeId: (pet.location_id ?? "").trim(),
    areaId: (pet.area_id ?? "").trim(),
    shared,
    group: (pet.kind ?? "").toLowerCase() === "group" || (pet.animal_group ?? "").toLowerCase() === "group",
    nickname: payloadText(payload, "nickname"),
    petCode: pet.pet_code ?? "",
    typeText: pet.type ?? "",
    breed: pet.breed ?? "",
    colors: payloadText(payload, "colors_markings"),
    microchip: payloadText(payload, "microchip"),
    license: payloadText(payload, "license"),
    ownerUserId: pet.owner_user_id ?? "",
    ownerName: pet.owner_name ?? "",
    ownerInFamily: pet.owner_is_family === true,
    headCount: pet.head_count ?? 0,
    epet: Boolean(pet.is_epet),
    birthday: pet.birthday,
    sex: pet.sex,
    payload: pet.payload ?? null,
  };
}

function toGrant(row: {
  id: string;
  owner_id: string | null;
  grantee_user_id: string | null;
  status: string | null;
  preset?: string | null;
  scopes?: unknown;
  pet_ids: string[] | null;
  starts_at: string | null;
  expires_at: string | null;
}) {
  return {
    id: row.id,
    ownerUserId: row.owner_id ?? "",
    granteeUserId: row.grantee_user_id ?? "",
    status: row.status ?? "",
    preset: row.preset ?? "",
    scopes: row.scopes ?? null,
    petIds: row.pet_ids ?? [],
    startsAt: row.starts_at ? Date.parse(row.starts_at) : 0,
    expiresAt: row.expires_at ? Date.parse(row.expires_at) : 0,
  };
}

function grantNames(grant: { petIds: string[] } | undefined, pets: PetRow[]): string {
  if (!grant) return "this pet";
  const names = grant.petIds.map((id) => pets.find((pet) => pet.id === id)?.name?.trim() || "").filter(Boolean);
  return names.length > 0 ? names.join(", ") : "this pet";
}

function readRecent(): string[] {
  if (typeof window === "undefined") return [];
  return (window.localStorage.getItem(TYPE_RECENT) ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
}

function rememberType(id: string) {
  const key = id.trim().toLowerCase();
  const order = [key, ...readRecent().filter((item) => item !== key)].slice(0, 60);
  window.localStorage.setItem(TYPE_RECENT, order.join(","));
}

function dayWindow(): { now: Date; timeZone: string; start: string; end: string; lookback: string } {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const now = new Date();
  const parts = zonedParts(now, timeZone);
  const start = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  return {
    now,
    timeZone,
    start: start.toISOString(),
    lookback: addCalendarDays(start, -400, timeZone).toISOString(),
    end: addCalendarDays(start, 1, timeZone).toISOString(),
  };
}

function marksFor(
  pet: ListPet,
  plans: Parameters<typeof listTodayMarks>[0]["plans"],
  logs: Parameters<typeof listTodayMarks>[0]["logs"],
  events: Parameters<typeof listTodayMarks>[0]["events"],
  now: Date,
  timeZone: string,
): ListMark[] {
  return listTodayMarks({ petId: pet.id, plans, logs, events, birthday: pet.birthday ?? null, now, timeZone });
}

function photoOf(pet: ListPet, pets: Map<string, PetRow>, thumbs: Record<string, string> | undefined): string {
  const path = pets.get(pet.id)?.photo_thumb_path ?? "";
  return path ? thumbs?.[path] ?? "" : "";
}

function togglePick(id: string, picked: string[], set: (next: string[]) => void) {
  set(picked.includes(id) ? picked.filter((item) => item !== id) : [...picked, id]);
}

function csvPet(pet: ListPet, places: { id: string; name: string }[]) {
  const place = places.find((row) => row.id === pet.placeId)?.name ?? "";
  const status = pet.status === "removed" ? "Removed" : pet.archived ? "Former" : "Active";
  return {
    name: pet.name,
    nickname: pet.nickname,
    type: pet.typeLabel,
    breed: pet.breed,
    sex: pet.sex ?? "",
    birthday: (pet.birthday ?? "").slice(0, 10),
    petCode: pet.petCode,
    microchip: pet.microchip,
    place,
    status,
    shared: pet.shared,
    health: canExportHealth({ owned: !pet.shared }),
  };
}

function downloadCsv(name: string, body: string) {
  const blob = new Blob([body], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

async function healthExport(
  pets: ListPet[],
  shares: Map<string, { shareMeds: boolean }>,
  grants: Array<{ id: string; ownerUserId: string; granteeUserId: string; status: string; preset: string; scopes: unknown; petIds: string[]; startsAt: number; expiresAt: number }>,
  me: string,
  now: number,
): Promise<string> {
  const allowed = pets.filter((pet) => {
    const grant = grants.find((row) => grantIncoming(row, me) && grantActive(row, now) && row.petIds.includes(pet.id));
    return canExportHealth({
      owned: !pet.shared,
      grant: grant ? grantHealthScope(grant.scopes, grant.preset) : null,
      shareMeds: shares.get(pet.id)?.shareMeds === true,
    });
  });
  const rows: CsvHealth[] = [];
  if (readPreview()) {
    for (const pet of allowed) {
      for (const record of previewHealth(pet.id)) rows.push(healthRow(pet.name, record));
    }
    return healthCsv(rows);
  }
  if (allowed.length === 0) return healthCsv([]);
  const { data, error } = await readDb()
    .from("pet_health_records")
    .select("pet_id,kind,title,given_on,next_due,product,lot,vet_name,result,note,deleted_at")
    .in("pet_id", allowed.map((pet) => pet.id))
    .is("deleted_at", null)
    .limit(2000);
  if (error || !data) return healthCsv([]);
  const names = new Map(allowed.map((pet) => [pet.id, pet.name]));
  for (const record of data as unknown as HealthRow[]) {
    rows.push(healthRow(names.get(record.pet_id) ?? "", record));
  }
  return healthCsv(rows);
}

function healthRow(name: string, record: HealthRow): CsvHealth {
  return {
    petName: name,
    kind: record.kind,
    title: record.title,
    givenOn: record.given_on,
    nextDue: record.next_due ?? "",
    product: record.product,
    lot: record.lot,
    vet: record.vet_name,
    result: record.result,
    note: record.note,
  };
}

async function loadEventAnimals(): Promise<Record<string, string[]>> {
  if (readPreview()) return {};
  const { data, error } = await readDb()
    .from("calendar_event_links")
    .select("event_id,entity_type,entity_id,entity_key")
    .in("entity_type", ["animal", "pet"])
    .limit(2000);
  const links: Record<string, string[]> = {};
  if (error || !data) return links;
  for (const row of data as { event_id?: string; entity_id?: string | null; entity_key?: string | null }[]) {
    const pet = String(row.entity_id || row.entity_key || "");
    if (!row.event_id || !pet) continue;
    const list = links[row.event_id] ?? [];
    if (!list.includes(pet)) list.push(pet);
    links[row.event_id] = list;
  }
  return links;
}

async function loadMarkLogs(start: string, end: string) {
  const { data, error } = await readDb()
    .from("pet_logs")
    .select("pet_id,happened_at,data,review_status")
    .is("deleted_at", null)
    .gte("happened_at", start)
    .lt("happened_at", end)
    .limit(500);
  const rows: unknown[] = Array.isArray(data) ? data : [];
  if (error) return [];
  return rows.map((raw) => {
    const row = raw as { pet_id?: string | null; happened_at?: string; review_status?: string | null; data?: { plan_id?: string; action?: string } | null };
    const dataRow = row.data && typeof row.data === "object" ? row.data : {};
    return {
      petId: row.pet_id ? String(row.pet_id) : null,
      planId: dataRow.plan_id ? String(dataRow.plan_id) : null,
      at: String(row.happened_at ?? ""),
      action: String(dataRow.action ?? ""),
      review: row.review_status ?? null,
    };
  });
}

async function signThumbs(paths: string[]): Promise<Record<string, string>> {
  const db = readDb();
  const pairs = await Promise.all(paths.map(async (path) => [path, (await db.petPhotoUrl(path)) || ""] as const));
  return Object.fromEntries(pairs.filter((pair) => pair[1]));
}
