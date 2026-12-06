"use client";

import { useMemo, useState } from "react";
import { ColorPickerPopup } from "@/components/ColorPickerPopup";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import {
  HARVEST_ICON_OPTIONS,
  HARVEST_REMINDER_COPY,
  HARVEST_REPEAT_OPTIONS,
  HARVEST_REPEAT_UNITS,
  HARVEST_WEEKDAY_OPTIONS,
  applyHarvestDraftToRow,
  clipHarvestColor,
  createHarvestPlanRows,
  draftFromHarvestPlan,
  emptyHarvestDraft,
  harvestBatchAllLabel,
  harvestBatchEditPrompt,
  harvestCarePlanRow,
  harvestDefaultTitle,
  harvestDraftError,
  harvestFrequencySummary,
  harvestLookIcon,
  harvestPalette,
  harvestWhoLabel,
  type HarvestReminderDraft,
  type HarvestWhoKind,
} from "@/lib/harvest-reminder";
import { zonedParts } from "@/lib/time";
import type { CarePlanRow } from "@/lib/types";
import { deleteHarvestCarePlan, saveHarvestCarePlans } from "@/lib/writes";

export type HarvestReminderPet = { id: string; name: string; animal_group?: string | null; kind?: string | null };
export type HarvestReminderItem = { id: string; name: string; icon?: string | null };
export type HarvestReminderPlanting = { id: string; name: string; area_id?: string | null };

function todayYmd(timeZone: string): string {
  const parts = zonedParts(new Date(), timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function repeatKindOf(draft: HarvestReminderDraft): string {
  if (draft.repeatInterval > 1) return "custom";
  const kind = draft.repeat.trim().toLowerCase();
  if (HARVEST_REPEAT_OPTIONS.some((row) => row.value === kind)) return kind;
  return "daily";
}

function hourOptions(): { value: string; label: string }[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const suffix = hour < 12 ? "AM" : "PM";
    const twelve = hour % 12 === 0 ? 12 : hour % 12;
    return { value: String(hour), label: `${twelve}:00 ${suffix}` };
  });
}

function minuteOptions(current: number): { value: string; label: string }[] {
  const values = new Set(Array.from({ length: 12 }, (_, i) => i * 5));
  if (Number.isFinite(current)) values.add(Math.max(0, Math.min(59, Math.trunc(current))));
  return [...values]
    .sort((a, b) => a - b)
    .map((minute) => ({ value: String(minute), label: String(minute).padStart(2, "0") }));
}

