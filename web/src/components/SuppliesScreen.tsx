"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import {
  loadLocations,
  loadShopping,
  loadSupplies,
  loadSupplyHistory,
  loadUnlockProducts,
  shopListDenied,
  textOf,
} from "@/lib/farm-records";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { readPreview } from "@/lib/preview";
import { loadKeysMine, loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { PLAY_STORE_URL } from "@/lib/site";
import { setActingKey } from "@/lib/supabase";
import {
  SUPPLY_KINDS,
  SUPPLY_STATUSES,
  suppliesUnlocked,
  suppliesWriteAllowed,
  supplyIsLow,
  supplyIsOut,
  supplyMatches,
} from "@/lib/supplies";
import { addShopping, archiveSupplyItem, restockSupply, saveSupplyItem, setShopping } from "@/lib/writes";

export function SuppliesScreen() {
  const client = useQueryClient();
  const canWrite = useSuppliesWrite();
  const items = useQuery({ queryKey: ["supplies"], queryFn: loadSupplies });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const unlocks = useQuery({ queryKey: ["unlock-products"], queryFn: loadUnlockProducts });
  const placeList = places.data?.rows ?? [];
  const [placeId, setPlaceId] = useState("all");
  const shop = useQuery({
    queryKey: ["shopping", placeId, placeList.map((row) => String(row.id)).join(",")],
    queryFn: () => loadShopping(placeId === "all" ? placeList.map((row) => String(row.id)) : [placeId]),
    enabled: Boolean(places.data),
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [kinds, setKinds] = useState<string[]>([]);
  const [kindOpen, setKindOpen] = useState(false);
  const [openId, setOpenId] = useState("");
  const [adding, setAdding] = useState(false);
  const [need, setNeed] = useState(false);
  const [message, setMessage] = useState("");
  const open = suppliesUnlocked({ productIds: unlocks.data ?? [], unlockAll: Boolean(plan.data?.unlock_all) });
  const rows = useMemo(() => {
    return (items.data?.rows ?? [])
      .map((row) => ({
        id: String(row.id),
        name: textOf(row, ["name"], "Supply"),
        category: textOf(row, ["category"], "food"),
        brand: textOf(row, ["brand"]),
        unit: textOf(row, ["unit"]),
        amount: Number.isFinite(Number(row.amount)) ? Number(row.amount) : null,
        lowValue: Number.isFinite(Number(row.low_value)) ? Number(row.low_value) : null,
        locationId: String(row.location_id ?? ""),
        raw: row,
      }))
      .filter((row) => (placeId === "all" ? true : row.locationId === placeId))
      .filter((row) => supplyMatches(row, status, kinds, search));
  }, [items.data, placeId, status, kinds, search]);
  const openItem = (items.data?.rows ?? []).find((row) => String(row.id) === openId);
  const needRows = (items.data?.rows ?? []).filter((row) => supplyIsLow(Number(row.amount), Number(row.low_value)) || supplyIsOut(Number(row.amount)));

  function saved(text: string) {
    setMessage(text);
    void client.invalidateQueries({ queryKey: ["supplies"] });
    void client.invalidateQueries({ queryKey: ["shopping"] });
  }

  if (!open && !unlocks.isLoading && !plan.isLoading) {
    return (
      <div data-screen="supplies">
        <h1 className="mt-0 text-3xl font-bold">Supplies</h1>
        <p>Supplies unlocks in the My Farm Family mobile app. Until then this page stays locked.</p>
        <p>
          <a className="btn" href={PLAY_STORE_URL}>
            Open the My Farm Family mobile app
          </a>
        </p>
      </div>
    );
  }

  return (
    <div data-screen="supplies">
      <h1 className="mt-0 text-3xl font-bold">Supplies</h1>
      <QueryState query={items} label="supplies" />
      {items.data?.error ? <p className="card">{items.data.error}</p> : null}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField
          label="Place"
          value={placeId}
          onChange={setPlaceId}
          options={[{ value: "all", label: "All places" }, ...placeList.map((place) => ({ value: String(place.id), label: textOf(place, ["name"]) }))]}
        />
        <SelectField label="Status" value={status} onChange={setStatus} options={[...SUPPLY_STATUSES]} />
        <button type="button" className="btn alt" onClick={() => setKindOpen(true)}>
          Kind{kinds.length ? ` (${kinds.length})` : ""}
        </button>
        <label className="block">
          Search
          <input value={search} onChange={(event) => setSearch(event.target.value)} className="mff-input" placeholder="Name" />
        </label>
      </div>
      {rows.length === 0 && items.data && !items.data.error ? <p>No supplies match.</p> : null}
      <ul className="grid gap-3 p-0">
        {rows.map((row) => (
          <li key={row.id} className="card list-none">
            <button type="button" className="w-full text-left" onClick={() => setOpenId(row.id)}>
              <strong>{row.name}</strong>
              <div className="text-sm text-muted">
                {[row.category, row.amount != null ? `${row.amount} ${row.unit}`.trim() : "Amount not set", supplyIsOut(row.amount) ? "Out" : supplyIsLow(row.amount, row.lowValue) ? "Running low" : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </button>
          </li>
        ))}
      </ul>
      {canWrite ? (
        <p>
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            Add supply
          </button>
          <button type="button" className="btn alt ml-2" onClick={() => setNeed(true)}>
            Need list
          </button>
        </p>
      ) : null}
      <h2 className="serif text-2xl">Shopping list</h2>
      {shop.data?.error ? <p className="card">{shopListDenied(shop.data.error) ? "Supplies is locked for this Place." : shop.data.error}</p> : null}
      {(shop.data?.rows ?? []).map((row) => (
        <p key={String(row.id)} className="card">
          {textOf(row, ["name"], "Item")}
          {row.qty ? ` · ${row.qty}` : ""}
          {row.checked === true ? " · on the list" : ""}
          {canWrite ? (
            <span className="ml-2">
              <button type="button" className="btn alt" onClick={() => void setShopping(String(row.id), row.checked ? "uncheck" : "check").then(() => saved("Saved."))}>
                {row.checked ? "Uncheck" : "Check"}
              </button>
              <button type="button" className="btn alt ml-1" onClick={() => void setShopping(String(row.id), "bought").then(() => saved("Bought."))}>
                Bought
              </button>
            </span>
          ) : null}
        </p>
      ))}
      {canWrite && placeId !== "all" ? <ShopAdd locationId={placeId} items={items.data?.rows ?? []} onSaved={saved} /> : null}
      {message ? <p>{message}</p> : null}
      {kindOpen ? (
        <FormPopup title="Kind" onClose={() => setKindOpen(false)}>
          {SUPPLY_KINDS.map((kind) => (
            <label key={kind.value} className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={kinds.includes(kind.value)}
                onChange={() => setKinds(kinds.includes(kind.value) ? kinds.filter((value) => value !== kind.value) : [...kinds, kind.value])}
              />
              {kind.label}
            </label>
          ))}
          <button type="button" className="btn mt-3" onClick={() => setKindOpen(false)}>
            Done
          </button>
        </FormPopup>
      ) : null}
      {openItem ? (
        <SupplyDetail
          row={openItem}
          canWrite={canWrite}
          places={placeList}
          onClose={() => setOpenId("")}
          onSaved={(text) => {
            setOpenId("");
            saved(text);
          }}
        />
      ) : null}
      {adding && canWrite ? (
        <SupplyForm
          places={placeList}
          onClose={() => setAdding(false)}
          onSaved={(text) => {
            setAdding(false);
            saved(text);
          }}
        />
      ) : null}
      {need ? (
        <FormPopup title="Need list" onClose={() => setNeed(false)}>
          {needRows.length === 0 ? <p>Nothing is running low.</p> : null}
          {needRows.map((row) => (
            <p key={String(row.id)} className="card mt-2">
              {textOf(row, ["name"])} · {String(row.amount ?? "")} {textOf(row, ["unit"])}
            </p>
          ))}
        </FormPopup>
      ) : null}
    </div>
  );
}

function useSuppliesWrite(): boolean {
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
  return suppliesWriteAllowed({
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key: keys.data ? byContract(keys.data, contractId) : null,
  });
}

function SupplyDetail({
  row,
  canWrite,
  places,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  canWrite: boolean;
  places: Record<string, unknown>[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const history = useQuery({ queryKey: ["supply-history", String(row.id)], queryFn: () => loadSupplyHistory(String(row.id)) });
  const [restock, setRestock] = useState(false);
  const [amount, setAmount] = useState("1");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={textOf(row, ["name"], "Supply")} onClose={onClose}>
      <p>{textOf(row, ["category"])} {row.brand ? ` · ${textOf(row, ["brand"])}` : ""}</p>
      <p>
        On hand: {row.amount != null ? `${row.amount} ${textOf(row, ["unit"])}` : "Amount not set"}
      </p>
      {canWrite ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => setRestock(true)}>
            Restock
          </button>
          <button type="button" className="btn alt" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button type="button" className="btn alt" onClick={() => void archiveSupplyItem(String(row.id)).then((result) => (result.ok ? onSaved("Archived.") : setMessage(result.message)))}>
            Archive
          </button>
        </div>
      ) : null}
      <h3>History</h3>
      {(history.data?.rows ?? []).map((hit, index) => (
        <p key={String(hit.id ?? index)} className="text-sm text-muted">
          {textOf(hit, ["kind", "note"], "Change")} {hit.delta != null ? ` · ${hit.delta}` : ""}
        </p>
      ))}
      {restock ? (
        <FormPopup title="Restock" front onClose={() => setRestock(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void restockSupply(String(row.id), Number(amount)).then((result) => {
                if (result.ok) onSaved("Restocked.");
                else setMessage(result.message);
              });
            }}
          >
            <label className="mt-3 block">
              Amount
              <input value={amount} onChange={(event) => setAmount(event.target.value)} className="mff-input" />
            </label>
            <button type="submit" className="btn mt-3">
              Add to the amount
            </button>
          </form>
        </FormPopup>
      ) : null}
      {editing ? (
        <SupplyForm
          initial={row}
          places={places}
          onClose={() => setEditing(false)}
          onSaved={onSaved}
        />
      ) : null}
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}

function SupplyForm({
  initial,
  places,
  onClose,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  places: Record<string, unknown>[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(textOf(initial ?? {}, ["name"]));
  const [locationId, setLocationId] = useState(String(initial?.location_id ?? (places[0] ? String(places[0].id) : "")));
  const [category, setCategory] = useState(textOf(initial ?? {}, ["category"], "food"));
  const [unit, setUnit] = useState(textOf(initial ?? {}, ["unit"], "lb"));
  const [amount, setAmount] = useState(String(initial?.amount ?? "0"));
  const [low, setLow] = useState(String(initial?.low_value ?? "0"));
  const [brand, setBrand] = useState(textOf(initial ?? {}, ["brand"]));
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={initial ? "Edit supply" : "Add supply"} onClose={onClose} front={Boolean(initial)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveSupplyItem({
            id: initial ? String(initial.id) : undefined,
            locationId,
            name,
            category,
            brand,
            unit,
            amount: Number(amount) || 0,
            lowValue: Number(low) || 0,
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
        <SelectField label="Place" value={locationId} onChange={setLocationId} options={places.map((place) => ({ value: String(place.id), label: textOf(place, ["name"]) }))} />
        <SelectField label="Kind" value={category} onChange={setCategory} options={[...SUPPLY_KINDS]} />
        <label className="mt-3 block">
          On hand
          <input value={amount} onChange={(event) => setAmount(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Unit
          <input value={unit} onChange={(event) => setUnit(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Low when
          <input value={low} onChange={(event) => setLow(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Brand
          <input value={brand} onChange={(event) => setBrand(event.target.value)} className="mff-input" />
        </label>
        <button type="submit" className="btn mt-3">
          Save
        </button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ShopAdd({ locationId, items, onSaved }: { locationId: string; items: Record<string, unknown>[]; onSaved: (message: string) => void }) {
  const [name, setName] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <>
      <button type="button" className="btn mt-2" onClick={() => setOpen(true)}>
        Add to list
      </button>
      {open ? (
        <FormPopup title="Add to shopping list" onClose={() => setOpen(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const picked = items.find((row) => String(row.id) === itemId);
              void addShopping({
                locationId,
                itemId: itemId || undefined,
                name: name || textOf(picked ?? {}, ["name"]),
                qty,
              }).then((result) => {
                if (result.ok) {
                  setOpen(false);
                  onSaved("Added.");
                } else setMessage(result.message);
              });
            }}
          >
            <SelectField
              label="Supply"
              value={itemId}
              onChange={setItemId}
              options={[{ value: "", label: "Typed name" }, ...items.map((row) => ({ value: String(row.id), label: textOf(row, ["name"]) }))]}
            />
            <label className="mt-3 block">
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} className="mff-input" />
            </label>
            <label className="mt-3 block">
              Qty
              <input value={qty} onChange={(event) => setQty(event.target.value)} className="mff-input" />
            </label>
            <button type="submit" className="btn mt-3">
              Add
            </button>
            {message ? <p>{message}</p> : null}
          </form>
        </FormPopup>
      ) : null}
    </>
  );
}
