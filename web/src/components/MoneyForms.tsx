"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FormPopup } from "@/components/FormPopup";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { textOf } from "@/lib/farm-records";
import { loadCostLines, loadMoneyLookups, loadSaleLines, type Bag } from "@/lib/money-reads";
import {
  centsToDollars,
  clipKind,
  clipLineScope,
  costTotals,
  dollarsToCents,
  BUILTIN_CATEGORIES,
  LEGACY_CATEGORIES,
  legacyCode,
  noLineTotals,
  normalizeUnit,
  normalizeUnitOrEmpty,
  parseQty,
  percentFromBp,
  bpFromPercent,
  readShares,
  saleTotals,
  trimQty,
  UNIT_CUSTOM,
  unitChoices,
  type CategoryRow,
  type CostLine,
  type LineScope,
  type SaleLine,
  type Share,
  type TargetKind,
} from "@/lib/money-parity";
import { saveCostWithLines, saveSaleWithLines, uploadReceipt, assignInvoice } from "@/lib/money-writes";
import { deleteExpense, deleteSale } from "@/lib/writes";

type Lookups = Awaited<ReturnType<typeof loadMoneyLookups>>;

function useLookups() {
  return useQuery({ queryKey: ["money-lookups"], queryFn: loadMoneyLookups });
}

function categoriesOf(rows: Record<string, unknown>[]): CategoryRow[] {
  return rows
    .map((row) => ({
      id: String(row.id ?? ""),
      ownerId: String(row.owner_id ?? ""),
      code: String(row.code ?? ""),
      name: String(row.name ?? ""),
      qbAccount: String(row.qb_account ?? ""),
      sortOrder: Number(row.sort_order ?? 0),
      archived: row.archived === true,
    }))
    .filter((row) => row.id && !row.archived);
}

