"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { SelectField } from "@/components/SelectField";
import { Switch } from "@/components/Switch";
import { TextField } from "@/components/TextField";
import { parentChoices, type ParentCandidate } from "@/lib/add-pet";
import {
  PET_FORM,
  bindOf,
  canEditPet,
  changeLabel,
  dateLabel,
  draftFromPet,
  fieldVisible,
  kindTabTitle,
  parsePetTemplates,
  petFormWrite,
  placeFields,
  resolveTemplate,
  spayLocksReproduce,
  type FormTab,
  type PetFormDraft,
  type PetFormSource,
  type PlacedField,
  type WeightUnit,
} from "@/lib/pet-form";
import { loadAnimalBreeds, loadAnimalTypes, loadPets } from "@/lib/queries";
import { getSupabase } from "@/lib/supabase";
import { uploadCardPhoto } from "@/lib/photos";
import { readPreview } from "@/lib/preview";
import { savePetForm } from "@/lib/writes";
import type { PetRow } from "@/lib/types";

const GROUPS = ["unknown", "mammal", "bird", "reptile", "amphibian", "fish", "insect", "invertebrate"] as const;
const GROUP_LABEL: Record<string, string> = {
  unknown: "Unknown",
  mammal: "Mammal",
  bird: "Bird",
  reptile: "Reptile",
  amphibian: "Amphibian",
  fish: "Fish",
  insect: "Insect",
  invertebrate: "Invertebrate",
};

type Picker = "group" | "type" | "breed" | "mom" | "dad" | null;

export function EditPetForm({
  pet,
  places,
  userId,
  shareRole,
  sharePreset,
  canChangePhoto,
  onDone,
}: {
  pet: PetRow;
  places: { id: string; name: string }[];
  userId?: string | null;
  shareRole?: string | null;
  sharePreset?: string | null;
  canChangePhoto: boolean;
  onDone: () => void;
}) {
  const allowed = canEditPet({ userId, ownerUserId: pet.owner_user_id || pet.user_id, role: shareRole, preset: sharePreset });
  if (!allowed) {
    return (
      <FormPopup title={PET_FORM.title(pet.name)} onClose={onDone} wide>
        <p>{PET_FORM.noPermission}</p>
      </FormPopup>
    );
  }
  return <Editor pet={pet} places={places} canChangePhoto={canChangePhoto} onDone={onDone} />;
}

