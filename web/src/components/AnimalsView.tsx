"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { animalCards } from "@/lib/animal-card";
import { filterAnimals, type AnimalBucket } from "@/lib/animals";
import { loadMessagePeople } from "@/lib/farm-records";
import { loadCarePlans, loadPets, loadPlaceNames } from "@/lib/queries";
import { readPreview, withPreview } from "@/lib/preview";
import { readDb } from "@/lib/supabase";
import { addCalendarDays, zonedParts, zonedTimeToUtc } from "@/lib/time";
import { QueryState } from "./QueryState";
import { saveAnimal } from "@/lib/writes";

const BUCKETS: Array<{ id: AnimalBucket; label: string }> = [
  { id: "active", label: "Active" },
  { id: "former", label: "Former" },
  { id: "trash", label: "Trash" },
];

export function AnimalsView() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const people = useQuery({ queryKey: ["message-people"], queryFn: loadMessagePeople });
  const day = useMemo(() => dayWindow(), []);
  const logs = useQuery({
    queryKey: ["today-logs", day.start],
    queryFn: () => loadTodayLogs(day.start, day.end),
  });
  const [bucket, setBucket] = useState<AnimalBucket>("active");
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const rows = filterAnimals(pets.data ?? [], bucket);
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((pet) =>
      [pet.name, pet.breed, pet.common_name, pet.kind].filter(Boolean).join(" ").toLowerCase().includes(needle),
    );
  }, [pets.data, bucket, q]);
  const cards = useMemo(
    () =>
      animalCards({
        pets: filtered,
        plans: plans.data ?? [],
        logs: logs.data ?? [],
        places: places.data?.places ?? [],
        carers: people.data ?? [],
        now: day.now,
        timeZone: day.timeZone,
      }),
    [filtered, plans.data, logs.data, places.data, people.data, day],
  );
  const paths = cards.map((card) => card.photoPath).filter((path): path is string => Boolean(path));
  const thumbs = useQuery({
    queryKey: ["thumbs", paths.join("|")],
    enabled: paths.length > 0 && !readPreview(),
    queryFn: () => signThumbs(paths),
  });

  return (
    <div data-screen="animals">
      <h1 className="mt-0 text-3xl font-bold">Animals</h1>
      <AddAnimal />
      <QueryState query={pets} label="animals" />
      <div className="mb-4 flex flex-wrap gap-2">
        {BUCKETS.map((item) => (
          <button key={item.id} type="button" className={bucket === item.id ? "chip on" : "chip"} onClick={() => setBucket(item.id)}>
            {item.label}
            {pets.data ? ` (${filterAnimals(pets.data, item.id).length})` : ""}
          </button>
        ))}
      </div>
      <label className="mb-4 block text-sm">
        Search
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          className="mt-1 block w-full max-w-sm rounded-lg border border-black/10 bg-paper px-3 py-2"
        />
      </label>
      {pets.data && cards.length === 0 ? (
        <p>{q.trim() ? "No matches" : bucket === "active" ? "No animals yet." : "Nothing in this list."}</p>
      ) : null}
      <ul className="animal-list">
        {cards.map((card) => {
          const photo = card.photoPath ? thumbs.data?.[card.photoPath] : "";
          return (
            <li key={card.id} className={card.deceased ? "animal-row is-former" : "animal-row"}>
              <Link href={withPreview(`/app/animals/${card.id}/`)} className="animal-row-link">
                <span className="animal-photo">
                  {photo ? <img src={photo} alt="" /> : <span>{card.name.slice(0, 1)}</span>}
                </span>
                <span className="animal-copy">
                  <strong>
                    {card.name}
                    {card.epet ? <span className="animal-tag">ePet</span> : null}
                    {card.deceased ? <span className="animal-tag">Deceased</span> : null}
                  </strong>
                  <span className="animal-species">{[card.species, card.place].filter(Boolean).join(" · ")}</span>
                  <span className="animal-next">{card.nextCare}</span>
                  {card.carers.length > 0 ? (
                    <span className="animal-carers" aria-label={`Cared for by ${card.carers.map((person) => person.name).join(", ")}`}>
                      {card.carers.map((person) => (
                        <span key={person.id} className="animal-avatar" title={person.name}>
                          {initials(person.name)}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </span>
                <MiniDial done={card.dialDone} total={card.dialTotal} label={`${card.name} today`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MiniDial({ done, total, label }: { done: number; total: number; label: string }) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const dash = 2 * Math.PI * 16;
  return (
    <span className="animal-dial" role="img" aria-label={`${label}, ${done} of ${total}`}>
      <svg viewBox="0 0 40 40" width="48" height="48" aria-hidden="true">
        <circle cx="20" cy="20" r="16" fill="none" stroke="var(--mff-track, #d7e3d6)" strokeWidth="4" />
        <circle
          cx="20"
          cy="20"
          r="16"
          fill="none"
          stroke="var(--mff-accent, var(--color-leaf))"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${dash * fraction} ${dash}`}
          transform="rotate(-90 20 20)"
        />
        <text x="20" y="21" textAnchor="middle" fill="var(--mff-ink, currentColor)" fontSize="8" fontWeight="700">
          {total > 0 ? `${done}/${total}` : "–"}
        </text>
      </svg>
    </span>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "?").toUpperCase() + (parts[1]?.[0] || "").toUpperCase();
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