function num(row: Record<string, unknown>, key: string): number {
  const value = Number(row[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export function MoneyCostForm({
  initial,
  canWrite,
  onClose,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  canWrite: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const lookups = useLookups();
  const id = initial ? String(initial.id ?? "") : "";
  const lines = useQuery({
    queryKey: ["cost-lines", id, lookups.data?.userId],
    queryFn: () => loadCostLines(lookups.data?.userId ?? "", id ? [id] : []),
    enabled: Boolean(id && lookups.data?.userId),
  });
  return (
    <FormPopup title={id ? "Edit cost" : "Add cost"} onClose={onClose} wide>
      <CostBody
        initial={initial}
        id={id}
        canWrite={canWrite}
        lookups={lookups.data}
        lines={lines.data}
        onClose={onClose}
        onSaved={onSaved}
      />
    </FormPopup>
  );
}

function CostBody({
  initial,
  id,
  canWrite,
  lookups,
  lines,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  id: string;
  canWrite: boolean;
  lookups?: Lookups;
  lines?: Bag;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const row = initial ?? {};
  const cats = categoriesOf(lookups?.categories ?? []);
  const [costId] = useState(id || crypto.randomUUID());
  const [spentOn, setSpentOn] = useState(textOf(row, ["spent_on"], new Date().toISOString().slice(0, 10)));
  const [vendor, setVendor] = useState(textOf(row, ["vendor"]));
  const [note, setNote] = useState(textOf(row, ["note"]));
  const [categoryId, setCategoryId] = useState(textOf(row, ["category_id"]));
  const [category, setCategory] = useState(textOf(row, ["category"], "other"));
  const [tax, setTax] = useState(centsToDollars(num(row, "tax_cents")));
  const [amount, setAmount] = useState(centsToDollars(num(row, "amount_cents")));
  const [scope, setScope] = useState(clipLineScope(textOf(row, ["scope"], "farm")));
  const [items, setItems] = useState<CostLine[] | null>(null);
  const [editing, setEditing] = useState<CostLine | "new" | null>(null);
  const [target, setTarget] = useState(targetFrom(row));
  const [receiptPath, setReceiptPath] = useState(textOf(row, ["receipt_photo_path"]));
  const [includeReceipt, setIncludeReceipt] = useState(false);
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState(false);
  const loaded = useMemo(() => (lines?.rows ?? []).map(costLineFrom), [lines]);
  const shown = items ?? loaded;
  const totals = shown.length
    ? costTotals(shown.map((line) => ({ ...line })), dollarsToCents(tax) ?? 0)
    : noLineTotals(dollarsToCents(amount) ?? 0, dollarsToCents(tax) ?? 0, scope);

  async function onFile(file: File | undefined) {
    if (!file) {
      setReceiptPath("");
      setIncludeReceipt(true);
      return;
    }
    const result = await uploadReceipt(file, costId, false);
    if (!result.ok) setMessage(result.message);
    else {
      setReceiptPath(result.path ?? "");
      setIncludeReceipt(true);
      setMessage("");
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!canWrite || !lookups) return;
        const placed = placeOf(target, lookups);
        void saveCostWithLines(
          {
            id: costId,
            spentOn,
            vendor,
            note,
            category: legacyCode(cats.find((cat) => cat.id === categoryId)?.code ?? "", category),
            categoryId,
            taxCents: dollarsToCents(tax) ?? 0,
            amountCents: dollarsToCents(amount) ?? 0,
            scope: shown.length ? totals.scope : scope === "personal" ? "personal" : "farm",
            currency: textOf(row, ["currency"], "USD"),
            receiptPath,
            includeReceipt,
            lines: shown,
            ...placed,
          },
          cats,
        ).then((result) => {
          if (result.ok) onSaved("Cost saved.");
          else setMessage(result.message);
        });
      }}
    >
      <TextField label="Date" type="date" value={spentOn} onChange={setSpentOn} />
      <TextField label="Store or seller" value={vendor} onChange={setVendor} />
      <SelectField
        label="Category"
        value={categoryId || category}
        onChange={(value) => {
          const cat = cats.find((item) => item.id === value);
          setCategoryId(cat ? cat.id : "");
          setCategory(cat ? legacyCode(cat.code, category) : value);
        }}
        options={categoryOptions(cats, categoryId || category)}
      />
      <TextField label="Tax on the receipt" value={tax} onChange={setTax} />
      {shown.length === 0 ? (
        <>
          <TextField label="Amount" value={amount} onChange={setAmount} />
          <SelectField
            label="Farm"
            value={scope}
            onChange={(value) => setScope(value === "personal" ? "personal" : "farm")}
            options={[
              { value: "farm", label: "Farm" },
              { value: "personal", label: "Personal" },
            ]}
          />
        </>
      ) : (
        <p>
          Farm {centsToDollars(totals.farm) || "0"} · Personal {centsToDollars(totals.personal) || "0"} · Total {centsToDollars(totals.total) || "0"}
        </p>
      )}
      <h3 className="mt-4 text-lg font-bold">Items</h3>
      <p className="text-sm text-muted">Each item on this cost. Uncheck Farm for a personal item. Tax on the receipt is split by item amount.</p>
      {shown.map((line) => (
        <button key={line.id} type="button" className="card mb-2 w-full text-left" onClick={() => setEditing(line)}>
          <strong>{line.description}</strong>
          <div className="text-sm text-muted">{[trimQty(line.quantity), line.unit, line.scope === "personal" ? "Personal" : "Farm"].filter(Boolean).join(" · ")}</div>
        </button>
      ))}
      {canWrite ? (
        <button type="button" className="btn alt" onClick={() => setEditing("new")}>
          Add item
        </button>
      ) : null}
      <MoneyFor value={target} lookups={lookups} onChange={setTarget} />
      <TextField label="Note" value={note} onChange={setNote} />
      <label className="mt-3 block">
        Attachment
        <input
          className="mt-1 block"
          type="file"
          accept="image/jpeg,application/pdf"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>
      {receiptPath ? <p className="text-sm text-muted">Attached</p> : null}
      {receiptPath && canWrite ? (
        <button
          type="button"
          className="btn alt"
          onClick={() => {
            setReceiptPath("");
            setIncludeReceipt(true);
          }}
        >
          Remove
        </button>
      ) : null}
      {canWrite ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn">
            Save
          </button>
          {id ? (
            <button type="button" className="btn danger" onClick={() => setRemoving(true)}>
              Delete
            </button>
          ) : null}
        </div>
      ) : null}
      {message ? <p>{message}</p> : null}
      {removing && id ? (
        <ConfirmDelete
          title="Delete"
          message="Delete this cost?"
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            void deleteExpense(id).then((result) => {
              if (result.ok) onSaved("Cost deleted.");
              else setMessage(result.message);
              setRemoving(false);
            })
          }
        />
      ) : null}
      {editing ? (
        <CostLineForm
          line={editing === "new" ? emptyCostLine() : editing}
          adding={editing === "new"}
          categories={cats}
          onClose={() => setEditing(null)}
          onSave={(line) => {
            setItems(editing === "new" ? [...shown, line] : shown.map((item) => (item.id === line.id ? line : item)));
            setEditing(null);
          }}
          onRemove={
            editing === "new"
              ? undefined
              : () => {
                  const line = editing;
                  setItems(shown.filter((item) => item.id !== line.id));
                  setEditing(null);
                }
          }
        />
      ) : null}
    </form>
  );
}

function emptyCostLine(): CostLine {
  return { id: crypto.randomUUID(), description: "", quantity: 1, unit: "count", unitPriceCents: 0, amountCents: 0, taxCents: 0, categoryId: "", scope: "farm", sortOrder: 0 };
}

function costLineFrom(row: Record<string, unknown>): CostLine {
  return {
    id: String(row.id ?? ""),
    description: textOf(row, ["description"]),
    quantity: num(row, "quantity") || 1,
    unit: textOf(row, ["unit"]),
    unitPriceCents: num(row, "unit_price_cents"),
    amountCents: num(row, "amount_cents"),
    taxCents: num(row, "tax_cents"),
    categoryId: textOf(row, ["category_id"]),
    scope: clipLineScope(textOf(row, ["scope"], "farm")),
    sortOrder: num(row, "sort_order"),
  };
}

function CostLineForm({
  line,
  adding,
  categories,
  onClose,
  onSave,
  onRemove,
}: {
  line: CostLine;
  adding: boolean;
  categories: CategoryRow[];
  onClose: () => void;
  onSave: (line: CostLine) => void;
  onRemove?: () => void;
}) {
  const [description, setDescription] = useState(line.description);
  const [qty, setQty] = useState(trimQty(line.quantity));
  const [unit, setUnit] = useState(line.unit || "count");
  const [custom, setCustom] = useState((HARVEST_KNOWN as readonly string[]).includes(line.unit) || !line.unit ? "" : line.unit);
  const [price, setPrice] = useState(centsToDollars(line.unitPriceCents));
  const [total, setTotal] = useState(centsToDollars(line.amountCents));
  const [categoryId, setCategoryId] = useState(line.categoryId);
  const [farm, setFarm] = useState(line.scope !== "personal");
  const [error, setError] = useState("");
  const choices = unitChoices(line.unit);
  return (
    <FormPopup title={adding ? "Add item" : "Edit item"} onClose={onClose} front>
      <TextField label="Item" value={description} onChange={setDescription} />
      <TextField
        label="Quantity"
        value={qty}
        onChange={(value) => {
          setQty(value);
          const q = parseQty(value);
          const unitCents = dollarsToCents(price);
          if (unitCents != null && q > 0) setTotal(centsToDollars(Math.round(q * unitCents)));
        }}
      />
      <SelectField
        label="Unit"
        value={choices.includes(unit) ? unit : UNIT_CUSTOM}
        onChange={(value) => setUnit(value)}
        options={choices.map((choice) => ({ value: choice, label: choice === UNIT_CUSTOM ? "Custom" : choice }))}
      />
      {unit === UNIT_CUSTOM ? <TextField label="Custom" value={custom} onChange={setCustom} /> : null}
      <TextField
        label="Unit price"
        value={price}
        onChange={(value) => {
          setPrice(value);
          const q = parseQty(qty);
          const unitCents = dollarsToCents(value);
          if (unitCents != null && q > 0) setTotal(centsToDollars(Math.round(q * unitCents)));
        }}
      />
      <TextField
        label="Line total"
        value={total}
        onChange={(value) => {
          setTotal(value);
          const q = parseQty(qty);
          const amt = dollarsToCents(value);
          if (amt != null && q > 0) setPrice(centsToDollars(Math.round(amt / q)));
        }}
      />
      {categories.length ? (
        <SelectField
          label="Category"
          value={categoryId}
          onChange={setCategoryId}
          options={[{ value: "", label: "Feed, vet, bedding…" }, ...categories.map((cat) => ({ value: cat.id, label: cat.name }))]}
        />
      ) : null}
      <label className="mt-3 flex items-center gap-2">
        <input type="checkbox" checked={farm} onChange={(event) => setFarm(event.target.checked)} />
        Farm
      </label>
      <button
        type="button"
        className="btn mt-3"
        onClick={() => {
          if (!description.trim()) {
            setError("Type a product name.");
            return;
          }
          const q = parseQty(qty);
          let unitCents = dollarsToCents(price);
          let amt = dollarsToCents(total);
          if (amt == null) {
            if (unitCents != null && q > 0) amt = Math.round(q * unitCents);
            else {
              setError("Enter an amount.");
              return;
            }
          }
          if (unitCents == null) unitCents = q > 0 ? Math.round(amt / q) : amt;
          const picked = unit === UNIT_CUSTOM ? normalizeUnit(custom) : normalizeUnitOrEmpty(unit);
          onSave({
            ...line,
            description: description.trim(),
            quantity: q > 0 ? q : 1,
            unit: picked,
            unitPriceCents: unitCents,
            amountCents: amt,
            categoryId,
            scope: (farm ? "farm" : "personal") as LineScope,
          });
        }}
      >
        Save
      </button>
      {onRemove ? (
        <button type="button" className="btn alt" onClick={onRemove}>
          Remove item
        </button>
      ) : null}
      {error ? <p>{error}</p> : null}
    </FormPopup>
  );
}

const HARVEST_KNOWN = ["count", "dozen", "lb", "oz", "kg", "g", "gallon", "quart", "liter", "bunch", "custom"];

export function MoneySaleForm({
  initial,
  canWrite,
  onClose,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  canWrite: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const lookups = useLookups();
  const id = initial ? String(initial.id ?? "") : "";
  const lines = useQuery({
    queryKey: ["sale-lines", id, lookups.data?.userId],
    queryFn: () => loadSaleLines(lookups.data?.userId ?? "", id ? [id] : []),
    enabled: Boolean(id && lookups.data?.userId),
  });
  return (
    <FormPopup title={id ? "Edit sale" : "Record sale"} onClose={onClose} wide>
      <SaleBody initial={initial} id={id} canWrite={canWrite} lookups={lookups.data} lines={lines.data} onSaved={onSaved} />
    </FormPopup>
  );
}

function SaleBody({
  initial,
  id,
  canWrite,
  lookups,
  lines,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  id: string;
  canWrite: boolean;
  lookups?: Lookups;
  lines?: Bag;
  onSaved: (message: string) => void;
}) {
  const row = initial ?? {};
  const full = lookups?.sales.find((item) => String(item.id) === id) ?? row;
  const [saleId] = useState(id || crypto.randomUUID());
  const [soldOn, setSoldOn] = useState(textOf(full, ["sold_on"], new Date().toISOString().slice(0, 10)));
  const [buyer, setBuyer] = useState(textOf(full, ["buyer_name"]));
  const [customerId, setCustomerId] = useState(textOf(full, ["customer_id"]));
  const [note, setNote] = useState(textOf(full, ["note"]));
  const [taxOn, setTaxOn] = useState(num(full, "tax_rate_bp") > 0);
  const [taxPct, setTaxPct] = useState(percentFromBp(num(full, "tax_rate_bp")));
  const [paidStatus, setPaidStatus] = useState(textOf(full, ["paid_status"], "paid"));
  const [paid, setPaid] = useState(centsToDollars(num(full, "paid_cents")));
  const [paidOn, setPaidOn] = useState(textOf(full, ["paid_on"]));
  const [dueOn, setDueOn] = useState(textOf(full, ["due_on"]));
  const [items, setItems] = useState<SaleLine[] | null>(null);
  const [editing, setEditing] = useState<SaleLine | "new" | null>(null);
  const [target, setTarget] = useState(targetFrom(full));
  const [receiptPath, setReceiptPath] = useState(textOf(full, ["receipt_photo_path"]));
  const [includeReceipt, setIncludeReceipt] = useState(false);
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState(false);
  const loaded = useMemo(() => {
    const fromLines = (lines?.rows ?? []).map(saleLineFrom);
    if (fromLines.length || !id) return fromLines;
    if (!textOf(full, ["item_name"]) && num(full, "amount_cents") <= 0) return [];
    return [
      {
        id: crypto.randomUUID(),
        harvestItemId: textOf(full, ["harvest_item_id"]),
        petId: textOf(full, ["pet_id"]),
        itemName: textOf(full, ["item_name"]),
        quantity: num(full, "quantity") || 1,
        unit: textOf(full, ["unit"]),
        unitPriceCents: 0,
        amountCents: num(full, "amount_cents"),
        sortOrder: 0,
        productId: "",
        taxable: true,
      } satisfies SaleLine,
    ];
  }, [lines, id, full]);
  const shown = items ?? loaded;
  const customer = lookups?.customers.find((item) => String(item.id) === customerId);
  const exempt = customer?.tax_exempt === true;
  const rate = taxOn && !exempt ? bpFromPercent(taxPct) : 0;
  const totals = saleTotals(shown, rate);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!canWrite || !lookups) return;
        const placed = placeOf(target, lookups);
        void saveSaleWithLines({
          id: saleId,
          soldOn,
          buyerName: buyer || textOf(customer ?? {}, ["name"]),
          note,
          customerId,
          taxRateBp: rate,
          paidStatus,
          paidCents: dollarsToCents(paid) ?? 0,
          paidOn,
          dueOn,
          currency: textOf(full, ["currency"], "USD"),
          receiptPath,
          includeReceipt,
          lines: shown,
          ...placed,
        }).then((result) => {
          if (result.ok) onSaved("Sale saved.");
          else setMessage(result.message);
        });
      }}
    >
      <TextField label="Date" type="date" value={soldOn} onChange={setSoldOn} />
      <SelectField
        label="Customer"
        value={customerId}
        onChange={(value) => {
          setCustomerId(value);
          const picked = lookups?.customers.find((item) => String(item.id) === value);
          if (picked && !buyer) setBuyer(textOf(picked, ["name"]));
        }}
        options={[{ value: "", label: "No customer" }, ...(lookups?.customers ?? []).map((item) => ({ value: String(item.id), label: textOf(item, ["name"], "Customer") }))]}
      />
      <TextField label="Buyer" value={buyer} onChange={setBuyer} />
      <h3 className="mt-4 text-lg font-bold">Items</h3>
      {shown.map((line) => (
        <button key={line.id} type="button" className="card mb-2 w-full text-left" onClick={() => setEditing(line)}>
          <strong>{line.itemName}</strong>
          <div className="text-sm text-muted">{[trimQty(line.quantity), line.unit, centsToDollars(line.amountCents)].filter(Boolean).join(" · ")}</div>
        </button>
      ))}
      {canWrite ? (
        <button type="button" className="btn alt" onClick={() => setEditing("new")}>
          Add item
        </button>
      ) : null}
      <p>
        Subtotal {centsToDollars(totals.subtotal) || "0.00"} · Tax {centsToDollars(totals.tax) || "0.00"} · Total {centsToDollars(totals.total) || "0.00"}
      </p>
      <label className="mt-3 flex items-center gap-2">
        <input type="checkbox" checked={taxOn} onChange={(event) => setTaxOn(event.target.checked)} disabled={exempt} />
        Charge sales tax
      </label>
      {exempt ? <p className="text-sm text-muted">Tax is added on taxable items. A tax-exempt customer pays no tax.</p> : null}
      {taxOn && !exempt ? <TextField label="Tax %" value={taxPct} onChange={setTaxPct} /> : null}
      <SelectField
        label="Paid"
        value={paidStatus === "unpaid" || paidStatus === "partial" ? paidStatus : "paid"}
        onChange={setPaidStatus}
        options={[
          { value: "paid", label: "Paid" },
          { value: "unpaid", label: "Not paid yet" },
          { value: "partial", label: "Part paid" },
        ]}
      />
      {paidStatus === "partial" ? <TextField label="Amount paid" value={paid} onChange={setPaid} /> : null}
      {paidStatus === "unpaid" || paidStatus === "partial" ? <TextField label="Due date" type="date" value={dueOn} onChange={setDueOn} /> : null}
      {paidStatus !== "unpaid" ? <TextField label="Paid on" type="date" value={paidOn} onChange={setPaidOn} /> : null}
      <MoneyFor value={target} lookups={lookups} onChange={setTarget} />
      <TextField label="Note" value={note} onChange={setNote} />
      <label className="mt-3 block">
        Attachment
        <input className="mt-1 block" type="file" accept="image/jpeg,application/pdf" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void uploadReceipt(file, saleId, true).then((result) => {
            if (!result.ok) setMessage(result.message);
            else {
              setReceiptPath(result.path ?? "");
              setIncludeReceipt(true);
            }
          });
        }} />
      </label>
      <p className="text-sm text-muted">Attach one photo or PDF of the receipt, up to 20 MB. Nothing is read from it.</p>
      {canWrite ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn">
            Save
          </button>
          {id ? (
            <button type="button" className="btn danger" onClick={() => setRemoving(true)}>
              Delete
            </button>
          ) : null}
        </div>
      ) : null}
      {id && canWrite ? (
        <button
          type="button"
          className="btn alt"
          onClick={() => void assignInvoice(id).then((result) => (result.ok ? onSaved("Invoice saved.") : setMessage(result.message)))}
        >
          Make invoice
        </button>
      ) : null}
      {message ? <p>{message}</p> : null}
      {removing && id ? (
        <ConfirmDelete
          title="Delete"
          message="Delete this sale?"
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            void deleteSale(id).then((result) => {
              if (result.ok) onSaved("Sale deleted.");
              else setMessage(result.message);
              setRemoving(false);
            })
          }
        />
      ) : null}
      {editing ? (
        <SaleLineForm
          line={editing === "new" ? emptySaleLine() : editing}
          adding={editing === "new"}
          products={lookups?.products ?? []}
          onClose={() => setEditing(null)}
          onSave={(line) => {
            setItems(editing === "new" ? [...shown, line] : shown.map((item) => (item.id === line.id ? line : item)));
            setEditing(null);
          }}
          onRemove={
            editing === "new"
              ? undefined
              : () => {
                  const line = editing;
                  setItems(shown.filter((item) => item.id !== line.id));
                  setEditing(null);
                }
          }
        />
      ) : null}
    </form>
  );
}