function Editor({
  pet,
  places,
  canChangePhoto,
  onDone,
}: {
  pet: PetRow;
  places: { id: string; name: string }[];
  canChangePhoto: boolean;
  onDone: () => void;
}) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<PetFormDraft>(() => draftFromPet(pet));
  const [tab, setTab] = useState<FormTab>("basics");
  const [picker, setPicker] = useState<Picker>(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [askDeceased, setAskDeceased] = useState(false);
  const [askMove, setAskMove] = useState(false);
  const types = useQuery({ queryKey: ["animal-types"], queryFn: loadAnimalTypes });
  const breeds = useQuery({ queryKey: ["animal-breeds", draft.typeId], queryFn: () => loadAnimalBreeds(draft.typeId), enabled: Boolean(draft.typeId) });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const templates = useQuery({
    queryKey: ["pet-templates"],
      queryFn: async () => {
        const { data, error } = await getSupabase().rpc("get_pet_templates");
        if (error) throw new Error(error.message);
        return parsePetTemplates(data);
      },
  });

  const resolved = useMemo(() => resolveTemplate(templates.data ?? [], draft, careKind(pet.care_facts)), [templates.data, draft, pet.care_facts]);
  const placed = useMemo(() => placeFields(resolved, draft, true).filter((field) => fieldVisible(field, draft.profile)), [resolved, draft]);
  const weightField = placed.find((field) => field.bound && bindOf(field) === "weight");
  const foodField = placed.find((field) => field.bound && bindOf(field) === "food");
  const licenseBound = placed.some((field) => field.bound && bindOf(field) === "license") || placed.some((field) => ["id_tag", "ear_tag", "eid_tag", "scrapie_tag"].includes(field.id));
  const plan = useMemo(
    () => petFormWrite(pet, draft, Date.now(), { weightFieldId: weightField?.id ?? null, foodFieldId: foodField?.id ?? null }),
    [pet, draft, weightField?.id, foodField?.id],
  );
  const tabs = (["basics", "identity", "body", "origin", "kind", "place"] as FormTab[]).filter((id) => id !== "kind" || placed.some((field) => field.tab === "kind"));
  const active = tabs.includes(tab) ? tab : "basics";
  const placeName = places.find((place) => place.id === draft.locationId)?.name ?? "";
  const locked = spayLocksReproduce(draft.profile);

  function patch(next: Partial<PetFormDraft>) {
    setDraft((current) => ({ ...current, ...next }));
    setMessage("");
  }

  function setProfile(id: string, value: unknown) {
    setDraft((current) => ({ ...current, profile: { ...current.profile, [id]: value } }));
    setMessage("");
  }

  async function save() {
    if (plan.dirty.includes("location_id") && !askMove) {
      setAskMove(true);
      return;
    }
    setAskMove(false);
    setSaving(true);
    const result = await savePetForm(pet.id, draft, { weightFieldId: weightField?.id ?? null, foodFieldId: foodField?.id ?? null });
    setSaving(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    await client.invalidateQueries({ queryKey: ["pet", pet.id] });
    onDone();
  }

  const title = kindTabTitle(resolved);
  return (
    <FormPopup title={PET_FORM.title(pet.name)} onClose={onDone} wide listenEscape={!picker && !askDeceased && !askMove}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="pet-form-tabs" role="tablist">
          {tabs.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => setTab(id)}>
              {tabLabel(id, title)}
            </button>
          ))}
        </div>

        {active === "basics" ? (
          <>
            <p className="mff-field-label">{PET_FORM.photo}</p>
            {canChangePhoto ? (
              <label className="btn pet-form-photo">
                {PET_FORM.photoChange}
                <input
                  type="file"
                  accept="image/*"
                  className="pet-page-photo-input"
                  aria-label={PET_FORM.photoChange}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void toJpeg(file).then(async (jpeg) => {
                      const result = await uploadCardPhoto(pet.id, jpeg, Boolean(readPreview()), "thumb");
                      if (result.ok) await client.invalidateQueries({ queryKey: ["photo"] });
                      else setMessage(result.message);
                    });
                  }}
                />
              </label>
            ) : null}
            <p className="mff-field-hint">
              {PET_FORM.identify}. {PET_FORM.crop}. {PET_FORM.notOnWeb}
            </p>
            <TextField label={PET_FORM.name} value={draft.name} maxLength={60} onChange={(name) => patch({ name })} />
            <TextField label={PET_FORM.nickname} value={draft.nickname} maxLength={60} hint={PET_FORM.nicknameHelp} onChange={(nickname) => patch({ nickname })} />
            {draft.group ? (
              <>
                <TextField label={PET_FORM.headCount} type="number" value={String(draft.headCount)} onChange={(value) => patch({ headCount: Math.max(1, Math.floor(Number(value) || 0)) })} />
                <TextField label={PET_FORM.female} type="number" value={String(draft.female)} onChange={(value) => patch({ female: clampCount(value, draft.headCount, draft.male) })} />
                <TextField label={PET_FORM.male} type="number" value={String(draft.male)} onChange={(value) => patch({ male: clampCount(value, draft.headCount, draft.female) })} />
                <p className="mff-field-hint">{PET_FORM.unknown}: {Math.max(0, draft.headCount - draft.female - draft.male)}</p>
              </>
            ) : null}
            <SelectField label={PET_FORM.group} value={draft.animalGroup || "unknown"} onChange={(animalGroup) => patch({ animalGroup })} options={GROUPS.map((id) => ({ value: id, label: GROUP_LABEL[id] }))} />
            <button type="button" className="picker-step" onClick={() => open("type")}>{PET_FORM.type}: {draft.typeLabel || PET_FORM.select}</button>
            <button type="button" className="picker-step" onClick={() => open("breed")}>{PET_FORM.breed}: {draft.breedLabel || PET_FORM.select}</button>
            <SelectField
              label={PET_FORM.sex}
              value={draft.sex}
              onChange={(sex) => patch({ sex: sex as PetFormDraft["sex"] })}
              options={[
                { value: "female", label: PET_FORM.female },
                { value: "male", label: PET_FORM.male },
                { value: "unknown", label: PET_FORM.unknown },
              ]}
            />
            <p className="mff-field-hint">{PET_FORM.sexHelp}</p>
            {!draft.group && draft.animalGroup === "mammal" ? (
              locked ? (
                <p>{PET_FORM.no}. {PET_FORM.becauseFixed}</p>
              ) : (
                <SelectField
                  label={PET_FORM.canReproduce}
                  value={draft.canReproduce}
                  onChange={(canReproduce) => patch({ canReproduce: canReproduce as PetFormDraft["canReproduce"] })}
                  options={[
                    { value: "yes", label: PET_FORM.yes },
                    { value: "no", label: PET_FORM.no },
                    { value: "unknown", label: PET_FORM.unknown },
                  ]}
                />
              )
            ) : null}
            {!draft.group && draft.animalGroup === "mammal" && !locked ? <p className="mff-field-hint">{PET_FORM.canReproduceHelp}</p> : null}
            <TextField label={dateLabel(draft.animalGroup)} type="date" value={draft.birthday} hint={PET_FORM.birthdayHelp} onChange={(birthday) => patch({ birthday })} />
            {!draft.birthday ? <TextField label={PET_FORM.typedAge} value={draft.typedAge} maxLength={40} onChange={(typedAge) => patch({ typedAge })} /> : null}
            {templates.isError ? <p className="mff-field-hint">{PET_FORM.notOnWeb}</p> : null}
            <Placed tab="basics" fields={placed} draft={draft} onChange={setProfile} />
          </>
        ) : null}

        {active === "identity" ? (
          <>
            <p className="mff-field-label">{PET_FORM.petId}</p>
            {pet.pet_code ? (
              <p>
                {pet.pet_code}{" "}
                <button
                  type="button"
                  className="btn alt"
                  onClick={() => {
                    void navigator.clipboard?.writeText(pet.pet_code ?? "").then(() => setCopied(true));
                  }}
                >
                  {copied ? PET_FORM.copied : PET_FORM.copy}
                </button>
              </p>
            ) : (
              <p className="mff-field-hint">{PET_FORM.notAssigned}</p>
            )}
            <p className="mff-field-hint">{PET_FORM.petIdHelp}</p>
            <p className="mff-field-label">{PET_FORM.tags}</p>
            <p className="mff-field-hint">{PET_FORM.notOnWeb}</p>
            <h3 className="pet-form-section">{PET_FORM.identification}</h3>
            <TextField
              label={PET_FORM.microchip}
              value={draft.microchip}
              maxLength={32}
              placeholder={PET_FORM.microchipHint}
              hint={draft.microchip && ![9, 10, 15].includes(draft.microchip.trim().length) ? `${PET_FORM.microchipHelp} ${PET_FORM.microchipWarn}` : PET_FORM.microchipHelp}
              onChange={(microchip) => patch({ microchip })}
            />
            {licenseBound ? null : (
              <TextField label={PET_FORM.license} value={draft.license} maxLength={40} placeholder={PET_FORM.licenseHint} hint={PET_FORM.licenseHelp} onChange={(license) => patch({ license })} />
            )}
            <TextField label={PET_FORM.colors} value={draft.colors} maxLength={200} hint={PET_FORM.colorsHelp} onChange={(colors) => patch({ colors })} />
            <TextField label={PET_FORM.physical} value={draft.physical} maxLength={1000} multiline hint={PET_FORM.physicalHelp} onChange={(physical) => patch({ physical })} />
            <Placed tab="identity" fields={placed} draft={draft} onChange={setProfile} />
          </>
        ) : null}

        {active === "body" ? (
          <>
            <TextField
              label={weightField?.label || "Weight"}
              value={draft.weightNumber}
              hint={weightField?.help || PET_FORM.weightHelp}
              onChange={(weightNumber) => patch({ weightNumber })}
            />
            <SelectField
              label={PET_FORM.weightUnit}
              value={draft.weightUnit}
              onChange={(weightUnit) => patch({ weightUnit: weightUnit as WeightUnit })}
              options={[
                { value: "lb", label: "lb" },
                { value: "oz", label: "oz" },
                { value: "kg", label: "kg" },
                { value: "g", label: "g" },
              ]}
            />
            {foodField ? <TextField label={foodField.label} value={draft.food} multiline={foodField.multiline} hint={foodField.help} onChange={(food) => patch({ food })} /> : null}
            <TextField label={PET_FORM.allergies} value={draft.allergies} maxLength={200} placeholder={PET_FORM.allergiesHint} hint={PET_FORM.allergiesHelp} onChange={(allergies) => patch({ allergies })} />
            <TextField label={PET_FORM.attitude} value={draft.attitude} maxLength={200} placeholder={PET_FORM.attitudeHint} hint={PET_FORM.attitudeHelp} onChange={(attitude) => patch({ attitude })} />
            <TextField label={PET_FORM.vet} value={draft.vetName} hint={PET_FORM.vetHelp} onChange={(vetName) => patch({ vetName })} />
            <TextField label={PET_FORM.health} value={draft.health} maxLength={2000} multiline hint={PET_FORM.healthHelp} onChange={(health) => patch({ health })} />
            {textOfPayload(pet, "insurance") ? <p className="mff-field-hint">{PET_FORM.insurance}. {PET_FORM.legacy(textOfPayload(pet, "insurance"))}</p> : null}
            <Placed tab="body" fields={placed.filter((field) => bindOf(field) !== "weight" && bindOf(field) !== "food")} draft={draft} onChange={setProfile} />
            {textOfPayload(pet, "meds") ? <p className="mff-field-hint">{PET_FORM.legacyMeds}: {textOfPayload(pet, "meds")}</p> : null}
            {textOfPayload(pet, "notes") ? <p className="mff-field-hint">{PET_FORM.legacyNotes}: {textOfPayload(pet, "notes")}</p> : null}
          </>
        ) : null}

        {active === "origin" ? (
          <>
            <button type="button" className="picker-step" onClick={() => open("mom")}>{draft.group ? PET_FORM.momGroup : PET_FORM.mom}: {draft.damName || PET_FORM.select}</button>
            <button type="button" className="picker-step" onClick={() => open("dad")}>{draft.group ? PET_FORM.dadGroup : PET_FORM.dad}: {draft.sireName || PET_FORM.select}</button>
            <p className="mff-field-hint">{PET_FORM.parentHelp}</p>
            {textOfPayload(pet, "birth_breeding_id") ? <p>{PET_FORM.bornFrom}</p> : null}
            <TextField label={PET_FORM.originNotes} value={draft.originNotes} maxLength={1000} multiline hint={PET_FORM.originHelp} onChange={(originNotes) => patch({ originNotes })} />
            <Placed tab="origin" fields={placed} draft={draft} onChange={setProfile} />
          </>
        ) : null}

        {active === "kind" ? (
          <>
            {resolved ? (
              <>
                <p>{PET_FORM.formUsed(resolved.title, draft.pinTemplate ? PET_FORM.formPinned : PET_FORM.formAuto)}</p>
                <p className="mff-field-hint">{PET_FORM.formHelp}</p>
                <SelectField
                  label={PET_FORM.changeForm}
                  value={draft.pinTemplate ? draft.templateId : ""}
                  onChange={(templateId) => {
                    const picked = (templates.data ?? []).find((item) => item.id === templateId);
                    patch({ pinTemplate: Boolean(templateId), templateId, templateVersion: picked?.version ?? 0 });
                  }}
                  options={[{ value: "", label: PET_FORM.automatic }, ...(templates.data ?? []).filter((item) => item.scope !== "plant").map((item) => ({ value: item.id, label: item.title }))]}
                />
              </>
            ) : (
              <p className="mff-field-hint">{PET_FORM.notOnWeb}</p>
            )}
            <Placed tab="kind" fields={placed} draft={draft} onChange={setProfile} />
            <Hidden profile={draft.profile} placed={placed} onClear={(id) => setProfile(id, null)} />
          </>
        ) : null}

        {active === "place" ? (
          <>
            <SelectField
              label={PET_FORM.location}
              value={draft.locationId}
              onChange={(locationId) => patch({ locationId })}
              options={[{ value: "", label: PET_FORM.noPlace }, ...places.map((place) => ({ value: place.id, label: place.name }))]}
            />
            <p className="mff-field-hint">{PET_FORM.locationHelp}</p>
            <Switch
              label={PET_FORM.deceased}
              checked={draft.deceased}
              onChange={(deceased) => {
                if (deceased && !draft.deceased) setAskDeceased(true);
                else patch({ deceased });
              }}
            />
            <p className="mff-field-hint">{PET_FORM.deceasedHelp}</p>
            <Switch label={PET_FORM.archived} checked={draft.archived} onChange={(archived) => patch({ archived })} />
            <p className="mff-field-hint">{PET_FORM.archivedHelp}</p>
            {draft.archived ? <TextField label={PET_FORM.archiveReason} value={draft.archiveReason} maxLength={200} onChange={(archiveReason) => patch({ archiveReason })} /> : null}
            <Placed tab="place" fields={placed} draft={draft} onChange={setProfile} />
          </>
        ) : null}

        {message || plan.error ? <p>{message || plan.error}</p> : null}
        <div className="pet-form-bar">
          <span>{plan.changeCount > 0 ? changeLabel(plan.changeCount) : ""}</span>
          <button type="button" className="btn alt" onClick={onDone}>{PET_FORM.cancel}</button>
          <button type="submit" className="btn" disabled={saving || plan.changeCount === 0 || Boolean(plan.error)}>{PET_FORM.save}</button>
        </div>
      </form>

      {askDeceased ? (
        <FormPopup title={PET_FORM.deceased} onClose={() => setAskDeceased(false)} front>
          <p>{PET_FORM.deceasedConfirm}</p>
          <button type="button" className="btn alt" onClick={() => setAskDeceased(false)}>{PET_FORM.cancel}</button>
          <button type="button" className="btn" onClick={() => { patch({ deceased: true }); setAskDeceased(false); }}>{PET_FORM.ok}</button>
        </FormPopup>
      ) : null}
      {askMove ? (
        <FormPopup title={draft.locationId ? PET_FORM.moveTitle(draft.name, placeName || PET_FORM.noPlace) : PET_FORM.moveNoneTitle(draft.name, places.find((place) => place.id === pet.location_id)?.name || PET_FORM.noPlace)} onClose={() => setAskMove(false)} front>
          <p>{draft.locationId ? PET_FORM.moveBody(placeName) : PET_FORM.moveNoneBody}</p>
          <button type="button" className="btn alt" onClick={() => setAskMove(false)}>{PET_FORM.cancel}</button>
          <button type="button" className="btn" onClick={() => void save()}>{PET_FORM.moveConfirm}</button>
        </FormPopup>
      ) : null}
      {picker ? (
        <PickerSheet
          picker={picker}
          query={query}
          onQuery={setQuery}
          draft={draft}
          types={types.data ?? []}
          breeds={breeds.data ?? []}
          pets={parents(pets.data ?? [], pet.id, draft, picker)}
          onClose={() => setPicker(null)}
          onPick={(next) => {
            patch(next);
            setPicker(null);
          }}
        />
      ) : null}
    </FormPopup>
  );

  function open(next: Picker) {
    setQuery("");
    setPicker(next);
  }
}

