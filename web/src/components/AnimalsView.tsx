"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { filterAnimals, type AnimalBucket } from "@/lib/animals";
import { loadPets, loadPlaceNames } from "@/lib/queries";
import { withPreview } from "@/lib/preview";
import { QueryState } from "./QueryState";
import { saveAnimal } from "@/lib/writes";
import { readPetPage, writePetPage } from "@/lib/device-settings";

const BUCKETS: Array<{ id: AnimalBucket; label: string }> = [
  { id: "active", label: "Active" },
  { id: "former", label: "Former" },
  { id: "trash", label: "Trash" },
];

export function AnimalsView() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const [bucket, setBucket] = useState<AnimalBucket>("active");
  const [view, setView] = useState<"tiles" | "cards">("tiles");
  useEffect(() => {
    setView(readPetPage() === "simple" ? "cards" : "tiles");
  }, []);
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
      <div className="mb-4 flex gap-2">
        <button type="button" className={view === "tiles" ? "chip on" : "chip"} onClick={() => { writePetPage("detailed"); setView("tiles"); }}>
          Tiles
        </button>
        <button type="button" className={view === "cards" ? "chip on" : "chip"} onClick={() => { writePetPage("simple"); setView("cards"); }}>
          Cards
        </button>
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
          {q.trim() ? "No matches" : bucket === "active" ? "No animals yet." : "Nothing in this list."}
        </p>
      ) : null}
      <ul className={view === "tiles" ? "tile-grid" : "grid gap-3 p-0 md:grid-cols-2"}>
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