function emptySaleLine(): SaleLine {
  return { id: crypto.randomUUID(), harvestItemId: "", petId: "", itemName: "", quantity: 1, unit: "count", unitPriceCents: 0, amountCents: 0, sortOrder: 0, productId: "", taxable: true };
}

function saleLineFrom(row: Record<string, unknown>): SaleLine {
  return {
    id: String(row.id ?? ""),
    harvestItemId: textOf(row, ["harvest_item_id"]),
    petId: textOf(row, ["pet_id"]),
    itemName: textOf(row, ["item_name"]),
    quantity: num(row, "quantity") || 1,
    unit: textOf(row, ["unit"]),
    unitPriceCents: num(row, "unit_price_cents"),
    amountCents: num(row, "amount_cents"),
    sortOrder: num(row, "sort_order"),
    productId: textOf(row, ["product_id"]),
    taxable: row.taxable !== false,
  };
}

function SaleLineForm({
  line,
  adding,
  products,
  onClose,
  onSave,
  onRemove,
}: {
  line: SaleLine;
  adding: boolean;
  products: Record<string, unknown>[];
  onClose: () => void;
  onSave: (line: SaleLine) => void;
  onRemove?: () => void;
}) {
  const [productId, setProductId] = useState(line.productId);
  const [name, setName] = useState(line.itemName);
  const [qty, setQty] = useState(trimQty(line.quantity));
  const [unit, setUnit] = useState(line.unit || "count");
  const [custom, setCustom] = useState((HARVEST_KNOWN as readonly string[]).includes(line.unit) || !line.unit ? "" : line.unit);
  const [price, setPrice] = useState(centsToDollars(line.unitPriceCents));
  const [total, setTotal] = useState(centsToDollars(line.amountCents));
  const [taxable, setTaxable] = useState(line.taxable);
  const [error, setError] = useState("");
  const choices = unitChoices(line.unit);
  return (
    <FormPopup title={adding ? "Add item" : "Edit item"} onClose={onClose} front>
      <SelectField
        label="Product"
        value={productId}
        onChange={(value) => {
          setProductId(value);
          const product = products.find((item) => String(item.id) === value);
          if (!product) return;
          setName(textOf(product, ["name"]));
          if (textOf(product, ["unit"])) setUnit(textOf(product, ["unit"]));
          if (num(product, "unit_price_cents") > 0) {
            const cents = num(product, "unit_price_cents");
            setPrice(centsToDollars(cents));
            const q = parseQty(qty) || 1;
            setTotal(centsToDollars(Math.round(q * cents)));
          }
          setTaxable(product.taxable !== false);
        }}
        options={[{ value: "", label: "Custom" }, ...products.map((item) => ({ value: String(item.id), label: textOf(item, ["name"], "Product") }))]}
      />
      <TextField label="Item" value={name} onChange={setName} />
      <TextField label="Quantity" value={qty} onChange={(value) => {
        setQty(value);
        const q = parseQty(value);
        const unitCents = dollarsToCents(price);
        if (unitCents != null && q > 0) setTotal(centsToDollars(Math.round(q * unitCents)));
      }} />
      <SelectField label="Unit" value={choices.includes(unit) ? unit : UNIT_CUSTOM} onChange={setUnit} options={choices.map((choice) => ({ value: choice, label: choice === UNIT_CUSTOM ? "Custom" : choice }))} />
      {unit === UNIT_CUSTOM ? <TextField label="Custom" value={custom} onChange={setCustom} /> : null}
      <TextField label="Unit price" value={price} onChange={(value) => {
        setPrice(value);
        const q = parseQty(qty);
        const unitCents = dollarsToCents(value);
        if (unitCents != null && q > 0) setTotal(centsToDollars(Math.round(q * unitCents)));
      }} />
      <TextField label="Line total" value={total} onChange={(value) => {
        setTotal(value);
        const q = parseQty(qty);
        const amt = dollarsToCents(value);
        if (amt != null && q > 0) setPrice(centsToDollars(Math.round(amt / q)));
      }} />
      <label className="mt-3 flex items-center gap-2">
        <input type="checkbox" checked={taxable} onChange={(event) => setTaxable(event.target.checked)} />
        Taxable
      </label>
      <button
        type="button"
        className="btn mt-3"
        onClick={() => {
          if (!name.trim()) {
            setError("Type a product name.");
            return;
          }
          const q = parseQty(qty);
          let unitCents = dollarsToCents(price);
          let amt = dollarsToCents(total);
          if (amt == null) {
            if (unitCents != null && q > 0) amt = Math.round(q * unitCents);
            else {
              setError("Enter an amount.");
              return;
            }
          }
          if (unitCents == null) unitCents = q > 0 ? Math.round(amt / q) : amt;
          onSave({
            ...line,
            productId,
            itemName: name.trim(),
            quantity: q > 0 ? q : 1,
            unit: unit === UNIT_CUSTOM ? normalizeUnit(custom) : normalizeUnitOrEmpty(unit),
            unitPriceCents: unitCents,
            amountCents: amt,
            taxable,
          });
        }}
      >
        Save
      </button>
      {onRemove ? (
        <button type="button" className="btn alt" onClick={onRemove}>
          Remove item
        </button>
      ) : null}
      {error ? <p>{error}</p> : null}
    </FormPopup>
  );
}

