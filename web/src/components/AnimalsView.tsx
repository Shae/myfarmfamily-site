"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { animalCards, animalListLine } from "@/lib/animal-card";
import { FarmIcon } from "@/components/FarmIcon";
import { Sheet } from "@/components/Sheet";
import {
  EMPTY_COPY,
  SORT_KEYS,
  SORT_LABELS,
  applyAnimalFilters,
  areaWithDescendants,
  caringPetIds,
  countdownLabel,
  filterAnimals,
  filterChoices,
  grantActive,
  grantIncoming,
  normalizeOwnership,
  normalizeSort,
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
import { loadAreas } from "@/lib/farm-records";
import { sharedWithMe } from "@/lib/animal-own";
import {
  loadCarePlans,
  loadHousehold,
  loadMyPetShares,
  loadPetAccessGrants,
  loadPets,
  loadPlaceNames,
  loadProfile,
  loadSessionUserId,
  loadTagIndex,
} from "@/lib/queries";
import { readPreview, withPreview } from "@/lib/preview";
import { animalTypeKey } from "@/lib/type-icons";
import { readDb } from "@/lib/supabase";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "@/lib/time";
import type { PetRow } from "@/lib/types";
import { QueryState } from "./QueryState";
import { saveAnimal } from "@/lib/writes";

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
    queryKey: ["today-logs", day.start],
    queryFn: () => loadTodayLogs(day.start, day.end),
  });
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
  const seenGrants = useRef<Set<string> | null>(null);
  const status = kid ? "active" : bucket;

  useEffect(() => {
    setSort(normalizeSort(window.localStorage.getItem(SORT_STORAGE)));
  }, []);

  const family = household.data?.effective_plan === "family";
  const me = userId.data ?? "";
  const placeRows = places.data?.places ?? [];
  const currentFarm = currentFarmId(placeRows, params.get("farm"));
  const shareByPet = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const row of shares.data ?? []) {
      if (sharedWithMe(row, family)) map.set(row.pet_id, true);
    }
    return map;
  }, [shares.data, family]);
  const listed = useMemo(
    () => (pets.data ?? []).map((pet) => toListPet(pet, shareByPet.get(pet.id) === true)),
    [pets.data, shareByPet],
  );
  const bucketRows = useMemo(() => {
    const ids = new Set(filterAnimals(listed, status, currentFarm).map((row) => row.id));
    return listed.filter((pet) => ids.has(pet.id));
  }, [listed, status, currentFarm]);
  const access = useMemo(() => (grants.data ?? []).map(toGrant), [grants.data]);
  const caringIds = useMemo(() => caringPetIds(access, me, day.now.getTime()), [access, me, day.now]);
  const minePets = useMemo(() => {
    const ids = new Set<string>();
    for (const plan of plans.data ?? []) {
      if (!plan.pet_id || !assignedToMe(plan.assignee_id, plan.assignee_kid_key_id, me)) continue;
      ids.add(plan.pet_id);
    }
    return ids;
  }, [plans.data, me]);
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
  const remoteCaring = useMemo(() => {
    if (status !== "active" || ownership !== "all") return [];
    const known = new Set(listed.map((pet) => pet.id));
    const rows: { key: string; line: string }[] = [];
    for (const grant of access) {
      if (!grantIncoming(grant, me) || !grantActive(grant, day.now.getTime())) continue;
      for (const id of grant.petIds) {
        if (!id || known.has(id)) continue;
        const standIn = { name: "this pet", nickname: "", petCode: "", typeText: "", group: false, breed: "", colors: "", microchip: "", license: "", shared: true };
        if (!searchMatches(standIn, query)) continue;
        rows.push({ key: `${grant.id}:${id}`, line: countdownLabel(grant, day.now.getTime()) });
      }
    }
    return rows;
  }, [access, listed, me, day.now, status, ownership, query]);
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
  const paths = cards.map((card) => card.photoPath).filter((path): path is string => Boolean(path));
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

  const empty = cards.length === 0 && caring.length === 0 && remoteCaring.length === 0;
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
      <h1 className="mt-0 text-3xl font-bold">Animals</h1>
      <AddAnimal />
      <QueryState query={pets} label="animals" />
      {notice ? <p className="card mb-4">{notice}</p> : null}
      <div className="farm-bar">
        {kid ? null : (
          <label>
            Status
            <select className="farm-status" value={status} aria-label="Status" onChange={(event) => setBucket(event.target.value as AnimalBucket)}>
              {STATUS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Search
          <input
            className="animal-search"
            value={query}
            placeholder="Search name, kind, breed…"
            aria-label="Search name, kind, breed…"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      {menu.show ? (
        <button type="button" className="btn filter-sort" onClick={() => setFilterOpen(true)}>
          {menu.count > 0 ? `Filter & sort (${menu.count})` : "Filter & sort"}
        </button>
      ) : null}
      {filterOpen ? (
        <Sheet title="Filter & sort" onClose={() => setFilterOpen(false)}>
          <h2 className="mt-0">Filter & sort</h2>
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
            className="btn mt-4"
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
      {pets.data && empty ? (
        <div>
          <p className="mb-2 font-bold">{emptyCopy.title}</p>
          <p>{emptyCopy.body}</p>
        </div>
      ) : null}
      {caring.length + remoteCaring.length > 0 ? <h2 className="animal-section">Pets I&apos;m caring for</h2> : null}
      {caring.length > 0 ? (
        <ul className="animal-list">
          {caring.map((pet) => {
            const grant = access.find((row) => grantIncoming(row, me) && grantActive(row, day.now.getTime()) && row.petIds.includes(pet.id));
            return <AnimalLine key={`care-${pet.id}`} cardId={pet.id} name={pet.name} line={grant ? countdownLabel(grant, day.now.getTime()) : ""} owner="" photo="" />;
          })}
        </ul>
      ) : null}
      {remoteCaring.map((row) => (
        <ul key={row.key} className="animal-list">
          <li className="animal-row"><span className="animal-row-link"><span className="animal-photo"><span>P</span></span><span className="animal-copy"><strong>this pet</strong><span className="animal-species">{row.line}</span></span></span></li>
        </ul>
      ))}
      {caring.length + remoteCaring.length > 0 ? <h2 className="animal-section">Your pets</h2> : null}
      <ul className="animal-list">
        {cards.map((card) => {
          const photo = card.photoPath ? thumbs.data?.[card.photoPath] : "";
          const owner = byList.get(card.id);
          return (
            <AnimalLine
              key={card.id}
              cardId={card.id}
              name={card.name}
              line={animalListLine(card)}
              owner={owner ? ownedByLine(owner, me, family) ?? "" : ""}
              photo={photo || ""}
              epet={card.epet}
              deceased={card.deceased}
              marks={card.marks}
            />
          );
        })}
      </ul>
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
  cardId,
  name,
  line,
  owner,
  photo,
  epet,
  deceased,
  marks = [],
}: {
  cardId: string;
  name: string;
  line: string;
  owner: string;
  photo: string;
  epet?: boolean;
  deceased?: boolean;
  marks?: string[];
}) {
  return (
    <li className={deceased ? "animal-row is-former" : "animal-row"}>
      <Link href={withPreview(`/app/animals/${cardId}/`)} className="animal-row-link">
        <span className="animal-photo">{photo ? <img src={photo} alt="" /> : <span>{name.slice(0, 1)}</span>}</span>
        <span className="animal-copy">
          <strong>
            {name}
            {epet ? <span className="animal-tag">ePet</span> : null}
            {deceased ? <span className="animal-tag">Deceased</span> : null}
          </strong>
          <span className="animal-species">{line}</span>
          {owner ? <span className="animal-owner">{owner}</span> : null}
          {marks.length > 0 ? (
            <span className="animal-marks" aria-label="Today">
              {marks.map((kind) => (
                <FarmIcon key={kind} name={kind} size={18} />
              ))}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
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

function currentFarmId(places: { id: string }[], farmParam: string | null): string | null {
  const asked = (farmParam ?? "").trim();
  if (asked && asked !== "all" && places.some((place) => place.id === asked)) return asked;
  if (places.length === 1) return places[0]?.id ?? null;
  return null;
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
  };
}

function toGrant(row: {
  id: string;
  owner_id: string | null;
  grantee_user_id: string | null;
  status: string | null;
  pet_ids: string[] | null;
  starts_at: string | null;
  expires_at: string | null;
}) {
  return {
    id: row.id,
    ownerUserId: row.owner_id ?? "",
    granteeUserId: row.grantee_user_id ?? "",
    status: row.status ?? "",
    petIds: row.pet_ids ?? [],
    startsAt: row.starts_at ? Date.parse(row.starts_at) : 0,
    expiresAt: row.expires_at ? Date.parse(row.expires_at) : 0,
  };
}

function assignedToMe(user: string | null | undefined, kid: string | null | undefined, me: string): boolean {
  const self = me.trim().toLowerCase();
  if (!self) return false;
  return (user ?? "").trim().toLowerCase() === self || (kid ?? "").trim().toLowerCase() === self;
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

function dayWindow(): { now: Date; timeZone: string; start: string; end: string } {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const now = new Date();
  const parts = zonedParts(now, timeZone);
  const start = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone);
  return { now, timeZone, start: start.toISOString(), end: addCalendarDays(start, 1, timeZone).toISOString() };
}

async function loadTodayLogs(start: string, end: string) {
  const { data, error } = await readDb()
    .from("pet_logs")
    .select("pet_id,happened_at,data")
    .is("deleted_at", null)
    .gte("happened_at", start)
    .lt("happened_at", end)
    .limit(500);
  const rows: unknown[] = Array.isArray(data) ? data : [];
  if (error) return [];
  return rows.map((raw) => {
    const row = raw as { pet_id?: string | null; happened_at?: string; data?: { plan_id?: string; action?: string } | null };
    const dataRow = row.data && typeof row.data === "object" ? row.data : {};
    return {
      petId: row.pet_id ? String(row.pet_id) : null,
      planId: dataRow.plan_id ? String(dataRow.plan_id) : null,
      at: String(row.happened_at ?? ""),
      action: String(dataRow.action ?? ""),
    };
  });
}

async function signThumbs(paths: string[]): Promise<Record<string, string>> {
  const db = readDb();
  const pairs = await Promise.all(paths.map(async (path) => [path, (await db.petPhotoUrl(path)) || ""] as const));
  return Object.fromEntries(pairs.filter((pair) => pair[1]));
}

function AddAnimal() {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("");
  const [message, setMessage] = useState("");
  return (
    <form
      className="card mb-4 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void saveAnimal({ name, kind }).then((result) => {
          setMessage(result.ok ? "Saved." : result.message);
          if (result.ok) {
            setName("");
            void client.invalidateQueries({ queryKey: ["pets"] });
          }
        });
      }}
    >
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2" />
      </label>
      <label>
        Kind
        <input value={kind} onChange={(event) => setKind(event.target.value)} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2" />
      </label>
      <button type="submit" className="btn">Add animal</button>
      {message ? <span className="text-sm">{message}</span> : null}
    </form>
  );
}
