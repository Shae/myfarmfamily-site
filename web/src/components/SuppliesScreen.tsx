"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { Switch } from "@/components/Switch";
import { SUPPLIES_REMOVE } from "@/lib/delete-copy";
import { SHOP_REMOVE, shopRemoveQuestion } from "@/lib/settings-copy";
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
import { loadKeysMine, loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { PLAY_STORE_URL } from "@/lib/site";
import { setActingKey } from "@/lib/supabase";
import {
  ACTIVITY_FILTERS,
  BARCODE_WEB_COPY,
  COUNT_REASON_OPTIONS,
  LOG_USE_INFO,
  MEASURES_INFO,
  SUPPLY_KINDS,
  SUPPLY_MED_FIELDS,
  SUPPLY_STATUSES,
  activityMatches,
  countDiffText,
  countError,
  ledgerBy,
  ledgerDelta,
  ledgerWhat,
  logUseError,
  measureDescribe,
  measureFits,
  measureValid,
  parseLedgerRow,
  parseMeasures,
  parseMed,
  parseSupplyQty,
  suppliesUnlocked,
  suppliesWriteAllowed,
  supplyAmount,
  supplyConvert,
  supplyIsLow,
  supplyIsOut,
  supplyMatches,
  supplyNumber,
  supplyUnitLabel,
  supplyUnitNormalize,
  type MedFacts,
  type SupplyMeasure,
} from "@/lib/supplies";
import { encodeJpeg, supplyPhotoUrl, uploadSupplyPhoto } from "@/lib/photos";
import { readPreview } from "@/lib/preview";
import { addShopping, archiveSupplyItem, changeSupply, countSupply, restockSupply, saveSupplyItem, setShopping, setSupplyMeasures, setSupplyMed, setSupplyPhoto } from "@/lib/writes";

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
  const [dropShop, setDropShop] = useState<{ id: string; name: string } | null>(null);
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
    void client.invalidateQueries({ queryKey: ["supply-history"] });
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
          {canWrite ? (
            <span className="ml-2">
              <button type="button" className="btn alt" onClick={() => void setShopping(String(row.id), row.checked ? "uncheck" : "check").then(() => saved("Saved."))}>
                {row.checked ? "Uncheck" : "Check"}
              </button>
              <button type="button" className="btn alt ml-1" onClick={() => void setShopping(String(row.id), "bought").then(() => saved("Bought."))}>
                Bought
              </button>
              <button type="button" className="btn danger ml-1" onClick={() => setDropShop({ id: String(row.id), name: textOf(row, ["name"], "Item") })}>
                {SHOP_REMOVE}
              </button>
            </span>
          ) : null}
        </p>
      ))}
      {canWrite && placeId !== "all" ? <ShopAdd locationId={placeId} items={items.data?.rows ?? []} onSaved={saved} /> : null}
      {message ? <p>{message}</p> : null}
      {dropShop ? (
        <ConfirmDelete
          title={SHOP_REMOVE}
          message={shopRemoveQuestion(dropShop.name)}
          action={SHOP_REMOVE}
          onClose={() => setDropShop(null)}
          onConfirm={() => {
            const id = dropShop.id;
            setDropShop(null);
            void setShopping(id, "remove").then((result) => saved(result.ok ? "Removed." : result.message));
          }}
        />
      ) : null}
      {kindOpen ? (
        <FormPopup title="Kind" onClose={() => setKindOpen(false)}>
          {SUPPLY_KINDS.map((kind) => (
            <Switch
              key={kind.value}
              label={kind.label}
              checked={kinds.includes(kind.value)}
              onChange={() => setKinds(kinds.includes(kind.value) ? kinds.filter((value) => value !== kind.value) : [...kinds, kind.value])}
            />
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
          onChanged={saved}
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
  onChanged,
  onSaved,
}: {
  row: Record<string, unknown>;
  canWrite: boolean;
  places: Record<string, unknown>[];
  onClose: () => void;
  onChanged: (message: string) => void;
  onSaved: (message: string) => void;
}) {
  const history = useQuery({ queryKey: ["supply-history", String(row.id)], queryFn: () => loadSupplyHistory(String(row.id)) });
  const [restock, setRestock] = useState(false);
  const [amount, setAmount] = useState("1");
  const [editing, setEditing] = useState(false);
  const [logUse, setLogUse] = useState(false);
  const [counting, setCounting] = useState(false);
  const [measuresOpen, setMeasuresOpen] = useState(false);
  const [medOpen, setMedOpen] = useState(false);
  const [askArchive, setAskArchive] = useState(false);
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [photoNote, setPhotoNote] = useState("");
  const name = textOf(row, ["name"], "Supply");
  const unit = supplyUnitNormalize(textOf(row, ["unit"], "lbs"));
  const onHand = Math.max(0, Number(row.amount) || 0);
  const lastFill = Number(row.last_fill_amount) || 0;
  const amountKnown = onHand > 0 || lastFill > 0;
  const cupsPerLb = Number(row.cups_per_lb) > 0 ? Number(row.cups_per_lb) : 4;
  const measures = parseMeasures(row.measures);
  const photoPath = textOf(row, ["photo_path"]);
  const photo = useQuery({
    queryKey: ["supply-photo", photoPath],
    queryFn: () => supplyPhotoUrl(photoPath),
    enabled: Boolean(photoPath),
  });
  const isMed = supplyKindOf(textOf(row, ["category"], "food")) === "medicine";
  const ledger = (history.data?.rows ?? []).map((hit) => parseLedgerRow(hit));
  const shown = ledger.filter((hit) => activityMatches(filter, hit.kind));
  const now = Date.now();

  return (
    <FormPopup
      title={name}
      onClose={onClose}
      listenEscape={!(logUse || counting || restock || measuresOpen || medOpen || editing || askArchive)}
    >
      <p>{textOf(row, ["category"])} {row.brand ? ` · ${textOf(row, ["brand"])}` : ""}</p>
      {photo.data ? <img src={photo.data} alt="" className="sup-photo" /> : null}
      <p>
        On hand: {amountKnown ? supplyAmount(onHand, unit) : "No amount yet"}
      </p>
      {canWrite ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => setRestock(true)}>
            Restock
          </button>
          <button type="button" className="btn alt" onClick={() => setLogUse(true)}>
            Log use
          </button>
          <button type="button" className="btn alt" onClick={() => setCounting(true)}>
            Count
          </button>
          <button type="button" className="btn alt" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button type="button" className="btn alt" onClick={() => setMeasuresOpen(true)}>
            Measures
          </button>
          {isMed ? (
            <button type="button" className="btn alt" onClick={() => setMedOpen(true)}>
              Medicine details
            </button>
          ) : null}
          <label className="btn alt">
            {photoPath ? "Replace photo" : "Add photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void encodeJpeg(file)
                  .then(async (jpeg) => {
                    if (!jpeg) {
                      setPhotoNote("Use a photo the browser can read.");
                      return;
                    }
                    const uploaded = await uploadSupplyPhoto(String(row.id), jpeg, Boolean(readPreview()));
                    if (!uploaded.ok || !uploaded.path) {
                      setPhotoNote(uploaded.ok ? "That photo couldn't be named." : uploaded.message);
                      return;
                    }
                    const savedPhoto = await setSupplyPhoto(String(row.id), uploaded.path);
                    if (savedPhoto.ok) onChanged("Photo saved.");
                    else setPhotoNote(savedPhoto.message);
                  })
                  .catch(() => setPhotoNote("Use a photo the browser can read."));
              }}
            />
          </label>
          <button type="button" className="btn danger" onClick={() => setAskArchive(true)}>
            {SUPPLIES_REMOVE}
          </button>
        </div>
      ) : null}
      <p className="text-sm text-muted">Barcode: {BARCODE_WEB_COPY}</p>
      {photoNote ? <p>{photoNote}</p> : null}
      <h3>Activity</h3>
      <p className="text-sm text-muted">Every change to this supply, newest first: uses (feedings and hand-logged), restocks with what they cost, and counts.</p>
      <SelectField label="Show" value={filter} onChange={setFilter} options={[...ACTIVITY_FILTERS]} />
      {history.isLoading ? <p className="text-sm text-muted">Loading activity…</p> : null}
      {history.data && shown.length === 0 ? <p className="text-sm text-muted">Nothing here yet.</p> : null}
      {shown.map((hit, index) => (
        <div key={`${hit.createdAt}-${index}`} className="sup-activity">
          <div className="sup-activity-main">
            <strong>{ledgerWhat(hit)}</strong>
            <div className="text-sm text-muted">{ledgerBy(hit, now)}</div>
          </div>
          <div className="sup-activity-delta">{ledgerDelta(hit.delta, unit)}</div>
        </div>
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
      {logUse ? (
        <LogUseForm
          name={name}
          unit={unit}
          onHand={onHand}
          onClose={() => setLogUse(false)}
          onSubmit={(qty, note) =>
            void changeSupply(String(row.id), "use", qty, note).then((result) => {
              if (result.ok) {
                setLogUse(false);
                onChanged("Logged.");
              } else setMessage(result.message);
            })
          }
        />
      ) : null}
      {counting ? (
        <CountForm
          name={name}
          unit={unit}
          expected={onHand}
          onClose={() => setCounting(false)}
          onSubmit={(qty, reason, note) =>
            void countSupply(String(row.id), qty, onHand, reason, note).then((result) => {
              if (result.ok) {
                setCounting(false);
                onChanged("Counted.");
              } else setMessage(result.message);
            })
          }
        />
      ) : null}
      {measuresOpen ? (
        <MeasuresForm
          stockUnit={unit}
          cupsPerLb={cupsPerLb}
          measures={measures}
          onClose={() => setMeasuresOpen(false)}
          onSave={(next, cups) => {
            void (async () => {
              const measuresResult = await setSupplyMeasures(String(row.id), next);
              if (!measuresResult.ok) {
                setMessage(measuresResult.message);
                return;
              }
              if (cups !== cupsPerLb) {
                const savedCups = await saveSupplyItem({
                  id: String(row.id),
                  locationId: String(row.location_id ?? ""),
                  name,
                  category: textOf(row, ["category"], "food"),
                  brand: textOf(row, ["brand"]),
                  productUrl: textOf(row, ["product_url"]),
                  unit,
                  amount: Number(row.amount) || 0,
                  bagSize: Number(row.bag_size) || 0,
                  lowMode: textOf(row, ["low_mode"], "days"),
                  lowValue: Number(row.low_value) || 0,
                  cupsPerLb: cups,
                });
                if (!savedCups.ok) {
                  setMessage(savedCups.message);
                  return;
                }
              }
              setMeasuresOpen(false);
              onChanged("Measures saved.");
            })();
          }}
        />
      ) : null}
      {medOpen ? (
        <MedForm
          initial={parseMed(row.med)}
          onClose={() => setMedOpen(false)}
          onSave={(facts) =>
            void setSupplyMed(String(row.id), facts).then((result) => {
              if (result.ok) {
                setMedOpen(false);
                onChanged("Medicine details saved.");
              } else setMessage(result.message);
            })
          }
        />
      ) : null}
      {editing ? (
        <SupplyForm
          initial={row}
          places={places}
          onClose={() => setEditing(false)}
          onSaved={onSaved}
        />
      ) : null}
      {askArchive ? (
        <FormPopup title={`Remove ${name}?`} onClose={() => setAskArchive(false)} front>
          <p>It stops tracking here, and feedings stop using it. History is kept.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn alt" onClick={() => setAskArchive(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() =>
                void archiveSupplyItem(String(row.id)).then((result) => (result.ok ? onSaved("Archived.") : (setAskArchive(false), setMessage(result.message))))
              }
            >
              Remove
            </button>
          </div>
        </FormPopup>
      ) : null}
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}

function supplyKindOf(category: string): string {
  const key = category.trim().toLowerCase();
  if (key === "meds" || key === "medicine") return "medicine";
  if (key === "breeding") return "breeding";
  if (!key || key === "food") return "food";
  return "other";
}

function LogUseForm({
  name,
  unit,
  onHand,
  onClose,
  onSubmit,
}: {
  name: string;
  unit: string;
  onHand: number;
  onClose: () => void;
  onSubmit: (qty: number, note: string) => void;
}) {
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  return (
    <FormPopup title={`Log use: ${name}`} front onClose={onClose}>
      <p className="text-sm text-muted">{LOG_USE_INFO}</p>
      <p>On hand: {supplyAmount(onHand, unit)}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = parseSupplyQty(qty);
          const bad = logUseError(value);
          if (bad) {
            setError(bad);
            return;
          }
          onSubmit(value, note.trim());
        }}
      >
        <label className="mt-3 block">
          How much did you use?
          <input value={qty} onChange={(event) => setQty(event.target.value)} className="mff-input" inputMode="decimal" />
          <span className="text-sm text-muted">{supplyUnitLabel(unit)} · Like 3, 1/2, or 1 1/2</span>
        </label>
        <label className="mt-3 block">
          Note (optional)
          <input value={note} onChange={(event) => setNote(event.target.value)} className="mff-input" />
        </label>
        {error ? <p>{error}</p> : null}
        <button type="submit" className="btn mt-3">
          Log it
        </button>
      </form>
    </FormPopup>
  );
}

function CountForm({
  name,
  unit,
  expected,
  onClose,
  onSubmit,
}: {
  name: string;
  unit: string;
  expected: number;
  onClose: () => void;
  onSubmit: (qty: number, reason: string, note: string) => void;
}) {
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const parsed = parseSupplyQty(qty);
  const ready = qty.trim() !== "" && Number.isFinite(parsed) && parsed >= 0;
  const same = ready && Math.abs(parsed - expected) < 1e-9;
  return (
    <FormPopup title={`Count ${name}`} front onClose={onClose}>
      <p>Expected on hand: {supplyAmount(expected, unit)}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = parseSupplyQty(qty);
          const bad = countError(value, expected, same ? "" : reason, note);
          if (bad) {
            setError(bad);
            return;
          }
          onSubmit(value, same ? "" : reason, note);
        }}
      >
        <label className="mt-3 block">
          Actual on hand
          <input value={qty} onChange={(event) => setQty(event.target.value)} className="mff-input" inputMode="decimal" />
          <span className="text-sm text-muted">{supplyUnitLabel(unit)}</span>
        </label>
        {ready ? <p>{countDiffText(parsed, expected, unit)}</p> : null}
        {ready && !same ? (
          <SelectField label="Pick a reason" value={reason} onChange={setReason} options={[{ value: "", label: "Pick a reason" }, ...COUNT_REASON_OPTIONS]} />
        ) : null}
        {ready && !same && reason === "other" ? (
          <label className="mt-3 block">
            Note
            <input value={note} onChange={(event) => setNote(event.target.value)} className="mff-input" />
          </label>
        ) : null}
        {error ? <p>{error}</p> : null}
        <button type="submit" className="btn mt-3">
          Save
        </button>
      </form>
    </FormPopup>
  );
}

