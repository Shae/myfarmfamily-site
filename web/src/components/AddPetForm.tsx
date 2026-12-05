"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { Sheet } from "@/components/Sheet";
import { addPetError, type AddPetInput, type SlotLimits } from "@/lib/add-pet";
import { loadAnimalBreeds, loadAnimalTypes, type AnimalTypeOption } from "@/lib/queries";
import { animalGlyph } from "@/lib/type-icons";
import { insertPet } from "@/lib/writes";
import { withPreview } from "@/lib/preview";
import type { PetRow, PlaceName } from "@/lib/types";

/** AnimalGroup.VALUES labels used by AnimalPickerSheet group rows. */
const GROUPS: { id: string; label: string }[] = [
  { id: "unknown", label: "Unknown" },
  { id: "mammal", label: "Mammal" },
  { id: "bird", label: "Bird" },
  { id: "reptile", label: "Reptile" },
  { id: "amphibian", label: "Amphibian" },
  { id: "fish", label: "Fish" },
  { id: "insect", label: "Insect" },
  { id: "invertebrate", label: "Invertebrate" },
];

const SEX: { id: AddPetInput["sex"]; label: string }[] = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
  { id: "unknown", label: "Unknown" },
];

type Picker = "group" | "type" | "breed" | "sex" | "place" | "mom" | "dad" | null;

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
  const dateRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [group, setGroup] = useState(false);
  const [animalGroup, setAnimalGroup] = useState("");
  const [typeId, setTypeId] = useState("");
  const [typeLabel, setTypeLabel] = useState("");
  const [breedId, setBreedId] = useState("");
  const [breedText, setBreedText] = useState("");
  const [sex, setSex] = useState<AddPetInput["sex"]>("unknown");
  const [birthday, setBirthday] = useState("");
  const [locationId, setLocationId] = useState("");
  const [headCount, setHeadCount] = useState("");
  const [female, setFemale] = useState(0);
  const [male, setMale] = useState(0);
  const [originNotes, setOriginNotes] = useState("");
  const [damId, setDamId] = useState("");
  const [sireId, setSireId] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [help, setHelp] = useState("");
  const [query, setQuery] = useState("");
  const [custom, setCustom] = useState(false);
  const [customText, setCustomText] = useState("");

  const breeds = useQuery({
    queryKey: ["animal-breeds", typeId],
    queryFn: () => loadAnimalBreeds(typeId),
    enabled: Boolean(typeId),
  });

  const catalog = types.data ?? [];
  const groupSet = animalGroup !== "" && animalGroup !== "unknown";
  const total = Math.max(0, Math.floor(Number(headCount) || 0));
  const placeName = places.find((place) => place.id === locationId)?.name ?? "";
  const damName = pets.find((pet) => pet.id === damId)?.name ?? "";
  const sireName = pets.find((pet) => pet.id === sireId)?.name ?? "";
  const sexLabel = SEX.find((row) => row.id === sex)?.label ?? "Unknown";
  const groupLabel = GROUPS.find((row) => row.id === animalGroup)?.label ?? "";

  const input: AddPetInput = {
    name,
    nickname,
    group,
    typeLabel,
    typeId,
    animalGroup,
    breedLabel: breedText,
    breedId: breedText && !breedId ? "" : breedId,
    sex,
    birthday,
    locationId,
    headCount: total,
    female,
    male,
    originNotes,
    damPetId: damId,
    damName,
    sirePetId: sireId,
    sireName,
  };

  function openPicker(next: Picker) {
    setQuery("");
    setCustom(false);
    setCustomText("");
    setPicker(next);
  }

  function chooseGroup(id: string) {
    if (id !== animalGroup) {
      setTypeId("");
      setTypeLabel("");
      setBreedId("");
      setBreedText("");
    }
    setAnimalGroup(id);
    setPicker(null);
  }

  function chooseType(row: AnimalTypeOption) {
    setAnimalGroup(row.group || animalGroup);
    setTypeId(row.typeId);
    setTypeLabel(row.label);
    setBreedId("");
    setBreedText("");
    setPicker(null);
  }

  function chooseCustomType(typed: string) {
    const label = typed.trim();
    if (!label) return;
    const match = catalog.find((row) => row.label.toLowerCase() === label.toLowerCase() && (!groupSet || row.group === animalGroup));
    if (match) chooseType(match);
    else {
      setTypeId("");
      setTypeLabel(label);
      setBreedId("");
      setBreedText("");
      setPicker(null);
    }
  }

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

  const needle = query.trim().toLowerCase();
  const typeRows = useMemo(
    () => catalog.filter((row) => (!groupSet || row.group === animalGroup) && (!needle || row.label.toLowerCase().includes(needle))),
    [catalog, groupSet, animalGroup, needle],
  );
  const breedRows = (breeds.data ?? []).filter((row) => !needle || row.label.toLowerCase().includes(needle));

  return (
    <form
      className="add-pet"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2 className="add-pet-title add-pet-wide">{group ? "Add group" : "Add animal"}</h2>
      <div className="add-col">
        <section className="add-card">
          <h3 className="add-card-title">{group ? "Group name" : "Name"}</h3>
          <label className="mff-field">
            <span>{group ? "Group name" : "Name"}</span>
            <input value={name} placeholder={group ? "Add group name" : "Add name"} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="mff-field">
            <span>Nickname</span>
            <input value={nickname} placeholder="Add nickname" onChange={(event) => setNickname(event.target.value)} />
          </label>
        </section>

        <section className="add-card">
          <div className="add-card-head">
            <h3 className="add-card-title">Record</h3>
            <button type="button" className="add-info" aria-label="About this record" onClick={() => setHelp("A group is one record for several animals you track together, like a flock or a tank.")}>
              <FarmIcon name="info" size={24} />
            </button>
          </div>
          <div className="kind-toggle" role="group" aria-label="Record">
            <button type="button" aria-pressed={!group} onClick={() => setGroup(false)}>One pet</button>
            <button type="button" aria-pressed={group} onClick={() => setGroup(true)}>Group</button>
          </div>
        </section>

        <section className="add-card">
          <Step
            n={1}
            label="Group"
            value={groupLabel}
            onOpen={() => openPicker("group")}
          />
          <Step
            n={2}
            label="Type"
            value={typeLabel}
            disabled={!groupSet}
            onOpen={() => openPicker("type")}
          />
          <Step
            n={3}
            label="Breed"
            value={breedText}
            disabled={!groupSet}
            onOpen={() => openPicker("breed")}
          />
        </section>
      </div>

      <div className="add-col">
        <section className="add-card">
          {group ? (
            <>
              <label className="mff-field">
                <span>How many</span>
                <input
                  inputMode="numeric"
                  value={headCount}
                  placeholder="Starting count"
                  onChange={(event) => {
                    const raw = event.target.value.replace(/[^\d]/g, "");
                    const next = Math.max(0, Math.floor(Number(raw) || 0));
                    setHeadCount(raw);
                    setFemale((count) => Math.min(count, next));
                    setMale((count) => Math.min(count, next));
                  }}
                />
              </label>
              <p className="add-help">Count only changes when you log add, died, adjust, or break out. You cannot type over the number later.</p>
              <h3 className="add-card-title add-tallies">Female and male</h3>
              <Split label="Female" max={Math.max(total, female)} value={female} onChange={(count) => setFemale(Math.min(count, Math.max(0, total - male)))} />
              <Split label="Male" max={Math.max(total, male)} value={male} onChange={(count) => setMale(Math.min(count, Math.max(0, total - female)))} />
              <p className="add-help">The number you entered starts as unknown. Female and male share that pool. Leftover stays unknown.</p>
            </>
          ) : (
            <>
              <h3 className="add-card-title">Sex</h3>
              <button type="button" className="add-dropdown" onClick={() => openPicker("sex")}>{sexLabel}</button>
            </>
          )}
        </section>

        <section className="add-card">
          <h3 className="add-card-title">{birthdayLabel(animalGroup)}</h3>
          <p className="add-date-value">{birthday ? mediumDate(birthday) : ""}</p>
          <div className="add-text-actions">
            <button type="button" onClick={() => dateRef.current?.showPicker?.()}>Pick date</button>
            <button type="button" onClick={() => setBirthday("")}>Clear</button>
          </div>
          <input ref={dateRef} className="add-date-input" type="date" value={birthday} onChange={(event) => setBirthday(event.target.value)} />
        </section>

        <section className="add-card">
          <h3 className="add-card-title">Place</h3>
          <button type="button" className="add-dropdown" onClick={() => openPicker("place")}>{placeName || "No location"}</button>
          <label className="mff-field">
            <span>Origin notes</span>
            <textarea value={originNotes} placeholder="Where it came from, who bred it, rescue story" onChange={(event) => setOriginNotes(event.target.value)} />
          </label>
          <ParentStep label="Mom" value={damName} onOpen={() => openPicker("mom")} />
          <ParentStep label="Dad" value={sireName} onOpen={() => openPicker("dad")} />
        </section>
      </div>

      {message ? <p className="add-error add-pet-wide">{message}</p> : null}
      <div className="add-foot add-pet-wide">
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="submit" className="add-save" disabled={saving}>Save</button>
      </div>

      {help ? (
        <Sheet title="Record" onClose={() => setHelp("")}>
          <h2 className="add-sheet-title">Record</h2>
          <p>{help}</p>
        </Sheet>
      ) : null}
      {picker ? (
        <Sheet title={pickerTitle(picker)} onClose={() => setPicker(null)}>
          <h2 className="add-sheet-title">{pickerTitle(picker)}</h2>
          {picker === "type" || picker === "breed" ? (
            <label className="mff-field">
              <span>Search</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          ) : null}
          {picker === "type" && custom ? (
            <label className="mff-field">
              <span>What kind?</span>
              <input
                value={customText}
                onChange={(event) => setCustomText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    chooseCustomType(customText);
                  }
                }}
              />
            </label>
          ) : null}
          {picker === "breed" && custom ? (
            <label className="mff-field">
              <span>What kind?</span>
              <input
                value={customText}
                onChange={(event) => setCustomText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    const typed = customText.trim();
                    if (!typed) return;
                    const match = breedRows.find((row) => row.label.toLowerCase() === typed.toLowerCase());
                    setBreedId(match?.breedId ?? "");
                    setBreedText(match?.label ?? typed);
                    setPicker(null);
                  }
                }}
              />
            </label>
          ) : null}
          <div className="picker-list">
            {picker === "group"
              ? GROUPS.map((row) => (
                <PickerRow key={row.id} glyph={animalGlyph("", row.id)} label={row.label} onPick={() => chooseGroup(row.id)} />
              ))
              : null}
            {picker === "type" ? (
              <>
                {typeRows.map((row) => (
                  <PickerRow key={row.typeId} glyph={animalGlyph(row.typeId, row.group)} label={row.label} onPick={() => chooseType(row)} />
                ))}
                <PickerRow glyph={null} label="Other" onPick={() => setCustom(true)} />
              </>
            ) : null}
            {picker === "breed" ? (
              <>
                {breedRows.map((row) => (
                  <PickerRow
                    key={row.breedId}
                    glyph={animalGlyph(typeId, animalGroup)}
                    label={row.label}
                    onPick={() => {
                      setBreedId(row.breedId);
                      setBreedText(row.label);
                      setPicker(null);
                    }}
                  />
                ))}
                <PickerRow glyph={null} label="Other" onPick={() => setCustom(true)} />
              </>
            ) : null}
            {picker === "sex"
              ? SEX.map((row) => (
                <PickerRow key={row.id} glyph={null} label={row.label} onPick={() => { setSex(row.id); setPicker(null); }} />
              ))
              : null}
            {picker === "place" ? (
              <>
                <PickerRow glyph={null} label="No location" onPick={() => { setLocationId(""); setPicker(null); }} />
                {places.map((place) => (
                  <PickerRow key={place.id} glyph={null} label={place.name} onPick={() => { setLocationId(place.id); setPicker(null); }} />
                ))}
              </>
            ) : null}
            {picker === "mom" || picker === "dad" ? (
              <>
                <PickerRow glyph={null} label="Select" onPick={() => { if (picker === "mom") setDamId(""); else setSireId(""); setPicker(null); }} />
                {pets.map((pet) => (
                  <PickerRow
                    key={pet.id}
                    glyph={animalGlyph(String(pet.animal_type_id ?? pet.species_id ?? ""), String(pet.animal_group ?? ""))}
                    label={pet.name}
                    onPick={() => {
                      if (picker === "mom") setDamId(pet.id);
                      else setSireId(pet.id);
                      setPicker(null);
                    }}
                  />
                ))}
              </>
            ) : null}
          </div>
        </Sheet>
      ) : null}
    </form>
  );
}