function Placed({
  tab,
  fields,
  draft,
  onChange,
}: {
  tab: FormTab;
  fields: PlacedField[];
  draft: PetFormDraft;
  onChange: (id: string, value: unknown) => void;
}) {
  const rows = fields.filter((field) => field.tab === tab);
  let section = "";
  return (
    <>
      {rows.map((field) => {
        const header = field.sectionTitle && field.sectionTitle !== section ? field.sectionTitle : "";
        if (header) section = field.sectionTitle;
        const value = draft.profile[field.id];
        return (
          <div key={field.id}>
            {header ? <h3 className="pet-form-section">{header}</h3> : null}
            <FieldControl field={field} value={value} onChange={(next) => onChange(field.id, next)} />
          </div>
        );
      })}
    </>
  );
}

function FieldControl({ field, value, onChange }: { field: PlacedField; value: unknown; onChange: (value: unknown) => void }) {
  const text = value == null ? "" : Array.isArray(value) ? "" : String(value);
  if (field.type === "choice" && field.options) {
    return (
      <SelectField
        label={field.label}
        value={text}
        onChange={onChange}
        options={[{ value: "", label: PET_FORM.select }, ...field.options.map((option) => ({ value: option.id, label: option.label }))]}
      />
    );
  }
  if (field.type === "multi" && field.options) {
    const picked = Array.isArray(value) ? value.map(String) : [];
    return (
      <fieldset className="mff-field">
        <legend className="mff-field-label">{field.label}</legend>
        {field.help ? <p className="mff-field-hint">{field.help}</p> : null}
        {field.options.map((option) => (
          <Switch
            key={option.id}
            label={option.label}
            checked={picked.includes(option.id)}
            onChange={(on) => onChange(on ? [...picked, option.id] : picked.filter((id) => id !== option.id))}
          />
        ))}
      </fieldset>
    );
  }
  if (field.type === "bool" || field.type === "boolean" || field.type === "switch") {
    return <Switch label={field.label} checked={value === true || value === "true"} onChange={onChange} />;
  }
  if (field.type === "date") {
    return <TextField label={field.label} type="date" value={text.slice(0, 10)} hint={field.help} onChange={onChange} />;
  }
  if (field.type === "number") {
    return <TextField label={field.label} type="number" value={text} hint={field.help} onChange={onChange} />;
  }
  if (field.type === "text" || field.type === "") {
    return <TextField label={field.label} value={text} multiline={field.multiline} placeholder={field.placeholder} hint={field.help} onChange={onChange} />;
  }
  return (
    <p className="mff-field-hint">
      {field.label}. {PET_FORM.notOnWeb}
    </p>
  );
}

