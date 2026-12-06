"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { HarvestReminderForm, harvestBatchOf, harvestPlansOf } from "@/components/HarvestReminderForm";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import {
  loadAreas,
  loadHarvest,
  loadHarvestItems,
  loadLocations,
  loadPlantings,
  loadUnlockProducts,
  textOf,
} from "@/lib/farm-records";
import { formatDay } from "@/lib/format";
import { HARVEST_REMINDER_COPY } from "@/lib/harvest-reminder";
import {
  HARVEST_PERIODS,
  HARVEST_SOURCES,
  HARVEST_STARTERS,
  HARVEST_UNITS,
  formatHarvestQty,
  harvestPeriodStart,
  harvestPeriodTotal,
  harvestUnlocked,
  harvestWriteAllowed,
  withDescendants,
  type HarvestPeriod,
} from "@/lib/harvest";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { readPreview } from "@/lib/preview";
import { loadCarePlans, loadKeysMine, loadPets, loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { PLAY_STORE_URL } from "@/lib/site";
import { setActingKey } from "@/lib/supabase";
import type { CarePlanRow } from "@/lib/types";
import { archiveHarvestItem, saveHarvest, saveHarvestItem } from "@/lib/writes";

export function HarvestScreen() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const now = useMemo(() => new Date(), []);
  const client = useQueryClient();
  const canWrite = useHarvestWrite();
  const entries = useQuery({ queryKey: ["harvest"], queryFn: loadHarvest });
  const items = useQuery({ queryKey: ["harvest-items"], queryFn: loadHarvestItems });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const plantings = useQuery({ queryKey: ["plantings"], queryFn: loadPlantings });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const unlocks = useQuery({ queryKey: ["unlock-products"], queryFn: loadUnlockProducts });
  const [period, setPeriod] = useState<HarvestPeriod>("today");
  const [areaId, setAreaId] = useState("");
  const [addingItem, setAddingItem] = useState<{ id: string; name: string; unit: string } | "new" | null>(null);
  const [manage, setManage] = useState(false);
  const [recent, setRecent] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [reminder, setReminder] = useState<CarePlanRow | "new" | null>(null);
  const [message, setMessage] = useState("");
  const harvestPlans = harvestPlansOf(plans.data ?? []);
  const open = harvestUnlocked({ productIds: unlocks.data ?? [], unlockAll: Boolean(plan.data?.unlock_all) });
  const areaRows = (areas.data?.rows ?? []).map((row) => ({
    id: String(row.id),
    name: textOf(row, ["name"], "Area"),
    parent_id: row.parent_id ? String(row.parent_id) : null,
  }));
  const areaIds = areaId ? withDescendants(areaRows, areaId) : null;
  const start = harvestPeriodStart(now, period, zone);
  const activeItems = (items.data?.rows ?? []).filter((row) => !row.archived_at);
  const parsed = (entries.data?.rows ?? []).map((row) => {
    const nestedRaw = row.harvest_items;
    const nested = (Array.isArray(nestedRaw) ? nestedRaw[0] : nestedRaw ?? {}) as Record<string, unknown>;
    const qty = row.original_qty ?? row.quantity;
    return {
      id: String(row.id),
      itemId: String(row.item_id ?? nested.id ?? ""),
      name: textOf(nested, ["name"], "Harvest"),
      quantity: typeof qty === "number" ? qty : qty == null || qty === "" ? null : Number(qty),
      unit: textOf(row, ["original_unit"]) || textOf(nested, ["unit"]),
      source: textOf(row, ["pet_name", "source_type"]),
      at: textOf(row, ["happened_at", "created_at"]),
      areaId: String(row.area_id ?? ""),
    };
  });
  const recentRows = parsed.filter((row) => !areaIds || areaIds.includes(row.areaId)).slice(0, 40);

  function saved(text: string) {
    setMessage(text);
    void client.invalidateQueries({ queryKey: ["harvest"] });
    void client.invalidateQueries({ queryKey: ["harvest-items"] });
    void client.invalidateQueries({ queryKey: ["dashboard"] });
    void client.invalidateQueries({ queryKey: ["plans"] });
  }

  if (!open && !unlocks.isLoading && !plan.isLoading) {
    return (
      <div data-screen="harvest">
        <h1 className="mt-0 text-3xl font-bold">Harvest</h1>
        <p>Track what you take in: eggs, honey, meat, fiber, garden produce, and anything you name. Build your own items, log a quantity, and see totals by day, week, month, or year.</p>
        <p>Harvest unlocks in the My Farm Family mobile app.</p>
        <p>
          <a className="btn" href={PLAY_STORE_URL}>
            Open the My Farm Family mobile app
          </a>
        </p>
      </div>
    );
  }

  return (
    <div data-screen="harvest">
      <h1 className="mt-0 text-3xl font-bold">Harvest</h1>
      <QueryState query={entries} label="harvest" />
      {entries.data?.error ? <p className="card">{entries.data.error}</p> : null}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField
          label="Period"
          value={period}
          onChange={(value) => setPeriod((HARVEST_PERIODS.some((row) => row.value === value) ? value : "today") as HarvestPeriod)}
          options={HARVEST_PERIODS}
        />
        <SelectField
          label="Area"
          value={areaId}
          onChange={setAreaId}
          options={[{ value: "", label: "All areas" }, ...areaRows.map((area) => ({ value: area.id, label: area.name }))]}
        />
      </div>
      {activeItems.length === 0 ? (
        <div className="card">
          <h2 className="mt-0">Add what you harvest</h2>
          <p className="text-muted">Tap a starter or add your own. Each one is yours to rename or remove.</p>
          {canWrite
            ? HARVEST_STARTERS.map((starter) => (
                <button
                  key={starter.name}
                  type="button"
                  className="btn alt mr-2 mt-2"
                  onClick={() =>
                    void saveHarvestItem(starter).then((result) => saved(result.ok ? `${starter.name} added.` : result.message))
                  }
                >
                  {starter.name}
                </button>
              ))
            : null}
        </div>
      ) : (
        <div className="dash-flow start">
          {activeItems.map((item) => {
            const id = String(item.id);
            const unit = textOf(item, ["unit"], "count");
            const total = harvestPeriodTotal(parsed, id, start, areaIds);
            return (
              <button
                key={id}
                type="button"
                className="dash-square dash-garden-cell"
                aria-label={`${textOf(item, ["name"])}, ${formatHarvestQty(total)} ${unit}`.trim()}
                onClick={() => canWrite && setAddingItem({ id, name: textOf(item, ["name"]), unit })}
              >
                <span>{textOf(item, ["name"])}</span>
                <span className="dash-count">{[formatHarvestQty(total), unit].filter(Boolean).join(" ")}</span>
              </button>
            );
          })}
          {canWrite ? (
            <button type="button" className="dash-square dash-garden-cell" onClick={() => setAddingItem("new")}>
              <span>Add item</span>
            </button>
          ) : null}
        </div>
      )}
      {canWrite ? (
        <p>
          <button type="button" className="btn alt" onClick={() => setManage(true)}>
            Manage items
          </button>
        </p>
      ) : null}
      <p>
        <button type="button" className="btn" onClick={() => setRecent(true)}>
          View recent
        </button>
        <button type="button" className="btn alt ml-2" onClick={() => setCalendar(true)}>
          Harvest calendar
        </button>
        {canWrite ? (
          <button type="button" className="btn ml-2" onClick={() => setReminder("new")}>
            {HARVEST_REMINDER_COPY.add}
          </button>
        ) : null}
      </p>
      <div className="card mt-4">
        <h2 className="mt-0">Harvest windows</h2>
        {harvestPlans.length === 0 ? (
          <>
            <p>{HARVEST_REMINDER_COPY.empty}</p>
            {canWrite ? (
              <button type="button" className="btn" onClick={() => setReminder("new")}>
                {HARVEST_REMINDER_COPY.add}
              </button>
            ) : null}
          </>
        ) : (
          harvestPlans.map((plan) => (
            <button
              key={plan.id}
              type="button"
              className="card mt-2 block w-full text-left"
              onClick={() => canWrite && setReminder(plan)}
            >
              <strong>{plan.title || "Harvest"}</strong>
              <div className="text-sm text-muted">{[plan.window_start, plan.window_end].filter(Boolean).join(" – ") || plan.first_due || plan.until_at || ""}</div>
            </button>
          ))
        )}
      </div>
      {message ? <p>{message}</p> : null}
      {addingItem && addingItem !== "new" && canWrite ? (
        <HarvestLogForm
          item={addingItem}
          pets={(pets.data ?? []).filter((pet) => !pet.deceased && !pet.archived)}
          areas={areaRows}
          places={(places.data?.rows ?? []).map((row) => ({ id: String(row.id), name: textOf(row, ["name"]) }))}
          plantings={(plantings.data?.rows ?? []).map((row) => ({ id: String(row.id), name: textOf(row, ["label", "name"]) }))}
          onClose={() => setAddingItem(null)}
          onSaved={(text) => {
            setAddingItem(null);
            saved(text);
          }}
        />
      ) : null}
      {addingItem === "new" && canWrite ? (
        <ItemForm
          onClose={() => setAddingItem(null)}
          onSaved={(text) => {
            setAddingItem(null);
            saved(text);
          }}
        />
      ) : null}
      {manage ? (
        <ManageItems
          items={activeItems}
          canWrite={canWrite}
          onClose={() => setManage(false)}
          onSaved={saved}
        />
      ) : null}
      {recent ? (
        <FormPopup title="Recent" onClose={() => setRecent(false)}>
          {recentRows.length === 0 ? <p>No harvest entries yet.</p> : null}
          {recentRows.map((row) => (
            <article key={row.id} className="card mt-2">
              <strong>{row.name}</strong>
              <div className="text-sm text-muted">{[row.quantity != null ? `${formatHarvestQty(row.quantity)} ${row.unit}` : "", row.source, row.at ? formatDay(row.at) : ""].filter(Boolean).join(" · ")}</div>
            </article>
          ))}
        </FormPopup>
      ) : null}
      {calendar ? (
        <FormPopup title="Harvest calendar" onClose={() => setCalendar(false)} listenEscape={!reminder}>
          {harvestPlans.length === 0 ? (
            <>
              <p>{HARVEST_REMINDER_COPY.empty}</p>
              {canWrite ? (
                <button type="button" className="btn" onClick={() => setReminder("new")}>
                  {HARVEST_REMINDER_COPY.add}
                </button>
              ) : null}
            </>
          ) : (
            harvestPlans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className="card mt-2 block w-full text-left"
                onClick={() => canWrite && setReminder(plan)}
              >
                <strong>{plan.title || "Harvest"}</strong>
                <div className="text-sm text-muted">{[plan.window_start, plan.window_end].filter(Boolean).join(" – ") || plan.first_due || plan.until_at || ""}</div>
              </button>
            ))
          )}
        </FormPopup>
      ) : null}
      {reminder && canWrite ? (
        <HarvestReminderForm
          existing={reminder === "new" ? null : reminder}
          pets={(pets.data ?? []).filter((pet) => !pet.deceased && !pet.archived && !pet.is_stub)}
          items={activeItems.map((item) => ({
            id: String(item.id),
            name: textOf(item, ["name"]),
            icon: textOf(item, ["icon"]),
          }))}
          plantings={(plantings.data?.rows ?? []).map((row) => ({
            id: String(row.id),
            name: textOf(row, ["label", "name"]),
            area_id: row.area_id ? String(row.area_id) : "",
          }))}
          batchPlans={reminder === "new" ? [] : harvestBatchOf(harvestPlans, reminder)}
          timeZone={zone}
          front={calendar}
          onClose={() => setReminder(null)}
          onSaved={(text) => {
            setReminder(null);
            saved(text);
          }}
        />
      ) : null}
    </div>
  );
}

