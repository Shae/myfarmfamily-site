"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { filterAnimals, type AnimalBucket } from "@/lib/animals";
import { loadPets, loadPlaceNames } from "@/lib/queries";
import { withPreview } from "@/lib/preview";
import { QueryState } from "./TodayBoard";

const BUCKETS: Array<{ id: AnimalBucket; label: string }> = [
  { id: "active", label: "Active" },
  { id: "former", label: "Former" },
  { id: "trash", label: "Trash" },
];

export function AnimalsView() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const [bucket, setBucket] = useState<AnimalBucket>("active");
  const [q, setQ] = useState("");
  const placeName = new Map((places.data?.places ?? []).map((place) => [place.id, place.name]));
  const rows = useMemo(() => {
    const filtered = filterAnimals(pets.data ?? [], bucket);
    const needle = q.trim().toLowerCase();
    if (!needle) return filtered;
    return filtered.filter((pet) =>
      [pet.name, pet.breed, pet.common_name, pet.kind].filter(Boolean).join(" ").toLowerCase().includes(needle),
    );
  }, [pets.data, bucket, q]);

  return (
    <div data-screen="animals">
      <h1 className="serif mt-0 text-4xl text-barn">Animals</h1>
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
      {pets.data && rows.length === 0 ? (
        <p>
          {bucket === "active"
            ? "No active animals on your account yet. Add them in the app, and they'll show up here after the phone syncs."
            : "Nothing in this list."}
        </p>
      ) : null}
      <ul className="grid gap-3 p-0 md:grid-cols-2">
        {rows.map((pet) => (
          <li key={pet.id} className="card list-none">
            <Link href={withPreview(`/app/animals/${pet.id}/`)} className="flex items-center gap-3 no-underline">
              <span className="avatar" aria-hidden>
                {pet.name.slice(0, 1)}
              </span>
              <span>
                <strong className="text-ink">{pet.name}</strong>
                {pet.deceased ? <span className="ml-2 text-xs text-barn">Deceased</span> : null}
                {pet.is_epet ? <span className="ml-2 text-xs text-muted">ePet</span> : null}
                <span className="block text-sm text-muted">
                  {[pet.breed || pet.common_name || pet.kind, pet.head_count && pet.head_count > 1 ? `${pet.head_count} head` : null, pet.location_id ? placeName.get(pet.location_id) : null]
                    .filter(Boolean)
                    .join(" · ") || "Animal"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