function MeasuresForm({
  stockUnit,
  cupsPerLb,
  measures,
  onClose,
  onSave,
}: {
  stockUnit: string;
  cupsPerLb: number;
  measures: SupplyMeasure[];
  onClose: () => void;
  onSave: (measures: SupplyMeasure[], cupsPerLb: number) => void;
}) {
  const [rows, setRows] = useState(measures);
  const [cups, setCups] = useState(cupsPerLb);
  const [editing, setEditing] = useState<number | "cup" | "new" | null>(null);
  const convertible = stockUnit === "lbs" || stockUnit === "kg" || stockUnit === "oz";
  const perCup = convertible ? supplyConvert(1, "cups", stockUnit, cups) : Number.NaN;
  return (
    <FormPopup title="Measures" front onClose={onClose} listenEscape={editing == null}>
      <p className="text-sm text-muted">{MEASURES_INFO}</p>
      {convertible && Number.isFinite(perCup) ? (
        <p className="card mt-2">
          <button type="button" className="w-full text-left" onClick={() => setEditing("cup")}>
            {measureDescribe({ name: "cup", qty: perCup, unit: supplyUnitNormalize(stockUnit) }, supplyUnitLabel(stockUnit))}
          </button>
        </p>
      ) : null}
      {rows.map((row, index) => (
        <p key={`${row.name}-${index}`} className="card mt-2">
          <button type="button" className="w-full text-left" onClick={() => setEditing(index)}>
            {measureDescribe(row, supplyUnitLabel(row.unit))}
            {measureFits(row, stockUnit, cups) ? "" : ` · Can't change to ${supplyUnitLabel(stockUnit)}`}
          </button>
        </p>
      ))}
      {rows.length < 12 ? (
        <button type="button" className="btn alt mt-3" onClick={() => setEditing("new")}>
          + Add a measure
        </button>
      ) : null}
      <button type="button" className="btn mt-3" onClick={() => onSave(rows, cups)}>
        Save
      </button>
      {editing != null ? (
        <MeasureEdit
          stockUnit={stockUnit}
          cupsPerLb={cups}
          cupRow={editing === "cup"}
          existing={editing === "cup" ? { name: "cup", qty: perCup, unit: supplyUnitNormalize(stockUnit) } : editing === "new" ? null : rows[editing]}
          onClose={() => setEditing(null)}
          onRemove={typeof editing === "number" ? () => {
            setRows(rows.filter((_, i) => i !== editing));
            setEditing(null);
          } : undefined}
          onSave={(saved) => {
            if (editing === "cup") {
              const lbs = supplyConvert(saved.qty, saved.unit, "lbs", cups);
              if (Number.isFinite(lbs) && lbs > 0) setCups(Math.round(10000 / lbs) / 10000);
            } else if (editing === "new") setRows([...rows, saved]);
            else if (typeof editing === "number") setRows(rows.map((row, i) => (i === editing ? saved : row)));
            setEditing(null);
          }}
        />
      ) : null}
    </FormPopup>
  );
}