function Step({ n, label, value, disabled, onOpen }: { n: number; label: string; value: string; disabled?: boolean; onOpen: () => void }) {
  return (
    <div className={disabled ? "picker-step is-locked" : "picker-step"}>
      <div className="picker-step-label"><b>{n})</b> {label}</div>
      <button type="button" className="picker-step-row" disabled={disabled} onClick={onOpen}>
        <span className={value ? "" : "is-hint"}>{value || "Select"}</span>
        <Chevron />
      </button>
    </div>
  );
}

function ParentStep({ label, value, onOpen }: { label: string; value: string; onOpen: () => void }) {
  return (
    <div className="picker-step">
      <div className="picker-step-label">{label}</div>
      <button type="button" className="picker-step-row" onClick={onOpen}>
        <span className={value ? "" : "is-hint"}>{value || "Select"}</span>
        <Chevron />
      </button>
    </div>
  );
}

function PickerRow({ glyph, label, onPick }: { glyph: string | null; label: string; onPick: () => void }) {
  return (
    <button type="button" className="picker-row" onClick={onPick}>
      {glyph ? <FarmIcon name={glyph} size={24} /> : <span className="picker-row-gap" />}
      <span>{label}</span>
    </button>
  );
}

function Split({ label, max, value, onChange }: { label: string; max: number; value: number; onChange: (next: number) => void }) {
  const top = Math.max(1, max);
  return (
    <label className="add-split">
      <span>{label}</span>
      <input type="range" min={0} max={top} step={1} value={Math.min(value, top)} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function Chevron() {
  return (
    <svg className="add-chevron" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path fill="currentColor" d="M9.3 6.3 14.9 12 9.3 17.7 10.7 19.1 17.8 12 10.7 4.9z" />
    </svg>
  );
}

function pickerTitle(picker: Exclude<Picker, null>): string {
  if (picker === "group") return "Group";
  if (picker === "type") return "Type";
  if (picker === "breed") return "Breed";
  if (picker === "sex") return "Sex";
  if (picker === "place") return "Place";
  if (picker === "mom") return "Mom";
  return "Dad";
}

function birthdayLabel(group: string): string {
  if (group === "bird" || group === "reptile" || group === "fish" || group === "insect" || group === "amphibian" || group === "invertebrate") {
    return "Hatch / origin date";
  }
  return "Birthday";
}

function mediumDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(undefined, { dateStyle: "medium" });
}
