"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { money, textOf } from "@/lib/farm-records";
import { loadCostLines, loadMoneyLookups, loadRecurringRows, loadRefundRows, loadSaleLines, loadTraceRows } from "@/lib/money-reads";
import {
  cadenceLabel,
  categoryFromRow,
  centsToDollars,
  clipKind,
  clipLineScope,
  dollarsToCents,
  exportCostsByLine,
  exportCostsIif,
  exportMoneyCsv,
  exportRefunds,
  exportSalesByLine,
  exportSalesIif,
  exportTrace,
  mergeIif,
  normalizeUnitOrEmpty,
  readShares,
  type CategoryRow,
  type CostLine,
  type ExportCost,
  type ExportRefund,
  type ExportSale,
  type ExportTrace,
  type SaleLine,
  type Share,
  type TargetKind,
} from "@/lib/money-parity";
import { deleteCustomer, deleteProduct, deleteRecurring, saveCategory, saveCustomer, saveProduct, saveRecurring } from "@/lib/money-writes";
import { loadSessionUserId } from "@/lib/queries";

type Screen = "" | "products" | "customers" | "categories" | "recurring" | "export";

export function MoneyTools({
  canWrite,
  costIds,
  saleIds,
  onChanged,
}: {
  canWrite: boolean;
  costIds: string[];
  saleIds: string[];
  onChanged: (message: string) => void;
}) {
  const [screen, setScreen] = useState<Screen>("");
  const client = useQueryClient();
  function saved(message: string) {
    setScreen("");
    void client.invalidateQueries({ queryKey: ["money-lookups"] });
    onChanged(message);
  }
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <button type="button" className="btn alt" onClick={() => setScreen("products")}>Products</button>
      <button type="button" className="btn alt" onClick={() => setScreen("customers")}>Customers</button>
      <button type="button" className="btn alt" onClick={() => setScreen("categories")}>Categories</button>
      <button type="button" className="btn alt" onClick={() => setScreen("recurring")}>Recurring costs</button>
      <button type="button" className="btn alt" onClick={() => setScreen("export")}>Export</button>
      {screen === "products" ? <Products canWrite={canWrite} onClose={() => setScreen("")} onSaved={saved} /> : null}
      {screen === "customers" ? <Customers canWrite={canWrite} onClose={() => setScreen("")} onSaved={saved} /> : null}
      {screen === "categories" ? <Categories canWrite={canWrite} onClose={() => setScreen("")} onSaved={saved} /> : null}
      {screen === "recurring" ? <Recurring canWrite={canWrite} onClose={() => setScreen("")} onSaved={saved} /> : null}
      {screen === "export" ? <ExportMenu costIds={costIds} saleIds={saleIds} onClose={() => setScreen("")} onMessage={onChanged} /> : null}
    </div>
  );
}

function useLookups() {
  return useQuery({ queryKey: ["money-lookups"], queryFn: loadMoneyLookups });
}