type TargetState = { kind: TargetKind; targetId: string; shares: Share[] };

function targetFrom(row: Record<string, unknown>): TargetState {
  const kind = clipKind(textOf(row, ["target_kind"], "place"));
  const shares = readShares(row.pet_shares);
  if (kind === "pets" || (!textOf(row, ["target_kind"]) && textOf(row, ["pet_id"]) && shares.length === 0)) {
    const petId = textOf(row, ["pet_id"]);
    return { kind: "pets", targetId: "", shares: shares.length ? shares : petId ? [{ petId, weight: 1 }] : [] };
  }
  return { kind, targetId: textOf(row, ["target_id"]) || textOf(row, ["location_id"]), shares };
}

function placeOf(target: TargetState, lookups: Lookups): { kind: TargetKind; targetId: string; shares: Share[]; locationId: string; areaId: string; petId: string } {
  if (target.kind === "place") return { ...target, locationId: target.targetId, areaId: "", petId: "" };
  if (target.kind === "area") {
    const area = lookups.areas.find((item) => item.id === target.targetId);
    return { ...target, locationId: area?.locationId ?? "", areaId: target.targetId, petId: "" };
  }
  if (target.kind === "pets") {
    const first = lookups.pets.find((pet) => pet.id === target.shares[0]?.petId);
    return { ...target, locationId: first?.locationId ?? "", areaId: "", petId: target.shares.length === 1 ? target.shares[0].petId : "" };
  }
  if (target.kind === "planting") {
    const planting = lookups.plantings.find((item) => item.id === target.targetId);
    const area = lookups.areas.find((item) => item.id === planting?.areaId);
    return { ...target, locationId: area?.locationId ?? "", areaId: planting?.areaId ?? "", petId: "" };
  }
  return { ...target, locationId: "", areaId: "", petId: "" };
}