export function HarvestReminderForm({
  existing,
  pets,
  items,
  plantings,
  batchPlans,
  timeZone,
  front = false,
  onClose,
  onSaved,
}: {
  existing: CarePlanRow | null;
  pets: HarvestReminderPet[];
  items: HarvestReminderItem[];
  plantings: HarvestReminderPlanting[];
  batchPlans: CarePlanRow[];
  timeZone: string;
  front?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const today = todayYmd(timeZone);
  const [draft, setDraft] = useState<HarvestReminderDraft>(() =>
    existing ? draftFromHarvestPlan(existing, today) : emptyHarvestDraft(today),
  );
  const [userPickedIcon, setUserPickedIcon] = useState(() => Boolean(existing?.icon));
  const [whoOpen, setWhoOpen] = useState(false);
  const [weekdaysOpen, setWeekdaysOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [iconOpen, setIconOpen] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [batchAll, setBatchAll] = useState(true);
  const [askBatch, setAskBatch] = useState(() => Boolean(existing?.batch_id && batchPlans.length > 1));
  const [repeatKind, setRepeatKind] = useState(() => repeatKindOf(existing ? draftFromHarvestPlan(existing, today) : emptyHarvestDraft(today)));
  const [customUnit, setCustomUnit] = useState(() => {
    const start = existing ? draftFromHarvestPlan(existing, todayYmd(timeZone)) : emptyHarvestDraft(todayYmd(timeZone));
    const kind = start.repeat.trim().toLowerCase();
    return HARVEST_REPEAT_UNITS.some((row) => row.value === kind) ? kind : "daily";
  });
  const [message, setMessage] = useState("");
  const activePets = pets;
  const item = items.find((row) => row.id === draft.harvestItemId) ?? null;
  const whoNames = draft.petIds.map((id) => activePets.find((pet) => pet.id === id)?.name ?? "").filter(Boolean);
  const whoText = draft.whoKind === "planting"
    ? plantings.find((row) => row.id === draft.plantingId)?.name || HARVEST_REMINDER_COPY.whoPick
    : draft.whoKind === "group"
      ? draft.groupKey || HARVEST_REMINDER_COPY.whoPick
      : harvestWhoLabel(whoNames);
  const groups = useMemo(() => {
    const keys = new Map<string, string>();
    for (const pet of activePets) {
      if ((pet.kind ?? "").trim().toLowerCase() === "group") keys.set(pet.id, pet.name);
      const group = (pet.animal_group ?? "").trim();
      if (group && group.toLowerCase() !== "group") keys.set(group, group);
    }
    return [...keys.entries()].map(([value, label]) => ({ value, label }));
  }, [activePets]);
  const stacked = whoOpen || weekdaysOpen || colorOpen || iconOpen || askDelete || askBatch;
  const lookIcon = harvestLookIcon(draft, item);
  const lookColor = clipHarvestColor(draft.color) || draft.color;
  const error = harvestDraftError(draft, activePets);
  const nameHint = item && (whoNames.length || draft.whoKind === "planting" || draft.whoKind === "group")
    ? harvestDefaultTitle(item.name, whoText)
    : HARVEST_REMINDER_COPY.name;

  function patch(next: Partial<HarvestReminderDraft>) {
    setDraft((current) => ({ ...current, ...next }));
  }

  function applyRepeat(kind: string) {
    setRepeatKind(kind);
    if (kind === "custom") {
      patch({ repeat: customUnit, repeatInterval: Math.max(2, draft.repeatInterval) });
      return;
    }
    patch({ repeat: kind, repeatInterval: 1 });
  }

  function save() {
    const next: HarvestReminderDraft = {
      ...draft,
      icon: harvestLookIcon(draft, item),
      title: draft.title.trim() || (item ? harvestDefaultTitle(item.name, whoText) : draft.title),
    };
    const invalid = harvestDraftError(next, activePets);
    if (invalid) {
      setMessage(invalid);
      return;
    }
    if (existing) {
      const base = harvestCarePlanRow({
        id: existing.id,
        userId: existing.user_id || "",
        draft: next,
        petId: existing.pet_id ?? next.petIds[0] ?? "",
        plantingId: existing.planting_id ?? next.plantingId,
        areaId: existing.area_id ?? next.areaId,
        batchId: existing.batch_id ?? "",
        batchLabel: next.batchLabel || existing.batch_label || "",
        timeZone,
        harvestQty: 0,
      });
      const targets =
        existing.batch_id && batchAll && batchPlans.length > 1
          ? batchPlans.map((plan) =>
              applyHarvestDraftToRow({
                existing: {
                  ...base,
                  id: plan.id,
                  pet_id: plan.pet_id,
                  user_id: plan.user_id || "",
                  planting_id: plan.planting_id,
                  area_id: plan.area_id,
                  batch_id: plan.batch_id ?? existing.batch_id ?? null,
                  batch_label: plan.batch_label ?? null,
                  assignee_id: plan.assignee_id ?? null,
                  assignee_kid_key_id: plan.assignee_kid_key_id ?? null,
                },
                draft: next,
                petId: plan.pet_id ?? "",
                timeZone,
              }),
            )
          : [base];
      void saveHarvestCarePlans(targets).then((result) => {
        if (result.ok) onSaved("Saved.");
        else setMessage(result.message);
      });
      return;
    }
    const rows = createHarvestPlanRows({
      draft: next,
      userId: "",
      pets: activePets,
      newId: () => crypto.randomUUID(),
      timeZone,
    });
    void saveHarvestCarePlans(rows).then((result) => {
      if (result.ok) onSaved("Saved.");
      else setMessage(result.message);
    });
  }

  return (
    <FormPopup title={HARVEST_REMINDER_COPY.title} onClose={onClose} front={front} listenEscape={!stacked}>
      <div className="mt-3">
        <SelectField
          label={HARVEST_REMINDER_COPY.who}
          value={draft.whoKind}
          onChange={(value) => patch({ whoKind: (value as HarvestWhoKind) || "pet", petIds: value === "pet" ? draft.petIds : [], groupKey: "", plantingId: "", areaId: "" })}
          options={[
            { value: "pet", label: "Animals" },
            { value: "group", label: "Group" },
            { value: "planting", label: "Planting" },
          ]}
        />
        {draft.whoKind === "pet" ? (
          <p>
            <button type="button" className="btn alt mt-2" onClick={() => setWhoOpen(true)}>
              {whoText}
            </button>
          </p>
        ) : null}
        {draft.whoKind === "group" ? (
          <SelectField
            label="Group"
            value={draft.groupKey}
            onChange={(value) => patch({ groupKey: value })}
            options={[{ value: "", label: "Choose a group" }, ...groups]}
          />
        ) : null}
        {draft.whoKind === "planting" ? (
          <SelectField
            label="Planting"
            value={draft.plantingId}
            onChange={(value) => {
              const planting = plantings.find((row) => row.id === value);
              patch({ plantingId: value, areaId: planting?.area_id ?? "" });
            }}
            options={[{ value: "", label: "Choose a planting" }, ...plantings.map((row) => ({ value: row.id, label: row.name }))]}
          />
        ) : null}
      </div>
      <SelectField
        label={HARVEST_REMINDER_COPY.what}
        value={draft.harvestItemId}
        onChange={(value) => {
          const picked = items.find((row) => row.id === value);
          patch({
            harvestItemId: value,
            icon: userPickedIcon ? draft.icon : (picked?.icon ?? ""),
          });
        }}
        options={[{ value: "", label: HARVEST_REMINDER_COPY.itemPick }, ...items.map((row) => ({ value: row.id, label: row.name }))]}
      />
      {items.length === 0 ? <p className="text-sm text-muted">{HARVEST_REMINDER_COPY.itemsNone}</p> : null}
      <p className="mff-field-label mt-3">{HARVEST_REMINDER_COPY.look}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="h-12 w-12 rounded"
          aria-label="Icon"
          style={{ border: "1px solid var(--mff-stroke)", background: "var(--mff-page)", color: "var(--mff-ink)" }}
          onClick={() => setIconOpen(true)}
        >
          <FarmIcon name={lookIcon} size={28} />
        </button>
        <button
          type="button"
          className="h-8 w-8 rounded"
          aria-label={HARVEST_REMINDER_COPY.color}
          style={{ background: lookColor, border: "1px solid var(--mff-stroke)" }}
          onClick={() => setColorOpen(true)}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {harvestPalette().map((swatch) => {
          const on = clipHarvestColor(draft.color) === swatch;
          return (
            <button
              key={swatch}
              type="button"
              aria-label={swatch}
              aria-pressed={on}
              className="h-8 w-8 rounded"
              style={{
                background: swatch,
                border: "1px solid var(--mff-stroke)",
                outline: on ? "3px solid var(--mff-accent)" : "none",
                outlineOffset: 2,
              }}
              onClick={() => patch({ color: swatch })}
            />
          );
        })}
      </div>
      <TextField label={nameHint} value={draft.title} onChange={(value) => patch({ title: value })} />
      <p className="mff-field-label mt-3">{HARVEST_REMINDER_COPY.when}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={draft.windowMode ? "btn alt" : "btn"} onClick={() => patch({ windowMode: false, windowEnd: draft.windowStart })}>
          {HARVEST_REMINDER_COPY.onDate}
        </button>
        <button type="button" className={draft.windowMode ? "btn" : "btn alt"} onClick={() => patch({ windowMode: true })}>
          {HARVEST_REMINDER_COPY.between}
        </button>
      </div>
      <TextField label={draft.windowMode ? "Starts" : "Date"} value={draft.windowStart} type="date" onChange={(value) => patch({ windowStart: value, windowEnd: draft.windowMode ? draft.windowEnd : value })} />
      {draft.windowMode ? (
        <TextField label="Ends" value={draft.windowEnd} type="date" onChange={(value) => patch({ windowEnd: value })} />
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={draft.allDay ? "btn" : "btn alt"} onClick={() => patch({ allDay: true, hour: 8, minute: 0 })}>
          All day
        </button>
        <button type="button" className={draft.allDay ? "btn alt" : "btn"} onClick={() => patch({ allDay: false })}>
          Time
        </button>
      </div>
      {!draft.allDay ? (
        <div className="flex flex-wrap gap-2">
          <SelectField label="Hour" value={String(draft.hour)} onChange={(value) => patch({ hour: Number(value) })} options={hourOptions()} />
          <SelectField label="Minute" value={String(draft.minute)} onChange={(value) => patch({ minute: Number(value) })} options={minuteOptions(draft.minute)} />
        </div>
      ) : null}
      <SelectField
        label={HARVEST_REMINDER_COPY.repeat}
        value={repeatKind}
        onChange={applyRepeat}
        options={[...HARVEST_REPEAT_OPTIONS]}
      />
      <p className="text-sm text-muted">{harvestFrequencySummary(draft.repeat, draft.repeatInterval, draft.weekdays)}</p>
      {repeatKind === "custom" ? (
        <>
          <TextField label="Every" value={String(draft.repeatInterval)} onChange={(value) => patch({ repeatInterval: Math.max(1, Number(value) || 1), repeat: customUnit })} />
          <SelectField
            label="Unit"
            value={customUnit}
            onChange={(value) => {
              setCustomUnit(value);
              patch({ repeat: value });
            }}
            options={[...HARVEST_REPEAT_UNITS]}
          />
        </>
      ) : null}
      {draft.repeat.toLowerCase() === "weekly" || (repeatKind === "custom" && customUnit === "weekly") ? (
        <p>
          <button type="button" className="btn alt mt-2" onClick={() => setWeekdaysOpen(true)}>
            Days
          </button>
        </p>
      ) : null}
      <label className="mt-3 flex items-center gap-2">
        <input type="checkbox" checked={draft.notifyOn} onChange={(event) => patch({ notifyOn: event.target.checked })} />
        {HARVEST_REMINDER_COPY.notify}
      </label>
      <p className="text-sm text-muted">{HARVEST_REMINDER_COPY.notifyHint}</p>
      <button type="button" className="btn mt-3" disabled={Boolean(error)} onClick={save}>
        {HARVEST_REMINDER_COPY.save}
      </button>
      {existing ? (
        <button type="button" className="btn danger mt-2" onClick={() => setAskDelete(true)}>
          {HARVEST_REMINDER_COPY.remove}
        </button>
      ) : null}
      {message ? <p>{message}</p> : null}
      {whoOpen ? (
        <WhoPicker
          pets={activePets}
          selected={draft.petIds}
          onClose={() => setWhoOpen(false)}
          onSave={(ids) => {
            patch({ petIds: ids });
            setWhoOpen(false);
          }}
        />
      ) : null}
      {weekdaysOpen ? (
        <WeekdayPicker
          mask={draft.weekdays}
          onClose={() => setWeekdaysOpen(false)}
          onSave={(mask) => {
            patch({ weekdays: mask });
            setWeekdaysOpen(false);
          }}
        />
      ) : null}
      {iconOpen ? (
        <FormPopup title="Icon" onClose={() => setIconOpen(false)} front>
          <div className="flex flex-wrap gap-2">
            {HARVEST_ICON_OPTIONS.map((row) => {
              const on = lookIcon === row.value;
              return (
                <button
                  key={row.value}
                  type="button"
                  aria-label={row.label}
                  aria-pressed={on}
                  className="h-12 w-12 rounded"
                  style={{
                    border: "1px solid var(--mff-stroke)",
                    background: "var(--mff-page)",
                    color: "var(--mff-ink)",
                    outline: on ? "3px solid var(--mff-accent)" : "none",
                    outlineOffset: 2,
                  }}
                  onClick={() => {
                    setUserPickedIcon(true);
                    patch({ icon: row.value });
                    setIconOpen(false);
                  }}
                >
                  <FarmIcon name={row.value} size={28} />
                </button>
              );
            })}
          </div>
        </FormPopup>
      ) : null}
      {colorOpen ? (
        <ColorPickerPopup
          start={draft.color}
          onPick={(hex) => patch({ color: hex })}
          onClose={() => setColorOpen(false)}
        />
      ) : null}
      {askBatch && existing ? (
        <FormPopup title={HARVEST_REMINDER_COPY.title} onClose={() => setAskBatch(false)} front>
          <p>{harvestBatchEditPrompt(batchPlans.length)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setBatchAll(true);
                setAskBatch(false);
              }}
            >
              {harvestBatchAllLabel(batchPlans.length)}
            </button>
            <button
              type="button"
              className="btn alt"
              onClick={() => {
                setBatchAll(false);
                setAskBatch(false);
              }}
            >
              {HARVEST_REMINDER_COPY.batchOne}
            </button>
            <button type="button" className="btn alt" onClick={() => setAskBatch(false)}>
              {HARVEST_REMINDER_COPY.cancel}
            </button>
          </div>
        </FormPopup>
      ) : null}
      {askDelete && existing ? (
        <FormPopup title={HARVEST_REMINDER_COPY.remove} onClose={() => setAskDelete(false)} front>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn alt" onClick={() => setAskDelete(false)}>
              {HARVEST_REMINDER_COPY.cancel}
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                void deleteHarvestCarePlan(existing.id).then((result) => {
                  if (result.ok) onSaved("Removed.");
                  else {
                    setAskDelete(false);
                    setMessage(result.message);
                  }
                });
              }}
            >
              {HARVEST_REMINDER_COPY.remove}
            </button>
          </div>
        </FormPopup>
      ) : null}
    </FormPopup>
  );
}

function WhoPicker({
  pets,
  selected,
  onClose,
  onSave,
}: {
  pets: HarvestReminderPet[];
  selected: string[];
  onClose: () => void;
  onSave: (ids: string[]) => void;
}) {
  const [checked, setChecked] = useState<Set<string>>(() => new Set(selected));
  return (
    <FormPopup title={HARVEST_REMINDER_COPY.who} onClose={onClose} front>
      {pets.length === 0 ? <p>{HARVEST_REMINDER_COPY.petsNone}</p> : null}
      {pets.map((pet) => (
        <label key={pet.id} className="mt-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={checked.has(pet.id)}
            onChange={(event) => {
              const next = new Set(checked);
              if (event.target.checked) next.add(pet.id);
              else next.delete(pet.id);
              setChecked(next);
            }}
          />
          {pet.name}
        </label>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn alt" onClick={onClose}>
          {HARVEST_REMINDER_COPY.cancel}
        </button>
        <button type="button" className="btn" onClick={() => onSave([...checked])}>
          OK
        </button>
      </div>
    </FormPopup>
  );
}

function WeekdayPicker({
  mask,
  onClose,
  onSave,
}: {
  mask: number;
  onClose: () => void;
  onSave: (mask: number) => void;
}) {
  const [value, setValue] = useState(mask);
  return (
    <FormPopup title="Days" onClose={onClose} front>
      {HARVEST_WEEKDAY_OPTIONS.map((day) => (
        <label key={day.value} className="mt-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={(value & day.bit) !== 0}
            onChange={(event) => setValue(event.target.checked ? value | day.bit : value & ~day.bit)}
          />
          {day.label}
        </label>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn alt" onClick={onClose}>
          {HARVEST_REMINDER_COPY.cancel}
        </button>
        <button type="button" className="btn" onClick={() => onSave(value)}>
          OK
        </button>
      </div>
    </FormPopup>
  );
}

export function harvestPlansOf(plans: CarePlanRow[]): CarePlanRow[] {
  return plans.filter((plan) => plan.kind.trim().toLowerCase() === "harvest");
}

export function harvestBatchOf(plans: CarePlanRow[], plan: CarePlanRow): CarePlanRow[] {
  const batch = (plan.batch_id ?? "").trim();
  if (!batch) return [plan];
  const rows = plans.filter((row) => (row.batch_id ?? "").trim() === batch);
  return rows.length ? rows : [plan];
}
