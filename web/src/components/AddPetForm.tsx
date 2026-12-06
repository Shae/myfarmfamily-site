"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { SelectField } from "@/components/SelectField";
import { Sheet } from "@/components/Sheet";
import {
  addPetError,
  defaultPlaceId,
  parentChoices,
  usesHatchDate,
  type AddPetInput,
  type SlotLimits,
} from "@/lib/add-pet";
import { loadAnimalBreeds, loadAnimalTypes, loadFamilyMainPlace, type AnimalTypeOption } from "@/lib/queries";
import { animalGlyph } from "@/lib/type-icons";
import { encodeJpeg, uploadCardPhoto } from "@/lib/photos";
import { insertPet } from "@/lib/writes";
import { readPreview, withPreview } from "@/lib/preview";
import type { PetRow, PlaceName } from "@/lib/types";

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

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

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
  const mainPlace = useQuery({ queryKey: ["family-main-place"], queryFn: loadFamilyMainPlace });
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
  const [placeChosen, setPlaceChosen] = useState(false);
  const [headCount, setHeadCount] = useState("");
  const [female, setFemale] = useState(0);
  const [male, setMale] = useState(0);
  const [originNotes, setOriginNotes] = useState("");
  const [damId, setDamId] = useState("");
  const [damName, setDamName] = useState("");
  const [sireId, setSireId] = useState("");
  const [sireName, setSireName] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [picker, setPicker] = useState<Picker>(null);
  const [query, setQuery] = useState("");
  const [custom, setCustom] = useState(false);
  const [customText, setCustomText] = useState("");
  const [help, setHelp] = useState("");
  const [dateOpen, setDateOpen] = useState(false);

  const breeds = useQuery({
    queryKey: ["animal-breeds", typeId],
    queryFn: () => loadAnimalBreeds(typeId),
    enabled: Boolean(typeId),
  });

  useEffect(() => {
    if (placeChosen || mainPlace.isPending) return;
    setLocationId(defaultPlaceId(places, mainPlace.data ?? ""));
  }, [places, placeChosen, mainPlace.data, mainPlace.isPending]);

  const catalog = types.data ?? [];
  const groupSet = animalGroup !== "" && animalGroup !== "unknown";
  const total = Math.max(0, Math.floor(Number(headCount) || 0));
  const placeName = places.find((place) => place.id === locationId)?.name ?? "";
  const sexLabel = SEX.find((row) => row.id === sex)?.label ?? "Unknown";
  const groupLabel = GROUPS.find((row) => row.id === animalGroup)?.label ?? "";
  const hatch = usesHatchDate(animalGroup);
  const momLabel = group ? "Mom (if known)" : "Mom";
  const dadLabel = group ? "Dad (if known)" : "Dad";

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
      setDamId("");
      setDamName("");
      setSireId("");
      setSireName("");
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

  async function save(openEdit: boolean) {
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
    if (result.id && photoFile) {
      const jpeg = await encodeJpeg(photoFile);
      if (jpeg) await uploadCardPhoto(result.id, jpeg, Boolean(readPreview()), "banner");
    }
    if (result.id) {
      const path = openEdit ? `/app/animals/${result.id}/?edit=1` : `/app/animals/${result.id}/`;
      window.location.assign(withPreview(path));
    } else onClose();
  }

  const needle = query.trim().toLowerCase();
  const typeRows = useMemo(
    () => catalog.filter((row) => (!groupSet || row.group === animalGroup) && (!needle || row.label.toLowerCase().includes(needle))),
    [catalog, groupSet, animalGroup, needle],
  );
  const breedRows = (breeds.data ?? []).filter((row) => !needle || row.label.toLowerCase().includes(needle));
  const parents = parentChoices(
    pets.map((pet) => ({
      id: pet.id,
      name: pet.name,
      sex: pet.sex,
      archived: pet.archived,
      status: pet.status,
      purged: Boolean(pet.server_purged_at),
      animalGroup: pet.animal_group,
      typeId: pet.animal_type_id || pet.species_id,
      typeKey: pet.type || pet.common_name,
    })),
    picker === "dad" ? "sire" : "dam",
    { animalGroup, typeId, typeKey: typeLabel },
  ).filter((pet) => !needle || pet.name.toLowerCase().includes(needle));

  return (
    <form
      className="add-pet"
      onSubmit={(event) => {
        event.preventDefault();
        void save(false);
      }}
    >
      <h1 className="add-pet-title add-pet-wide">{group ? "Add group" : "Add animal"}</h1>

      <div className="add-photo add-pet-wide mff-file">
        <label className="add-photo-well">
          {photoUrl ? (
            <img src={photoUrl} alt="" />
          ) : (
            <FarmIcon name={animalGlyph(typeId, animalGroup) ?? "group_unknown"} size={48} />
          )}
          <span className="add-photo-badge" aria-hidden="true">
            <Camera />
          </span>
          <input
            type="file"
            accept="image/*"
            aria-label="Add photo"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setPhotoFile(file);
              setPhotoUrl(file ? URL.createObjectURL(file) : "");
            }}
          />
        </label>
        <p className="add-photo-label">Add photo</p>
      </div>

      <section className="add-card">
        <h2 className="add-card-title">Name</h2>
        <Box value={name} placeholder="Add name" onChange={setName} />
        <Box value={nickname} placeholder="Add nickname" onChange={setNickname} />
      </section>

      <section className="add-card">
        <div className="add-card-head">
          <h2 className="add-card-title">Record</h2>
          <Info onClick={() => setHelp("A group is one record for several animals you track together, like a flock or a tank.")} label="About this record" />
        </div>
        <div className="kind-toggle" role="group" aria-label="Record">
          <button type="button" aria-pressed={!group} onClick={() => setGroup(false)}>One pet</button>
          <button type="button" aria-pressed={group} onClick={() => setGroup(true)}>Group</button>
        </div>
      </section>

      <section className="add-card">
        <Step n="1) Animal group" value={groupLabel} onOpen={() => openPicker("group")} />
        <Step n="2) Type" value={typeLabel} disabled={!groupSet} onOpen={() => openPicker("type")} />
        <Step n="3) Breed" value={breedText} disabled={!groupSet} onOpen={() => openPicker("breed")} />
      </section>

      <section className="add-card">
        {group ? (
          <>
            <h2 className="add-card-title">How many</h2>
            <Box
              value={headCount}
              placeholder="Starting count"
              numeric
              onChange={(next) => {
                const raw = next.replace(/[^\d]/g, "");
                const count = Math.max(0, Math.floor(Number(raw) || 0));
                setHeadCount(raw);
                setFemale((value) => Math.min(value, count));
                setMale((value) => Math.min(value, count));
              }}
            />
            <p className="add-help">Count only changes when you log add, died, adjust, or break out. You cannot type over the number later.</p>
            <h2 className="add-tallies">Sex tallies</h2>
            <Split label="Female" max={Math.max(total, female)} value={female} onChange={(count) => setFemale(Math.min(count, Math.max(0, total - male)))} />
            <Split label="Male" max={Math.max(total, male)} value={male} onChange={(count) => setMale(Math.min(count, Math.max(0, total - female)))} />
            <p className="add-help">The number you entered starts as unknown. Female and male share that pool. Leftover stays unknown.</p>
          </>
        ) : (
          <>
            <div className="add-card-head">
              <h2 className="add-card-title">Sex</h2>
              <Info onClick={() => setHelp("Female, male, or unknown.")} label="About sex" />
            </div>
            <button type="button" className="add-secondary add-secondary-wide" onClick={() => openPicker("sex")}>{sexLabel}</button>
          </>
        )}
      </section>

      <section className="add-card">
        <div className="add-card-head">
          <h2 className="add-card-title">{hatch ? "Hatch date" : "Birthday"}</h2>
          <Info onClick={() => setHelp("Use an estimate if you're not sure; the age updates on its own.")} label="About this date" />
        </div>
        <p className="add-date-value">{birthday ? mediumDate(birthday) : ""}</p>
        <div className="add-text-actions">
          <button type="button" onClick={() => setDateOpen(true)}>Pick a date</button>
          <button type="button" onClick={() => setBirthday("")}>Clear date</button>
        </div>
      </section>

      <section className="add-card">
        <h2 className="add-card-title">Place</h2>
        <button type="button" className="add-secondary add-secondary-wide" onClick={() => openPicker("place")}>{placeName || "No location"}</button>
        <Box value={originNotes} placeholder="Where it came from, who bred it, rescue story" multiline onChange={setOriginNotes} />
        <ParentStep label={momLabel} value={damName} glyph="female" onOpen={() => openPicker("mom")} onInfo={() => setHelp("Pick from your animals to link family trees, or just type a name.")} />
        <ParentStep label={dadLabel} value={sireName} glyph="male" onOpen={() => openPicker("dad")} onInfo={() => setHelp("Pick from your animals to link family trees, or just type a name.")} />
      </section>

      {message ? <p className="add-error add-pet-wide">{message}</p> : null}
      <div className="add-foot add-pet-wide">
        <button type="button" className="add-secondary" disabled={saving} onClick={() => void save(true)}>Add more detail</button>
        <button type="submit" className="add-save" disabled={saving}>Save</button>
      </div>

      {help ? (
        <Sheet title="Help" onClose={() => setHelp("")}>
          <p>{help}</p>
        </Sheet>
      ) : null}
      {dateOpen ? (
        <DateWheels
          value={birthday}
          onCancel={() => setDateOpen(false)}
          onSave={(iso) => {
            setBirthday(iso);
            setDateOpen(false);
          }}
        />
      ) : null}
      {picker ? (
        <Sheet title={pickerTitle(picker, momLabel, dadLabel)} onClose={() => setPicker(null)}>
          <h2 className="add-sheet-title">{pickerTitle(picker, momLabel, dadLabel)}</h2>
          {picker === "type" || picker === "breed" || picker === "mom" || picker === "dad" ? (
            <Box value={query} placeholder="Search" onChange={setQuery} />
          ) : null}
          {picker === "type" && custom ? <Box value={customText} placeholder="What kind?" onChange={setCustomText} /> : null}
          {picker === "breed" && custom ? <Box value={customText} placeholder="What kind?" onChange={setCustomText} /> : null}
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
                <PickerRow glyph={null} label="Other" onPick={() => { if (customText.trim()) chooseCustomType(customText); else setCustom(true); }} />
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
                <PickerRow
                  glyph={null}
                  label="Other"
                  onPick={() => {
                    const typed = customText.trim();
                    if (!typed) {
                      setCustom(true);
                      return;
                    }
                    const match = breedRows.find((row) => row.label.toLowerCase() === typed.toLowerCase());
                    setBreedId(match?.breedId ?? "");
                    setBreedText(match?.label ?? typed);
                    setPicker(null);
                  }}
                />
              </>
            ) : null}
            {picker === "sex"
              ? SEX.map((row) => (
                <PickerRow key={row.id} glyph={null} label={row.label} onPick={() => { setSex(row.id); setPicker(null); }} />
              ))
              : null}
            {picker === "place" ? (
              <>
                <PickerRow glyph={null} label="No location" onPick={() => { setPlaceChosen(true); setLocationId(""); setPicker(null); }} />
                {places.map((place) => (
                  <PickerRow key={place.id} glyph={null} label={place.name} onPick={() => { setPlaceChosen(true); setLocationId(place.id); setPicker(null); }} />
                ))}
              </>
            ) : null}
            {picker === "mom" || picker === "dad" ? (
              <>
                {parents.map((pet) => (
                  <PickerRow
                    key={pet.id}
                    glyph={animalGlyph(pet.typeId ?? "", pet.animalGroup ?? "")}
                    label={pet.name}
                    onPick={() => {
                      if (picker === "mom") {
                        setDamId(pet.id);
                        setDamName(pet.name);
                      } else {
                        setSireId(pet.id);
                        setSireName(pet.name);
                      }
                      setPicker(null);
                    }}
                  />
                ))}
                {query.trim() ? (
                  <PickerRow
                    glyph={null}
                    label={`Use “${query.trim()}”`}
                    onPick={() => {
                      if (picker === "mom") {
                        setDamId("");
                        setDamName(query.trim());
                      } else {
                        setSireId("");
                        setSireName(query.trim());
                      }
                      setPicker(null);
                    }}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        </Sheet>
      ) : null}
    </form>
  );
}