function MeasureEdit({
  stockUnit,
  cupsPerLb,
  cupRow,
  existing,
  onClose,
  onSave,
  onRemove,
}: {
  stockUnit: string;
  cupsPerLb: number;
  cupRow: boolean;
  existing: SupplyMeasure | null;
  onClose: () => void;
  onSave: (m: SupplyMeasure) => void;
  onRemove?: () => void;
}) {
  const convertible = stockUnit === "lbs" || stockUnit === "kg" || stockUnit === "oz" || stockUnit === "cups";
  const choices = convertible
    ? (["lbs", "kg", "oz", "cups"] as const).filter((u) => !(cupRow && u === "cups"))
    : [supplyUnitNormalize(stockUnit)];
  const [name, setName] = useState(existing?.name ?? "");
  const [qty, setQty] = useState(existing ? supplyNumber(existing.qty) : "");
  const [unit, setUnit] = useState(existing && (choices as readonly string[]).includes(existing.unit) ? existing.unit : choices[0]);
  const [error, setError] = useState("");
  const [askRemove, setAskRemove] = useState(false);
  return (
    <FormPopup title={cupRow ? "One cup weighs" : existing ? "Edit measure" : "Add a measure"} front onClose={onClose} listenEscape={!askRemove}>
      {cupRow ? null : (
        <label className="mt-3 block">
          Name
          <input value={name} onChange={(event) => setName(event.target.value.slice(0, 24))} className="mff-input" />
          <span className="text-sm text-muted">Like scoop, cup, flake or can</span>
        </label>
      )}
      <label className="mt-3 block">
        One is
        <input value={qty} onChange={(event) => setQty(event.target.value)} className="mff-input" inputMode="decimal" />
        <span className="text-sm text-muted">{supplyUnitLabel(unit)}</span>
      </label>
      {choices.length > 1 ? (
        <SelectField
          label="Count it in"
          value={unit}
          onChange={(value) => setUnit(supplyUnitNormalize(value))}
          options={choices.map((value) => ({ value, label: supplyUnitLabel(value) }))}
        />
      ) : null}
      {error ? <p>{error}</p> : null}
      <button
        type="button"
        className="btn mt-3"
        onClick={() => {
          const n = cupRow && existing ? existing.name : name.trim();
          if (!n) {
            setError("Give the supply a name.");
            return;
          }
          const q = parseSupplyQty(qty);
          if (!Number.isFinite(q) || q <= 0 || q > 100000) {
            setError("Enter an amount.");
            return;
          }
          const saved: SupplyMeasure = { name: n, qty: q, unit: supplyUnitNormalize(unit) };
          if (!measureValid(saved)) {
            setError("Enter an amount.");
            return;
          }
          if (!cupRow && !measureFits(saved, stockUnit, cupsPerLb)) {
            setError(`Can't change to ${supplyUnitLabel(stockUnit)}`);
            return;
          }
          onSave(saved);
        }}
      >
        Save
      </button>
      {onRemove ? (
        <button type="button" className="btn danger mt-2" onClick={() => setAskRemove(true)}>
          Remove
        </button>
      ) : null}
      {askRemove && onRemove ? (
        <FormPopup title="Remove this measure?" front onClose={() => setAskRemove(false)}>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn alt" onClick={() => setAskRemove(false)}>
              Cancel
            </button>
            <button type="button" className="btn danger" onClick={onRemove}>
              Remove
            </button>
          </div>
        </FormPopup>
      ) : null}
    </FormPopup>
  );
}