function Hidden({ profile, placed, onClear }: { profile: Record<string, unknown>; placed: PlacedField[]; onClear: (id: string) => void }) {
  const visible = new Set(placed.map((field) => field.id));
  const hidden = Object.keys(profile).filter((id) => !visible.has(id) && id !== "weight_unit" && profile[id] != null && profile[id] !== "");
  if (hidden.length === 0) return null;
  return (
    <details>
      <summary>{PET_FORM.hiddenTitle(hidden.length)}</summary>
      {hidden.map((id) => (
        <p key={id}>
          {id}: {String(profile[id])}{" "}
          <button type="button" className="btn alt" onClick={() => onClear(id)}>{PET_FORM.clear}</button>
        </p>
      ))}
    </details>
  );
}

function PickerSheet({
  picker,
  query,
  onQuery,
  draft,
  types,
  breeds,
  pets,
  onClose,
  onPick,
}: {
  picker: Exclude<Picker, null>;
  query: string;
  onQuery: (value: string) => void;
  draft: PetFormDraft;
  types: { typeId: string; label: string; group: string }[];
  breeds: { breedId: string; label: string }[];
  pets: ParentCandidate[];
  onClose: () => void;
  onPick: (next: Partial<PetFormDraft>) => void;
}) {
  const needle = query.trim().toLowerCase();
  const title = picker === "mom" ? (draft.group ? PET_FORM.momGroup : PET_FORM.mom) : picker === "dad" ? (draft.group ? PET_FORM.dadGroup : PET_FORM.dad) : picker === "type" ? PET_FORM.type : picker === "breed" ? PET_FORM.breed : PET_FORM.group;
  const typeRows = types.filter((row) => (!draft.animalGroup || draft.animalGroup === "unknown" || row.group === draft.animalGroup) && (!needle || row.label.toLowerCase().includes(needle)));
  const breedRows = breeds.filter((row) => !needle || row.label.toLowerCase().includes(needle));
  return (
    <FormPopup title={title} onClose={onClose} front>
      {picker !== "group" ? <TextField label="Search" value={query} onChange={onQuery} /> : null}
      <div className="picker-list">
        {picker === "type"
          ? typeRows.map((row) => (
              <button key={row.typeId} type="button" className="picker-row" onClick={() => onPick({ typeId: row.typeId, typeLabel: row.label, animalGroup: row.group || draft.animalGroup, breedId: "", breedLabel: "" })}>
                {row.label}
              </button>
            ))
          : null}
        {picker === "breed"
          ? breedRows.map((row) => (
              <button key={row.breedId} type="button" className="picker-row" onClick={() => onPick({ breedId: row.breedId, breedLabel: row.label })}>
                {row.label}
              </button>
            ))
          : null}
        {picker === "mom" || picker === "dad"
          ? pets.filter((row) => !needle || row.name.toLowerCase().includes(needle)).map((row) => (
              <button key={row.id} type="button" className="picker-row" onClick={() => onPick(picker === "mom" ? { damId: row.id, damName: row.name } : { sireId: row.id, sireName: row.name })}>
                {row.name}
              </button>
            ))
          : null}
        {picker !== "group" && query.trim() ? (
          <button
            type="button"
            className="picker-row"
            onClick={() => {
              const typed = query.trim();
              if (picker === "type") onPick({ typeId: "", typeLabel: typed, breedId: "", breedLabel: "" });
              else if (picker === "breed") onPick({ breedId: "", breedLabel: typed });
              else if (picker === "mom") onPick({ damId: "", damName: typed });
              else onPick({ sireId: "", sireName: typed });
            }}
          >
            {`Use “${query.trim()}”`}
          </button>
        ) : null}
      </div>
    </FormPopup>
  );
}