function Products({ canWrite, onClose, onSaved }: { canWrite: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const lookups = useLookups();
  const [edit, setEdit] = useState<Record<string, unknown> | "new" | null>(null);
  const rows = lookups.data?.products ?? [];
  return (
    <FormPopup title="Products" onClose={onClose} wide>
      <p>Names you sell often, with a usual price and unit.</p>
      {canWrite ? <button type="button" className="btn" onClick={() => setEdit("new")}>Add product</button> : null}
      {rows.length === 0 ? <p>No products yet. Add names you sell often.</p> : null}
      {rows.map((row) => (
        <button key={String(row.id)} type="button" className="card mb-2 w-full text-left" onClick={() => canWrite && setEdit(row)}>
          <strong>{textOf(row, ["name"])}</strong>
          <div className="text-sm text-muted">{[textOf(row, ["unit"]), num(row, "unit_price_cents") > 0 ? money(row.unit_price_cents) : ""].filter(Boolean).join(" · ")}</div>
        </button>
      ))}
      {edit ? <ProductForm initial={edit === "new" ? undefined : edit} harvest={lookups.data?.harvest ?? []} onClose={() => setEdit(null)} onSaved={onSaved} /> : null}
    </FormPopup>
  );
}

function ProductForm({ initial, harvest, onClose, onSaved }: { initial?: Record<string, unknown>; harvest: { id: string; name: string }[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState(textOf(initial ?? {}, ["name"]));
  const [unit, setUnit] = useState(textOf(initial ?? {}, ["unit"]));
  const [price, setPrice] = useState(centsToDollars(num(initial ?? {}, "unit_price_cents")));
  const [harvestId, setHarvestId] = useState(textOf(initial ?? {}, ["harvest_item_id"]));
  const [taxable, setTaxable] = useState(initial ? initial.taxable !== false : true);
  const [meat, setMeat] = useState(initial?.is_meat === true);
  const [message, setMessage] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  return (
    <FormPopup title={initial ? "Edit product" : "Add product"} onClose={onClose} front wide>
      <form onSubmit={(event) => {
        event.preventDefault();
        void saveProduct({
          id: initial ? String(initial.id) : undefined,
          name,
          unit: normalizeUnitOrEmpty(unit),
          unitPriceCents: dollarsToCents(price) ?? 0,
          harvestItemId: harvestId,
          meat,
          taxable,
          sortOrder: num(initial ?? {}, "sort_order"),
        }).then((result) => (result.ok ? onSaved("Product saved.") : setMessage(result.message)));
      }}>
        <TextField label="Name" value={name} onChange={setName} />
        <TextField label="Unit" value={unit} onChange={setUnit} />
        <TextField label="Usual price" value={price} onChange={setPrice} />
        <SelectField label="Harvest product (optional)" value={harvestId} onChange={setHarvestId} options={[{ value: "", label: "None" }, ...harvest.map((item) => ({ value: item.id, label: item.name }))]} />
        <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={taxable} onChange={(event) => setTaxable(event.target.checked)} /> Taxable</label>
        <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={meat} onChange={(event) => setMeat(event.target.checked)} /> This is meat</label>
        <button type="submit" className="btn mt-3">Save</button>
        {initial ? <button type="button" className="btn danger" onClick={() => setAskDelete(true)}>Delete</button> : null}
        {message ? <p>{message}</p> : null}
      </form>
      {askDelete && initial ? (
        <DeleteConfirm
          title="Delete this product?"
          onCancel={() => setAskDelete(false)}
          onConfirm={() => void deleteProduct(String(initial.id)).then((result) => (result.ok ? onSaved("Product removed.") : (setAskDelete(false), setMessage(result.message))))}
        />
      ) : null}
    </FormPopup>
  );
}

function Customers({ canWrite, onClose, onSaved }: { canWrite: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const lookups = useLookups();
  const [edit, setEdit] = useState<Record<string, unknown> | "new" | null>(null);
  const rows = lookups.data?.customers ?? [];
  return (
    <FormPopup title="Customers" onClose={onClose} wide>
      <p>People who buy from you. Their email is only for receipts you send.</p>
      {canWrite ? <button type="button" className="btn" onClick={() => setEdit("new")}>Add customer</button> : null}
      {rows.length === 0 ? <p>No customers yet.</p> : null}
      {rows.map((row) => (
        <button key={String(row.id)} type="button" className="card mb-2 w-full text-left" onClick={() => canWrite && setEdit(row)}>
          <strong>{textOf(row, ["name"])}</strong>
        </button>
      ))}
      {edit ? <CustomerForm initial={edit === "new" ? undefined : edit} sales={lookups.data?.sales ?? []} onClose={() => setEdit(null)} onSaved={onSaved} /> : null}
    </FormPopup>
  );
}

function CustomerForm({ initial, sales, onClose, onSaved }: { initial?: Record<string, unknown>; sales: Record<string, unknown>[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState(textOf(initial ?? {}, ["name"]));
  const [email, setEmail] = useState(textOf(initial ?? {}, ["email"]));
  const [phone, setPhone] = useState(textOf(initial ?? {}, ["phone"]));
  const [address, setAddress] = useState(textOf(initial ?? {}, ["address"]));
  const [note, setNote] = useState(textOf(initial ?? {}, ["note"]));
  const [taxExempt, setTaxExempt] = useState(initial?.tax_exempt === true);
  const [message, setMessage] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const mine = initial ? sales.filter((row) => String(row.customer_id ?? "") === String(initial.id)) : [];
  const bought = mine.reduce((sum, row) => sum + num(row, "amount_cents"), 0);
  const owes = mine.reduce((sum, row) => sum + Math.max(0, num(row, "amount_cents") - num(row, "paid_cents")), 0);
  return (
    <FormPopup title={initial ? "Edit customer" : "Add customer"} onClose={onClose} front wide>
      <form onSubmit={(event) => {
        event.preventDefault();
        void saveCustomer({ id: initial ? String(initial.id) : undefined, name, email, phone, address, note, taxExempt, contactId: textOf(initial ?? {}, ["contact_id"]) }).then((result) =>
          result.ok ? onSaved("Customer saved.") : setMessage(result.message),
        );
      }}>
        <TextField label="Name" value={name} onChange={setName} />
        <TextField label="Email" type="email" value={email} onChange={setEmail} />
        <TextField label="Phone" type="tel" value={phone} onChange={setPhone} />
        <TextField label="Address" value={address} onChange={setAddress} />
        <TextField label="Note" value={note} onChange={setNote} />
        <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={taxExempt} onChange={(event) => setTaxExempt(event.target.checked)} /> Tax exempt</label>
        <button type="submit" className="btn mt-3">Save</button>
        {initial ? <button type="button" className="btn danger" onClick={() => setAskDelete(true)}>Delete</button> : null}
        {initial ? (
          <div className="mt-4">
            <h3 className="text-lg font-bold">Sales</h3>
            {mine.length === 0 ? <p>No sales for this customer yet.</p> : <p>Bought {money(bought)}{owes > 0 ? ` · Still owes ${money(owes)}` : ""}</p>}
          </div>
        ) : null}
        {message ? <p>{message}</p> : null}
      </form>
      {askDelete && initial ? (
        <DeleteConfirm
          title="Delete this customer?"
          onCancel={() => setAskDelete(false)}
          onConfirm={() => void deleteCustomer(String(initial.id)).then((result) => (result.ok ? onSaved("Customer removed.") : (setAskDelete(false), setMessage(result.message))))}
        />
      ) : null}
    </FormPopup>
  );
}

function Categories({ canWrite, onClose, onSaved }: { canWrite: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const lookups = useLookups();
  const [edit, setEdit] = useState<CategoryRow | "new" | null>(null);
  const [info, setInfo] = useState<CategoryRow | null>(null);
  const rows = (lookups.data?.categories ?? []).map((row) => categoryFromRow(row)).filter((row): row is CategoryRow => Boolean(row && !row.archived));
  return (
    <FormPopup title="Categories" onClose={onClose} wide>
      <p>Names for your costs. Built-in names stay as they are. You can add your own and give them a QuickBooks account name.</p>
      {canWrite ? <button type="button" className="btn" onClick={() => setEdit("new")}>New category</button> : null}
      {rows.length === 0 ? <p>No custom categories yet.</p> : null}
      {rows.map((row) => (
        <button key={row.id} type="button" className="card mb-2 w-full text-left" onClick={() => (row.ownerId ? (canWrite ? setEdit(row) : undefined) : setInfo(row))}>
          <strong>{row.name}</strong>
          <div className="text-sm text-muted">{[row.qbAccount, row.ownerId ? "" : "Built-in"].filter(Boolean).join(" · ")}</div>
        </button>
      ))}
      {info ? (
        <FormPopup title={info.name} onClose={() => setInfo(null)} front>
          <p>{info.qbAccount}</p>
        </FormPopup>
      ) : null}
      {edit && edit !== "new" && !edit.ownerId ? null : edit ? (
        <CategoryForm initial={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} onSaved={onSaved} />
      ) : null}
    </FormPopup>
  );
}

function CategoryForm({ initial, onClose, onSaved }: { initial?: CategoryRow; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [qb, setQb] = useState(initial?.qbAccount ?? "");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={initial ? "Edit category" : "New category"} onClose={onClose} front>
      <form onSubmit={(event) => {
        event.preventDefault();
        void saveCategory({ id: initial?.id, name, code: initial?.code ?? "", qbAccount: qb, sortOrder: initial?.sortOrder ?? 1000, archived: false }).then((result) =>
          result.ok ? onSaved("Category saved.") : setMessage(result.message),
        );
      }}>
        <TextField label="Name" value={name} onChange={setName} />
        <TextField label="QuickBooks account" value={qb} onChange={setQb} />
        <button type="submit" className="btn mt-3">Save</button>
        {initial ? (
          <button type="button" className="btn alt" onClick={() => void saveCategory({ id: initial.id, name, code: initial.code, qbAccount: qb, sortOrder: initial.sortOrder, archived: true }).then((result) => (result.ok ? onSaved("Category archived.") : setMessage(result.message)))}>
            Archive
          </button>
        ) : null}
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function Recurring({ canWrite, onClose, onSaved }: { canWrite: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const lookups = useLookups();
  const [edit, setEdit] = useState<Record<string, unknown> | "new" | null>(null);
  const list = useQuery({
    queryKey: ["recurring-costs", lookups.data?.userId],
    queryFn: () => loadRecurringRows(lookups.data?.userId ?? ""),
    enabled: Boolean(lookups.data?.userId),
  });
  const shown = list.data?.rows ?? [];
  return (
    <FormPopup title="Recurring costs" onClose={onClose} wide>
      <p>Costs that repeat. We add them on the due day. Pause stops new ones.</p>
      {canWrite ? <button type="button" className="btn" onClick={() => setEdit("new")}>New repeating cost</button> : null}
      {shown.length === 0 ? <p>No repeating costs yet.</p> : null}
      {shown.map((row) => (
        <button key={String(row.id)} type="button" className="card mb-2 w-full text-left" onClick={() => canWrite && setEdit(row)}>
          <strong>{textOf(row, ["title"])} {money(row.amount_cents)}</strong>
          <div className="text-sm text-muted">{cadenceLabel(textOf(row, ["cadence"]))}{row.active === false ? " · Paused" : ""}</div>
        </button>
      ))}
      {edit ? <RecurringForm initial={edit === "new" ? undefined : edit} lookups={lookups.data} onClose={() => setEdit(null)} onSaved={onSaved} /> : null}
    </FormPopup>
  );
}

function RecurringForm({ initial, lookups, onClose, onSaved }: { initial?: Record<string, unknown>; lookups?: Awaited<ReturnType<typeof loadMoneyLookups>>; onClose: () => void; onSaved: (message: string) => void }) {
  const row = initial ?? {};
  const [title, setTitle] = useState(textOf(row, ["title"]));
  const [vendor, setVendor] = useState(textOf(row, ["vendor"]));
  const [amount, setAmount] = useState(centsToDollars(num(row, "amount_cents")));
  const [categoryId, setCategoryId] = useState(textOf(row, ["category_id"]));
  const [scope, setScope] = useState(clipLineScope(textOf(row, ["scope"], "farm")));
  const [cadence, setCadence] = useState(textOf(row, ["cadence"], "monthly"));
  const [startOn, setStartOn] = useState(textOf(row, ["start_on"], new Date().toISOString().slice(0, 10)));
  const [endOn, setEndOn] = useState(textOf(row, ["end_on"]));
  const [active, setActive] = useState(row.active !== false);
  const [targetKind, setTargetKind] = useState<TargetKind>(clipKind(textOf(row, ["target_kind"], "place")));
  const [targetId, setTargetId] = useState(textOf(row, ["target_id"]));
  const [message, setMessage] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const cats = (lookups?.categories ?? []).map((item) => categoryFromRow(item)).filter((item): item is CategoryRow => Boolean(item && !item.archived));
  const shares: Share[] = readShares(row.pet_shares);
  function send(nextActive: boolean) {
    void saveRecurring({
      id: initial ? String(initial.id) : undefined,
      title,
      vendor,
      amountCents: dollarsToCents(amount) ?? 0,
      categoryId,
      scope,
      locationId: targetKind === "place" ? targetId : textOf(row, ["location_id"]),
      areaId: targetKind === "area" ? targetId : textOf(row, ["area_id"]),
      petId: shares.length === 1 ? shares[0].petId : textOf(row, ["pet_id"]),
      kind: targetKind,
      targetId,
      shares,
      cadence,
      startOn,
      nextDueOn: textOf(row, ["next_due_on"], startOn),
      endOn,
      active: nextActive,
    }).then((result) => (result.ok ? onSaved(nextActive ? "Repeating cost saved." : "Paused.") : setMessage(result.message)));
  }
  const targets = [
    ...(lookups?.places ?? []).map((place) => ({ value: `place:${place.id}`, label: place.name })),
    ...(lookups?.areas ?? []).map((area) => ({ value: `area:${area.id}`, label: area.name })),
  ];
  return (
    <FormPopup title={initial ? "Edit repeating cost" : "New repeating cost"} onClose={onClose} front wide>
      <form onSubmit={(event) => { event.preventDefault(); send(active); }}>
        <TextField label="Name" value={title} onChange={setTitle} />
        <TextField label="Store or seller" value={vendor} onChange={setVendor} />
        <TextField label="Amount" value={amount} onChange={setAmount} />
        <SelectField label="Category" value={categoryId} onChange={setCategoryId} options={[{ value: "", label: "Feed, vet, bedding…" }, ...cats.map((cat) => ({ value: cat.id, label: cat.name }))]} />
        <SelectField label="Farm" value={scope} onChange={(value) => setScope(value === "personal" ? "personal" : "farm")} options={[{ value: "farm", label: "Farm" }, { value: "personal", label: "Personal" }]} />
        <SelectField label="Repeats" value={cadence} onChange={setCadence} options={[
          { value: "weekly", label: "Every week" },
          { value: "biweekly", label: "Every 2 weeks" },
          { value: "monthly", label: "Every month" },
          { value: "quarterly", label: "Every 3 months" },
          { value: "yearly", label: "Every year" },
        ]} />
        <TextField label="Starts" type="date" value={startOn} onChange={setStartOn} />
        <TextField label="Ends (optional)" type="date" value={endOn} onChange={setEndOn} />
        <SelectField
          label="Linked to"
          value={`${targetKind}:${targetId}`}
          onChange={(value) => {
            const [kind, id] = value.split(":");
            setTargetKind(clipKind(kind));
            setTargetId(id ?? "");
          }}
          options={targets.length ? targets : [{ value: "place:", label: "Places" }]}
        />
        <button type="submit" className="btn mt-3">Save</button>
        {initial ? (
          <button type="button" className="btn alt" onClick={() => send(!active)}>{active ? "Pause" : "Resume"}</button>
        ) : null}
        {initial ? <button type="button" className="btn danger" onClick={() => setAskDelete(true)}>Delete</button> : null}
        {message ? <p>{message}</p> : null}
      </form>
      {askDelete && initial ? (
        <DeleteConfirm
          title="Delete this repeating cost?"
          onCancel={() => setAskDelete(false)}
          onConfirm={() => void deleteRecurring(String(initial.id)).then((result) => (result.ok ? onSaved("Repeating cost removed.") : (setAskDelete(false), setMessage(result.message))))}
        />
      ) : null}
    </FormPopup>
  );
}

/** Stand-in until the shared confirm from the money-fixes branch is on main. Swap this for that component. */
function DeleteConfirm({ title, onCancel, onConfirm }: { title: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <FormPopup title={title} onClose={onCancel} front>
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn alt" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn danger" onClick={onConfirm}>Delete</button>
      </div>
    </FormPopup>
  );
}

function ExportMenu({ costIds, saleIds, onClose, onMessage }: { costIds: string[]; saleIds: string[]; onClose: () => void; onMessage: (message: string) => void }) {
  const [message, setMessage] = useState("");
  async function run(kind: "csv" | "cost-lines" | "sale-lines" | "refunds" | "trace" | "iif") {
    const userId = (await loadSessionUserId()) ?? "";
    const lookups = await loadMoneyLookups();
    const [costLines, saleLines, refunds, traces] = await Promise.all([
      loadCostLines(userId, costIds),
      loadSaleLines(userId, saleIds),
      loadRefundRows(userId),
      loadTraceRows(userId),
    ]);
    const places = new Map(lookups.places.map((place) => [place.id, place.name]));
    const pets = new Map(lookups.pets.map((pet) => [pet.id, pet.name]));
    const items = new Map(lookups.harvest.map((item) => [item.id, item.name]));
    const customers = new Map(lookups.customers.map((row) => [String(row.id), textOf(row, ["name"])]));
    const categories = new Map((lookups.categories.map((row) => categoryFromRow(row)).filter(Boolean) as CategoryRow[]).map((row) => [row.id, row]));
    const costs = lookups.costs.filter((row) => costIds.includes(String(row.id))).map((row) => toExportCost(row, costLines.rows));
    const sales = lookups.sales.filter((row) => saleIds.includes(String(row.id))).map((row) => toExportSale(row, saleLines.rows));
    const saleMap = new Map(sales.map((sale) => [sale.id, sale]));
    const refundRows = refunds.rows.filter((row) => saleIds.includes(String(row.sale_id))).map((row) => toRefund(row, saleMap));
    const traceRows = traces.rows.filter((row) => saleIds.includes(String(row.sale_id))).map(toTrace);
    if (kind === "csv") download("Costs and sales.csv", "text/csv", exportMoneyCsv(costs, sales, places, pets, items, customers, true));
    if (kind === "cost-lines") download("Costs by line.csv", "text/csv", exportCostsByLine(costs, places, categories));
    if (kind === "sale-lines") download("Sales by line.csv", "text/csv", exportSalesByLine(sales, places, items, customers));
    if (kind === "refunds") download("Refunds.csv", "text/csv", exportRefunds(refundRows, saleMap));
    if (kind === "trace") download("Meat traceability.csv", "text/csv", exportTrace(traceRows, saleMap, pets));
    if (kind === "iif") download("QuickBooks.iif", "text/iif", mergeIif(exportSalesIif(sales, refundRows, customers), exportCostsIif(costs, categories)));
    setMessage("Download started.");
    onMessage("Download started.");
  }
  return (
    <FormPopup title="Export" onClose={onClose}>
      <p>This period's costs and sales.</p>
      <div className="flex flex-col items-start">
        <button type="button" className="btn" onClick={() => void run("csv")}>Costs and sales</button>
        <button type="button" className="btn alt" onClick={() => void run("cost-lines")}>Costs by line</button>
        <button type="button" className="btn alt" onClick={() => void run("sale-lines")}>By line</button>
        <button type="button" className="btn alt" onClick={() => void run("refunds")}>Refunds</button>
        <button type="button" className="btn alt" onClick={() => void run("trace")}>Meat traceability</button>
        <button type="button" className="btn alt" onClick={() => void run("iif")}>QuickBooks IIF</button>
      </div>
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}

function download(filename: string, mime: string, text: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function num(row: Record<string, unknown>, key: string): number {
  const value = Number(row[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function toExportCost(row: Record<string, unknown>, lines: Record<string, unknown>[]): ExportCost {
  const id = String(row.id);
  return {
    id,
    spentOn: textOf(row, ["spent_on"]),
    category: textOf(row, ["category"]),
    categoryId: textOf(row, ["category_id"]),
    amountCents: num(row, "amount_cents"),
    currency: textOf(row, ["currency"], "USD"),
    petId: textOf(row, ["pet_id"]),
    petName: textOf(row, ["pet_name"]),
    locationId: textOf(row, ["location_id"]),
    vendor: textOf(row, ["vendor"]),
    note: textOf(row, ["note"]),
    supplyQty: num(row, "supply_qty"),
    subtotalCents: num(row, "subtotal_cents"),
    taxCents: num(row, "tax_cents"),
    farmCents: num(row, "farm_cents"),
    personalCents: num(row, "personal_cents"),
    scope: textOf(row, ["scope"], "farm"),
    lines: lines.filter((line) => String(line.expense_id) === id).map(lineToCost),
  };
}

function lineToCost(row: Record<string, unknown>): CostLine {
  return {
    id: String(row.id ?? ""),
    description: textOf(row, ["description"]),
    quantity: num(row, "quantity"),
    unit: textOf(row, ["unit"]),
    unitPriceCents: num(row, "unit_price_cents"),
    amountCents: num(row, "amount_cents"),
    taxCents: num(row, "tax_cents"),
    categoryId: textOf(row, ["category_id"]),
    scope: clipLineScope(textOf(row, ["scope"])),
    sortOrder: num(row, "sort_order"),
  };
}

function toExportSale(row: Record<string, unknown>, lines: Record<string, unknown>[]): ExportSale {
  const id = String(row.id);
  const mapped = lines.filter((line) => String(line.sale_id) === id).map(lineToSale);
  return {
    id,
    soldOn: textOf(row, ["sold_on"]),
    itemName: textOf(row, ["item_name"]),
    quantity: num(row, "quantity"),
    unit: textOf(row, ["unit"]),
    harvestItemId: textOf(row, ["harvest_item_id"]),
    buyerName: textOf(row, ["buyer_name"]),
    locationId: textOf(row, ["location_id"]),
    note: textOf(row, ["note"]),
    currency: textOf(row, ["currency"], "USD"),
    amountCents: num(row, "amount_cents"),
    customerId: textOf(row, ["customer_id"]),
    invoiceNo: textOf(row, ["invoice_no"]),
    subtotalCents: num(row, "subtotal_cents"),
    taxCents: num(row, "tax_cents"),
    paidStatus: textOf(row, ["paid_status"], "paid"),
    paidCents: num(row, "paid_cents"),
    refundedCents: num(row, "refunded_cents"),
    lines: mapped,
  };
}

function lineToSale(row: Record<string, unknown>): SaleLine {
  return {
    id: String(row.id ?? ""),
    harvestItemId: textOf(row, ["harvest_item_id"]),
    petId: textOf(row, ["pet_id"]),
    itemName: textOf(row, ["item_name"]),
    quantity: num(row, "quantity"),
    unit: textOf(row, ["unit"]),
    unitPriceCents: num(row, "unit_price_cents"),
    amountCents: num(row, "amount_cents"),
    sortOrder: num(row, "sort_order"),
    productId: textOf(row, ["product_id"]),
    taxable: row.taxable !== false,
  };
}

function toRefund(row: Record<string, unknown>, sales: Map<string, ExportSale>): ExportRefund {
  const sale = sales.get(String(row.sale_id));
  return {
    saleId: String(row.sale_id ?? ""),
    amountCents: num(row, "amount_cents"),
    refundedOn: textOf(row, ["refunded_on"]),
    reason: textOf(row, ["reason"]),
    buyerName: sale?.buyerName ?? "",
    invoiceNo: sale?.invoiceNo ?? "",
  };
}

function toTrace(row: Record<string, unknown>): ExportTrace {
  return {
    saleId: String(row.sale_id ?? ""),
    saleLineId: String(row.sale_line_id ?? ""),
    petId: textOf(row, ["pet_id"]),
    lotCode: textOf(row, ["lot_code"]),
    slaughteredOn: textOf(row, ["slaughtered_on"]),
    processor: textOf(row, ["processor"]),
    packagedOn: textOf(row, ["packaged_on"]),
    note: textOf(row, ["note"]),
  };
}