function useHarvestWrite(): boolean {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  const keys = useQuery({ queryKey: ["keys-mine"], queryFn: loadKeysMine });
  const [contractId, setContractId] = useState("");
  useEffect(() => {
    if (!me.data || !keys.data) return;
    const last = window.localStorage.getItem(pickStorageKey(me.data)) ?? "";
    const owner = window.localStorage.getItem(ownerStorageKey(me.data)) ?? "";
    const result = applySelection(keys.data, last, owner);
    setContractId(result.contractId);
    setActingKey(result.contractId);
  }, [me.data, keys.data]);
  return harvestWriteAllowed({
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key: keys.data ? byContract(keys.data, contractId) : null,
  });
}

function HarvestLogForm({
  item,
  pets,
  areas,
  places,
  plantings,
  onClose,
  onSaved,
}: {
  item: { id: string; name: string; unit: string };
  pets: { id: string; name: string }[];
  areas: { id: string; name: string }[];
  places: { id: string; name: string }[];
  plantings: { id: string; name: string }[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [qty, setQty] = useState("1");
  const [when, setWhen] = useState(() => new Date().toISOString().slice(0, 16));
  const [source, setSource] = useState("location");
  const [petId, setPetId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [plantingId, setPlantingId] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={item.name} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const quantity = Number(qty);
          if (!(quantity > 0)) {
            setMessage("Choose an item and a quantity.");
            return;
          }
          void saveHarvest({
            itemId: item.id,
            quantity,
            originalUnit: item.unit,
            happenedAt: new Date(when).toISOString(),
            sourceType: source,
            petId: source === "pet" ? petId : undefined,
            locationId: source === "location" ? locationId : undefined,
            areaId: source === "area" ? areaId : undefined,
            plantingId: source === "planting" ? plantingId : undefined,
            note,
          }).then((result) => {
            if (result.ok) onSaved("Logged.");
            else setMessage(result.message);
          });
        }}
      >
        <label className="mt-3 block">
          Quantity
          <input value={qty} onChange={(event) => setQty(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          When
          <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="mff-input" />
        </label>
        <SelectField label="From" value={source} onChange={setSource} options={HARVEST_SOURCES} />
        {source === "pet" ? (
          <SelectField label="Animal" value={petId} onChange={setPetId} options={[{ value: "", label: "Animal" }, ...pets.map((pet) => ({ value: pet.id, label: pet.name }))]} />
        ) : null}
        {source === "area" ? (
          <SelectField label="Area" value={areaId} onChange={setAreaId} options={[{ value: "", label: "Area" }, ...areas.map((area) => ({ value: area.id, label: area.name }))]} />
        ) : null}
        {source === "location" ? (
          <SelectField label="Place" value={locationId} onChange={setLocationId} options={[{ value: "", label: "Place" }, ...places.map((place) => ({ value: place.id, label: place.name }))]} />
        ) : null}
        {source === "planting" ? (
          <SelectField label="Planting" value={plantingId} onChange={setPlantingId} options={[{ value: "", label: "Planting" }, ...plantings.map((row) => ({ value: row.id, label: row.name }))]} />
        ) : null}
        <label className="mt-3 block">
          Note
          <textarea value={note} onChange={(event) => setNote(event.target.value)} className="mff-input" />
        </label>
        <button type="submit" className="btn mt-3">
          Log
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ItemForm({ onClose, onSaved, initial }: { onClose: () => void; onSaved: (message: string) => void; initial?: Record<string, unknown> }) {
  const [name, setName] = useState(textOf(initial ?? {}, ["name"]));
  const [unit, setUnit] = useState(textOf(initial ?? {}, ["unit"], "count"));
  const [category, setCategory] = useState(textOf(initial ?? {}, ["category"], "animal"));
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={initial ? "Edit item" : "Add item"} onClose={onClose} front={Boolean(initial)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) {
            setMessage("Name is required.");
            return;
          }
          void saveHarvestItem({
            id: initial ? String(initial.id) : undefined,
            name,
            unit,
            category,
            icon: "",
            productType: "",
          }).then((result) => {
            if (result.ok) onSaved("Saved.");
            else setMessage(result.message);
          });
        }}
      >
        <label className="mt-3 block">
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} className="mff-input" />
        </label>
        <SelectField label="Unit" value={unit} onChange={setUnit} options={HARVEST_UNITS.map((row) => ({ value: row, label: row }))} />
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={[
            { value: "animal", label: "Animal" },
            { value: "garden", label: "Garden" },
            { value: "other", label: "Other" },
          ]}
        />
        <button type="submit" className="btn mt-3">
          Save
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ManageItems({
  items,
  canWrite,
  onClose,
  onSaved,
}: {
  items: Record<string, unknown>[];
  canWrite: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<Record<string, unknown> | null>(null);
  return (
    <FormPopup title="Harvest items" onClose={onClose}>
      {items.map((item) => (
        <article key={String(item.id)} className="card mt-2">
          <strong>{textOf(item, ["name"])}</strong>
          <div className="text-sm text-muted">{textOf(item, ["unit"])}</div>
          {canWrite ? (
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn alt" onClick={() => setEdit(item)}>
                Edit
              </button>
              <button
                type="button"
                className="btn alt"
                onClick={() => void archiveHarvestItem(String(item.id)).then((result) => onSaved(result.ok ? "Archived." : result.message))}
              >
                Archive
              </button>
            </div>
          ) : null}
        </article>
      ))}
      {canWrite ? (
        <button type="button" className="btn mt-3" onClick={() => setAdding(true)}>
          Add item
        </button>
      ) : null}
      {adding ? (
        <ItemForm
          onClose={() => setAdding(false)}
          onSaved={(text) => {
            setAdding(false);
            onSaved(text);
          }}
        />
      ) : null}
      {edit ? (
        <ItemForm
          initial={edit}
          onClose={() => setEdit(null)}
          onSaved={(text) => {
            setEdit(null);
            onSaved(text);
          }}
        />
      ) : null}
    </FormPopup>
  );
}
