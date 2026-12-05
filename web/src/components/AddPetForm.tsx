"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { addPetError, type AddPetInput, type SlotLimits } from "@/lib/add-pet";
import { loadAnimalBreeds, loadAnimalTypes } from "@/lib/queries";
import { insertPet } from "@/lib/writes";
import { withPreview } from "@/lib/preview";
import type { PetRow, PlaceName } from "@/lib/types";

const GROUPS = ["mammal", "bird", "reptile", "amphibian", "fish", "insect", "invertebrate"];

export function AddPetForm({
  places,
  pets,
  limits,
  onClose,
}: {
  places: PlaceName[];
  pets: PetRow[];
  limits: SlotLimits;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const types = useQuery({ queryKey: ["animal-types"], queryFn: loadAnimalTypes });
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [group, setGroup] = useState(false);
  const [filter, setFilter] = useState("");
  const [typeId, setTypeId] = useState("");
  const [customGroup, setCustomGroup] = useState("");
  const [breedId, setBreedId] = useState("");
  const [breedText, setBreedText] = useState("");
  const [sex, setSex] = useState<AddPetInput["sex"]>("unknown");
  const [birthday, setBirthday] = useState("");
  const [locationId, setLocationId] = useState("");
  const [headCount, setHeadCount] = useState("");
  const [female, setFemale] = useState("");
  const [male, setMale] = useState("");
  const [originNotes, setOriginNotes] = useState("");
  const [damId, setDamId] = useState("");
  const [sireId, setSireId] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const breeds = useQuery({
    queryKey: ["animal-breeds", typeId],
    queryFn: () => loadAnimalBreeds(typeId),
    enabled: Boolean(typeId) && typeId !== "custom",
  });

  const catalog = types.data ?? [];
  const needle = filter.trim().toLowerCase();
  const shown = useMemo(
    () => catalog.filter((row) => !needle || row.label.toLowerCase().includes(needle) || row.typeId.includes(needle)).slice(0, 80),
    [catalog, needle],
  );
  const picked = catalog.find((row) => row.typeId === typeId);
  const custom = typeId === "custom";
  const typeLabel = custom ? filter.trim() : picked?.label ?? "";
  const animalGroup = custom ? customGroup : picked?.group ?? "";
  const breedPick = (breeds.data ?? []).find((row) => row.breedId === breedId);
  const breedLabel = breedText.trim() || breedPick?.label || "";

  const input: AddPetInput = {
    name,
    nickname,
    group,
    typeLabel,
    typeId: custom ? "" : typeId,
    animalGroup,
    breedLabel,
    breedId: breedText.trim() ? "" : breedId,
    sex,
    birthday,
    locationId,
    headCount: Number(headCount),
    female: Number(female) || 0,
    male: Number(male) || 0,
    originNotes,
    damPetId: damId,
    damName: pets.find((pet) => pet.id === damId)?.name ?? "",
    sirePetId: sireId,
    sireName: pets.find((pet) => pet.id === sireId)?.name ?? "",
  };

  async function save() {
    const invalid = addPetError(input);
    if (invalid) {
      setMessage(invalid);
      return;
    }
    setSaving(true);
    const result = await insertPet(input, limits);
    setSaving(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    await client.invalidateQueries({ queryKey: ["pets"] });
    if (result.id) window.location.assign(withPreview(`/app/animals/${result.id}/`));
    else onClose();
  }

  return (
    <form
      className="add-pet"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2 className="mt-0">{group ? "Add group" : "Add animal"}</h2>
      <label>
        Record
        <select value={group ? "group" : "individual"} onChange={(event) => setGroup(event.target.value === "group")}>
          <option value="individual">One pet</option>
          <option value="group">Group</option>
        </select>
      </label>
      <label>
        {group ? "Group name" : "Name"}
        <input value={name} placeholder={group ? "Add group name" : "Add name"} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Nickname
        <input value={nickname} placeholder="Add nickname" onChange={(event) => setNickname(event.target.value)} />
      </label>
      <label>
        Pet type
        <input value={filter} placeholder="Type to filter or add" onChange={(event) => setFilter(event.target.value)} />
        <select
          value={typeId}
          onChange={(event) => {
            setTypeId(event.target.value);
            setBreedId("");
            setBreedText("");
          }}
        >
          <option value="">Tap to choose</option>
          {shown.map((row) => (
            <option key={row.typeId} value={row.typeId}>{row.label}</option>
          ))}
          {needle && !shown.some((row) => row.label.toLowerCase() === needle) ? <option value="custom">Use “{filter.trim()}”</option> : null}
        </select>
      </label>
      {custom ? (
        <label>
          Animal group
          <select value={customGroup} onChange={(event) => setCustomGroup(event.target.value)}>
            <option value="">Tap to choose</option>
            {GROUPS.map((row) => (
              <option key={row} value={row}>{row[0].toUpperCase() + row.slice(1)}</option>
            ))}
          </select>
        </label>
      ) : null}
      <label>
        Breed
        <select value={breedId} onChange={(event) => { setBreedId(event.target.value); setBreedText(""); }}>
          <option value="">No breed yet</option>
          {(breeds.data ?? []).map((row) => (
            <option key={row.breedId} value={row.breedId}>{row.label}</option>
          ))}
        </select>
        <input value={breedText} placeholder="Or type a breed" onChange={(event) => setBreedText(event.target.value)} />
      </label>
      {group ? (
        <>
          <label>
            How many
            <input inputMode="numeric" value={headCount} placeholder="Starting count" onChange={(event) => setHeadCount(event.target.value)} />
          </label>
          <p className="add-help">Count only changes when you log add, died, adjust, or break out. You cannot type over the number later.</p>
          <label>
            Female
            <input inputMode="numeric" value={female} onChange={(event) => setFemale(event.target.value)} />
          </label>
          <label>
            Male
            <input inputMode="numeric" value={male} onChange={(event) => setMale(event.target.value)} />
          </label>
          <p className="add-help">The number you entered starts as unknown. Female and male share that pool. Leftover stays unknown.</p>
        </>
      ) : (
        <label>
          Sex
          <select value={sex} onChange={(event) => setSex(event.target.value as AddPetInput["sex"])}>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="unknown">Unknown</option>
          </select>
        </label>
      )}
      <label>
        {group ? "Hatch / origin date" : "Birthday"}
        <input type="date" value={birthday} onChange={(event) => setBirthday(event.target.value)} />
      </label>
      <label>
        Place
        <select value={locationId} onChange={(event) => setLocationId(event.target.value)}>
          <option value="">Tap to choose</option>
          {places.map((place) => (
            <option key={place.id} value={place.id}>{place.name}</option>
          ))}
        </select>
      </label>
      <label>
        Mom
        <select value={damId} onChange={(event) => setDamId(event.target.value)}>
          <option value="">Tap to choose</option>
          {pets.map((pet) => (
            <option key={pet.id} value={pet.id}>{pet.name}</option>
          ))}
        </select>
      </label>
      <label>
        Dad
        <select value={sireId} onChange={(event) => setSireId(event.target.value)}>
          <option value="">Tap to choose</option>
          {pets.map((pet) => (
            <option key={pet.id} value={pet.id}>{pet.name}</option>
          ))}
        </select>
      </label>
      <label>
        Origin notes
        <textarea value={originNotes} placeholder="Where it came from, who bred it, rescue story" onChange={(event) => setOriginNotes(event.target.value)} />
      </label>
      {message ? <p>{message}</p> : null}
      <div className="add-actions">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn" disabled={saving}>{group ? "Add group" : "Save"}</button>
      </div>
    </form>
  );
}