function MoneyFor({ value, lookups, onChange }: { value: TargetState; lookups?: Lookups; onChange: (value: TargetState) => void }) {
  const options = [
    { value: "place:", label: "Places" },
    ...(lookups?.places ?? []).map((place) => ({ value: `place:${place.id}`, label: place.name })),
    ...(lookups?.areas ?? []).map((area) => ({ value: `area:${area.id}`, label: area.name })),
    ...(lookups?.groups ?? []).map((group) => ({ value: `group:${group.id}`, label: group.name })),
    { value: "pets:", label: "Pets" },
    ...(lookups?.plantings ?? []).map((row) => ({ value: `planting:${row.id}`, label: row.name })),
    ...(lookups?.plantTypes ?? []).map((row) => ({ value: `plant_type:${row.id}`, label: row.name })),
    ...(lookups?.seedLots ?? []).map((row) => ({ value: `seed_lot:${row.id}`, label: row.name })),
  ];
  const current = value.kind === "pets" ? "pets:" : `${value.kind}:${value.targetId}`;
  return (
    <div className="mt-3">
      <SelectField
        label="Linked to"
        value={options.some((option) => option.value === current) ? current : "place:"}
        onChange={(picked) => {
          const [kind, id] = picked.split(":");
          const next = clipKind(kind);
          onChange(next === "pets" ? { kind: "pets", targetId: "", shares: value.shares } : { kind: next, targetId: id ?? "", shares: [] });
        }}
        options={options}
      />
      {value.kind === "pets" ? (
        <div className="mt-2">
          {(lookups?.pets ?? []).map((pet) => {
            const share = value.shares.find((item) => item.petId === pet.id);
            return (
              <label key={pet.id} className="mt-1 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(share)}
                  onChange={(event) => {
                    const shares = event.target.checked
                      ? [...value.shares, { petId: pet.id, weight: 1 }]
                      : value.shares.filter((item) => item.petId !== pet.id);
                    onChange({ ...value, shares });
                  }}
                />
                {pet.name}
                {share && value.shares.length > 1 ? (
                  <input
                    className="mff-input w-16"
                    value={String(share.weight)}
                    onChange={(event) => {
                      const weight = Number(event.target.value);
                      onChange({
                        ...value,
                        shares: value.shares.map((item) => (item.petId === pet.id ? { ...item, weight: Number.isFinite(weight) ? weight : 1 } : item)),
                      });
                    }}
                  />
                ) : null}
              </label>
            );
          })}
          {value.shares.length > 1 ? <p className="text-sm text-muted">With two or more pets, the amount is split by each pet's share weight (1 to 99).</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function categoryOptions(cats: CategoryRow[], current: string): { value: string; label: string }[] {
  if (cats.length === 0) {
    return LEGACY_CATEGORIES.map((code) => ({
      value: code,
      label: BUILTIN_CATEGORIES.find((row) => row.code === code)?.name ?? code,
    }));
  }
  const options = cats.map((cat) => ({ value: cat.id, label: cat.name }));
  if (current && !options.some((option) => option.value === current)) options.unshift({ value: current, label: current });
  return options;
}