function MedForm({
  initial,
  onClose,
  onSave,
}: {
  initial: MedFacts;
  onClose: () => void;
  onSave: (facts: MedFacts) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({ ...initial.values });
  return (
    <FormPopup title="Medicine details" front onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const next: MedFacts = { values: {}, sources: { ...initial.sources }, confirmedAt: Date.now() };
          for (const field of SUPPLY_MED_FIELDS) {
            const now = (values[field.key] ?? "").trim();
            const was = initial.values[field.key] ?? "";
            if (!now) continue;
            next.values[field.key] = now;
            next.sources[field.key] = now === was && initial.sources[field.key] ? initial.sources[field.key] : "you";
          }
          onSave(next);
        }}
      >
        {SUPPLY_MED_FIELDS.map((field) => (
          <label key={field.key} className="mt-3 block">
            {field.label}
            <input
              value={values[field.key] ?? ""}
              onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
              className="mff-input"
            />
            {"hint" in field && field.hint ? <span className="text-sm text-muted">{field.hint}</span> : null}
          </label>
        ))}
        <button type="submit" className="btn mt-3">
          Save
        </button>
      </form>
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
            cupsPerLb: Number(initial?.cups_per_lb) || 0,
            bagSize: Number(initial?.bag_size) || 0,
            lowMode: textOf(initial ?? {}, ["low_mode"], "days"),
            productUrl: textOf(initial ?? {}, ["product_url"]),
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