function Box({
  value,
  placeholder,
  onChange,
  multiline = false,
  numeric = false,
}: {
  value: string;
  placeholder: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  numeric?: boolean;
}) {
  return (
    <div className="mff-box">
      {multiline ? (
        <textarea value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input value={value} placeholder={placeholder} inputMode={numeric ? "numeric" : undefined} onChange={(event) => onChange(event.target.value)} />
      )}
      {value ? (
        <button type="button" className="mff-clear" aria-label={`Clear ${placeholder}`} onClick={() => onChange("")}>
          <ClearMark />
        </button>
      ) : null}
    </div>
  );
}

function Step({ n, value, disabled, onOpen }: { n: string; value: string; disabled?: boolean; onOpen: () => void }) {
  return (
    <div className={disabled ? "picker-block is-locked" : "picker-block"}>
      <div className="picker-step-label"><b>{n}</b></div>
      <button type="button" className="picker-step" disabled={disabled} onClick={onOpen}>
        <span className={value ? "" : "is-hint"}>{value || "Select"}</span>
        <Chevron />
      </button>
    </div>
  );
}

function ParentStep({ label, value, glyph, onOpen, onInfo }: { label: string; value: string; glyph: "female" | "male"; onOpen: () => void; onInfo: () => void }) {
  return (
    <div className="parent-step">
      <div className="add-card-head">
        <SexMark kind={glyph} />
        <h2 className="add-card-title">{label}</h2>
        <Info onClick={onInfo} label={`About ${label}`} />
      </div>
      <button type="button" className="picker-step" onClick={onOpen}>
        {value ? (
          <span className="parent-thumb" aria-hidden="true">
            <SexMark kind={glyph} />
          </span>
        ) : null}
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
      <span>{label} {value}</span>
      <input type="range" min={0} max={top} step={1} value={Math.min(value, top)} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function Info({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="add-info" aria-label={label} onClick={onClick}>
      <FarmIcon name="info" size={24} />
    </button>
  );
}

function DateWheels({ value, onCancel, onSave }: { value: string; onCancel: () => void; onSave: (iso: string) => void }) {
  const today = new Date();
  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const [year, setYear] = useState(parsed ? Number(parsed[1]) : today.getFullYear());
  const [month, setMonth] = useState(parsed ? Number(parsed[2]) - 1 : today.getMonth());
  const [day, setDay] = useState(parsed ? Number(parsed[3]) : today.getDate());
  const years = [];
  for (let next = today.getFullYear(); next >= 1900; next -= 1) years.push(next);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  const days = new Date(year, month + 1, 0).getDate();
  const safeDay = Math.min(day, days);
  function clamped() {
    const picked = new Date(year, month, safeDay);
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const used = picked > end ? end : picked;
    return `${used.getFullYear()}-${String(used.getMonth() + 1).padStart(2, "0")}-${String(used.getDate()).padStart(2, "0")}`;
  }
  return (
    <div className="add-date-backdrop" role="presentation">
      <div className="add-date-card" role="dialog" aria-modal="true" aria-label={value ? "Change date" : "Pick a date"}>
        <div className="add-wheels">
          <Wheel label="Month" value={String(month)} options={MONTHS.map((label, index) => ({ id: String(index), label }))} onChange={(next) => setMonth(Number(next))} />
          <Wheel label="Day" value={String(safeDay)} options={Array.from({ length: days }, (_, index) => ({ id: String(index + 1), label: String(index + 1) }))} onChange={(next) => setDay(Number(next))} />
          <Wheel label="Year" value={String(year)} options={years.map((item) => ({ id: String(item), label: String(item) }))} onChange={(next) => setYear(Number(next))} />
        </div>
        <div className="add-date-actions">
          <button type="button" className="add-secondary" onClick={onCancel}>Cancel</button>
          <button type="button" className="add-save" onClick={() => onSave(clamped())}>Save</button>
        </div>
      </div>
    </div>
  );
}

function Wheel({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (next: string) => void }) {
  return (
    <div className="add-wheel">
      <SelectField label={label} value={value} onChange={onChange} options={options.map((option) => ({ value: option.id, label: option.label }))} />
    </div>
  );
}

function Chevron() {
  return (
    <svg className="add-chevron" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path fill="currentColor" d="M9.3 6.3 14.9 12 9.3 17.7 10.7 19.1 17.8 12 10.7 4.9z" />
    </svg>
  );
}

function ClearMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z" />
    </svg>
  );
}

function Camera() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="currentColor" d="M9 4 7.2 6H4v14h16V6h-3.2L15 4H9zm3 4.2A4.8 4.8 0 1 1 7.2 13 4.8 4.8 0 0 1 12 8.2z" />
    </svg>
  );
}

function SexMark({ kind }: { kind: "female" | "male" }) {
  return (
    <svg className="sex-mark" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      {kind === "female" ? (
        <path fill="currentColor" d="M12 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm-1 11h2v2h2v2h-2v3h-2v-3H9v-2h2z" />
      ) : (
        <path fill="currentColor" d="M14 3h7v7h-2V6.4l-3.3 3.3a5 5 0 1 1-1.4-1.4L17.6 5H14zM8.5 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
      )}
    </svg>
  );
}

function pickerTitle(picker: Exclude<Picker, null>, mom: string, dad: string): string {
  if (picker === "group") return "Animal group";
  if (picker === "type") return "Type";
  if (picker === "breed") return "Breed";
  if (picker === "sex") return "Sex";
  if (picker === "place") return "Place";
  if (picker === "mom") return mom;
  return dad;
}

function mediumDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(undefined, { dateStyle: "medium" });
}