function parents(pets: PetRow[], id: string, draft: PetFormDraft, picker: Picker): ParentCandidate[] {
  if (picker !== "mom" && picker !== "dad") return [];
  return parentChoices(
    pets.map((row) => ({
      id: row.id,
      name: row.name,
      sex: row.sex,
      archived: row.archived,
      status: row.status,
      purged: Boolean(row.server_purged_at),
      animalGroup: row.animal_group,
      typeId: row.animal_type_id || row.species_id,
      typeKey: row.type || row.common_name,
    })),
    picker === "dad" ? "sire" : "dam",
    { id, animalGroup: draft.animalGroup, typeId: draft.typeId, typeKey: draft.typeLabel },
  );
}

function tabLabel(tab: FormTab, kindTitle: string): string {
  if (tab === "basics") return PET_FORM.basics;
  if (tab === "identity") return PET_FORM.identity;
  if (tab === "body") return PET_FORM.body;
  if (tab === "origin") return PET_FORM.origin;
  if (tab === "place") return PET_FORM.place;
  return kindTitle || PET_FORM.basics;
}

function careKind(facts: unknown): string {
  if (!facts || typeof facts !== "object") return "";
  const kind = (facts as { kind?: unknown }).kind;
  return typeof kind === "string" ? kind.trim() : "";
}

function textOfPayload(pet: PetRow, key: string): string {
  const payload = pet.payload;
  const value = payload && typeof payload === "object" ? (payload as Record<string, unknown>)[key] : "";
  return typeof value === "string" ? value : "";
}

function clampCount(value: string, total: number, other: number): number {
  return Math.max(0, Math.min(Math.floor(Number(value) || 0), Math.max(0, total - other)));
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
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        if (blob) resolve(blob);
        else reject(new Error("jpeg"));
      }, "image/jpeg", 0.9);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}
