"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadExpenses, loadSales, money, textOf } from "@/lib/farm-records";
import {
  COST_CATEGORIES,
  MONEY_PERIODS,
  MONEY_SCOPES,
  MONEY_SHOW,
  inMoneyPeriod,
  matchesScope,
  refundCents,
  moneyPeriodStart,
  moneyWriteAllowed,
  saleUnpaid,
  type MoneyScope,
  type MoneyShow,
} from "@/lib/money";
import { type HarvestPeriod } from "@/lib/harvest";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { readPreview } from "@/lib/preview";
import { loadKeysMine, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { setActingKey } from "@/lib/supabase";
import { deleteExpense, deleteSale, recordSalePayment, refundSale, saveExpense, saveSale } from "@/lib/writes";

export function MoneyScreen() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const now = useMemo(() => new Date(), []);
  const client = useQueryClient();
  const canWrite = useMoneyWrite();
  const expenses = useQuery({ queryKey: ["expenses"], queryFn: loadExpenses });
  const sales = useQuery({ queryKey: ["sales"], queryFn: loadSales });
  const [period, setPeriod] = useState<HarvestPeriod>("month");
  const [scope, setScope] = useState<MoneyScope>("all");
  const [show, setShow] = useState<MoneyShow>("all");
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [adding, setAdding] = useState<"cost" | "sale" | null>(null);
  const [openCost, setOpenCost] = useState("");
  const [openSale, setOpenSale] = useState("");
  const [editSale, setEditSale] = useState<Record<string, unknown> | null>(null);
  const [message, setMessage] = useState("");
  const start = moneyPeriodStart(now, period, zone);
  const costRows = (expenses.data?.rows ?? []).filter(
    (row) => inMoneyPeriod(textOf(row, ["spent_on"]), start, zone) && matchesScope(textOf(row, ["scope"], "farm"), scope),
  );
  const saleRows = (sales.data?.rows ?? []).filter((row) => {
    if (!inMoneyPeriod(textOf(row, ["sold_on"]), start, zone)) return false;
    if (unpaidOnly && !saleUnpaid(textOf(row, ["paid_status"]))) return false;
    return true;
  });
  const spent = costRows.reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0);
  const sold = saleRows.reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0);
  const costOpen = costRows.find((row) => String(row.id) === openCost);
  const saleOpen = saleRows.find((row) => String(row.id) === openSale);

  function saved(text: string) {
    setMessage(text);
    void client.invalidateQueries({ queryKey: ["expenses"] });
    void client.invalidateQueries({ queryKey: ["sales"] });
    void client.invalidateQueries({ queryKey: ["dashboard"] });
  }

  return (
    <div data-screen="money">
      <h1 className="mt-0 text-3xl font-bold">Money</h1>
      <QueryState query={expenses} label="money" />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField
          label="Period"
          value={period}
          onChange={(value) => setPeriod((MONEY_PERIODS.some((row) => row.value === value) ? value : "month") as HarvestPeriod)}
          options={MONEY_PERIODS}
        />
        <SelectField
          label="Scope"
          value={scope}
          onChange={(value) => setScope((["all", "farm", "personal", "mixed"].includes(value) ? value : "all") as MoneyScope)}
          options={MONEY_SCOPES}
        />
        <SelectField
          label="Show"
          value={show}
          onChange={(value) => setShow((["all", "costs", "sales"].includes(value) ? value : "all") as MoneyShow)}
          options={MONEY_SHOW}
        />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={unpaidOnly} onChange={(event) => setUnpaidOnly(event.target.checked)} />
          Unpaid
        </label>
      </div>
      <div className="card mb-4">
        <div className="mff-bar-row">
          <span>Spent</span>
          <span>{money(spent)}</span>
        </div>
        <div className="mff-bar-row">
          <span>Sales</span>
          <span>{money(sold)}</span>
        </div>
        <div className="mff-rule" />
        <div className="mff-bar-row mff-net">
          <span>Net</span>
          <span>{money(sold - spent)}</span>
        </div>
      </div>
      {canWrite ? (
        <p>
          <button type="button" className="btn" onClick={() => setAdding("cost")}>
            Add a cost
          </button>
          <button type="button" className="btn alt ml-2" onClick={() => setAdding("sale")}>
            Add a sale
          </button>
        </p>
      ) : null}
      {show !== "sales" ? (
        <>
          <h2 className="serif text-2xl">Costs</h2>
          {costRows.map((row) => (
            <button key={String(row.id)} type="button" className="card mb-2 w-full text-left" onClick={() => setOpenCost(String(row.id))}>
              <strong>
                {textOf(row, ["note", "vendor"], "Cost")} · {money(row.amount_cents)}
              </strong>
              <div className="text-sm text-muted">{[textOf(row, ["spent_on"]), textOf(row, ["category"]), textOf(row, ["scope"])].filter(Boolean).join(" · ")}</div>
            </button>
          ))}
        </>
      ) : null}
      {show !== "costs" ? (
        <>
          <h2 className="serif text-2xl">Sales</h2>
          {saleRows.map((row) => (
            <button key={String(row.id)} type="button" className="card mb-2 w-full text-left" onClick={() => setOpenSale(String(row.id))}>
              <strong>
                {textOf(row, ["item_name", "note"], "Sale")} · {money(row.amount_cents)}
              </strong>
              <div className="text-sm text-muted">{[textOf(row, ["sold_on"]), textOf(row, ["paid_status"]), textOf(row, ["buyer_name"])].filter(Boolean).join(" · ")}</div>
            </button>
          ))}
        </>
      ) : null}
      {expenses.data?.error ? <p className="card">{expenses.data.error}</p> : null}
      {sales.data?.error ? <p className="card">{sales.data.error}</p> : null}
      {message ? <p>{message}</p> : null}
      {adding === "cost" && canWrite ? (
        <CostForm
          onClose={() => setAdding(null)}
          onSaved={(text) => {
            setAdding(null);
            saved(text);
          }}
        />
      ) : null}
      {adding === "sale" && canWrite ? (
        <SaleForm
          onClose={() => setAdding(null)}
          onSaved={(text) => {
            setAdding(null);
            saved(text);
          }}
        />
      ) : null}
      {costOpen ? (
        <CostForm
          initial={costOpen}
          canWrite={canWrite}
          onClose={() => setOpenCost("")}
          onSaved={(text) => {
            setOpenCost("");
            saved(text);
          }}
        />
      ) : null}
      {saleOpen ? (
        <SaleDetail
          row={saleOpen}
          canWrite={canWrite}
          onClose={() => setOpenSale("")}
          onEdit={() => {
            setEditSale(saleOpen);
            setOpenSale("");
          }}
          onSaved={(text) => {
            setOpenSale("");
            saved(text);
          }}
        />
      ) : null}
      {editSale ? (
        <SaleForm
          initial={editSale}
          onClose={() => setEditSale(null)}
          onSaved={(text) => {
            setEditSale(null);
            saved(text);
          }}
        />
      ) : null}
    </div>
  );
}

function useMoneyWrite(): boolean {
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
  return moneyWriteAllowed({
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key: keys.data ? byContract(keys.data, contractId) : null,
  });
}

function CostForm({
  initial,
  canWrite = true,
  onClose,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  canWrite?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [spentOn, setSpentOn] = useState(textOf(initial ?? {}, ["spent_on"], new Date().toISOString().slice(0, 10)));
  const [dollars, setDollars] = useState(initial?.amount_cents != null ? String(Number(initial.amount_cents) / 100) : "");
  const [note, setNote] = useState(textOf(initial ?? {}, ["note"]));
  const [category, setCategory] = useState(textOf(initial ?? {}, ["category"], "other"));
  const [vendor, setVendor] = useState(textOf(initial ?? {}, ["vendor"]));
  const [scope, setScope] = useState(textOf(initial ?? {}, ["scope"], "farm"));
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState(false);
  return (
    <FormPopup title={initial ? "Edit cost" : "Add a cost"} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveExpense({
            id: initial ? String(initial.id) : undefined,
            spentOn,
            amountCents: Math.round(Number(dollars) * 100),
            note,
            category,
            vendor,
            scope,
          }).then((result) => {
            if (result.ok) onSaved("Cost saved.");
            else setMessage(result.message);
          });
        }}
      >
        <label className="mt-3 block">
          Date
          <input type="date" value={spentOn} onChange={(event) => setSpentOn(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Dollars
          <input value={dollars} onChange={(event) => setDollars(event.target.value)} className="mff-input" />
        </label>
        <SelectField label="Category" value={category} onChange={setCategory} options={COST_CATEGORIES} />
        <SelectField label="Scope" value={scope} onChange={setScope} options={MONEY_SCOPES.filter((row) => row.value !== "all")} />
        <label className="mt-3 block">
          Vendor
          <input value={vendor} onChange={(event) => setVendor(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Note
          <input value={note} onChange={(event) => setNote(event.target.value)} className="mff-input" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn">
            Save cost
          </button>
          {canWrite && initial?.id ? (
            <button type="button" className="btn danger" onClick={() => setRemoving(true)}>
              Delete
            </button>
          ) : null}
        </div>
        {message ? <p>{message}</p> : null}
      </form>
      {removing && initial?.id ? (
        <FormPopup title="Delete" front onClose={() => setRemoving(false)}>
          <p>Delete this cost?</p>
          <button
            type="button"
            className="btn mt-3"
            onClick={() =>
              void deleteExpense(String(initial.id)).then((result) => {
                if (result.ok) onSaved("Cost deleted.");
                else setMessage(result.message);
                setRemoving(false);
              })
            }
          >
            Delete
          </button>
        </FormPopup>
      ) : null}
    </FormPopup>
  );
}

function SaleForm({
  initial,
  onClose,
  onSaved,
}: {
  initial?: Record<string, unknown>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [soldOn, setSoldOn] = useState(textOf(initial ?? {}, ["sold_on"], new Date().toISOString().slice(0, 10)));
  const [item, setItem] = useState(textOf(initial ?? {}, ["item_name"]));
  const [dollars, setDollars] = useState(initial?.amount_cents != null ? String(Number(initial.amount_cents) / 100) : "");
  const [buyer, setBuyer] = useState(textOf(initial ?? {}, ["buyer_name"]));
  const [note, setNote] = useState(textOf(initial ?? {}, ["note"]));
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState(false);
  return (
    <FormPopup title={initial ? "Edit sale" : "Add a sale"} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveSale({
            id: initial ? String(initial.id) : undefined,
            soldOn,
            itemName: item,
            amountCents: Math.round(Number(dollars) * 100),
            buyerName: buyer,
            note,
          }).then((result) => {
            if (result.ok) onSaved("Sale saved.");
            else setMessage(result.message);
          });
        }}
      >
        <label className="mt-3 block">
          Date
          <input type="date" value={soldOn} onChange={(event) => setSoldOn(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Item
          <input value={item} onChange={(event) => setItem(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Dollars
          <input value={dollars} onChange={(event) => setDollars(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Buyer
          <input value={buyer} onChange={(event) => setBuyer(event.target.value)} className="mff-input" />
        </label>
        <label className="mt-3 block">
          Note
          <input value={note} onChange={(event) => setNote(event.target.value)} className="mff-input" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn">
            Save sale
          </button>
          {initial?.id ? (
            <button type="button" className="btn danger" onClick={() => setRemoving(true)}>
              Delete
            </button>
          ) : null}
        </div>
        {message ? <p>{message}</p> : null}
      </form>
      {removing && initial?.id ? (
        <FormPopup title="Delete" front onClose={() => setRemoving(false)}>
          <p>Delete this sale?</p>
          <button
            type="button"
            className="btn mt-3"
            onClick={() =>
              void deleteSale(String(initial.id)).then((result) => {
                if (result.ok) onSaved("Sale deleted.");
                else setMessage(result.message);
                setRemoving(false);
              })
            }
          >
            Delete
          </button>
        </FormPopup>
      ) : null}
    </FormPopup>
  );
}

function SaleDetail({
  row,
  canWrite,
  onClose,
  onEdit,
  onSaved,
}: {
  row: Record<string, unknown>;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSaved: (message: string) => void;
}) {
  const cap = Number(row.amount_cents ?? 0);
  const [pay, setPay] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [amount, setAmount] = useState(String(cap / 100));
  const [refundAmount, setRefundAmount] = useState(String(cap / 100));
  const [reason, setReason] = useState("");
  const [refundNote, setRefundNote] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title={textOf(row, ["item_name"], "Sale")} onClose={onClose}>
      <p>{money(row.amount_cents)}</p>
      <p className="text-sm text-muted">{[textOf(row, ["sold_on"]), textOf(row, ["paid_status"]), textOf(row, ["invoice_no"])].filter(Boolean).join(" · ")}</p>
      {canWrite ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="btn" onClick={() => setPay(true)}>
            Record payment
          </button>
          <button type="button" className="btn alt" onClick={() => setRefunding(true)}>
            Refund
          </button>
          <button type="button" className="btn danger" onClick={() => setRemoving(true)}>
            Delete
          </button>
        </div>
      ) : null}
      {pay ? (
        <FormPopup title="Record payment" front onClose={() => setPay(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void recordSalePayment(String(row.id), Math.round(Number(amount) * 100), new Date().toISOString().slice(0, 10)).then((result) => {
                if (result.ok) onSaved("Payment recorded.");
                else setMessage(result.message);
              });
            }}
          >
            <label className="mt-3 block">
              Dollars
              <input value={amount} onChange={(event) => setAmount(event.target.value)} className="mff-input" />
            </label>
            <button type="submit" className="btn mt-3">
              Save
            </button>
          </form>
        </FormPopup>
      ) : null}
      {refunding ? (
        <FormPopup title="Refund" front onClose={() => setRefunding(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const cents = refundCents(refundAmount, cap);
              if (cents == null) {
                setRefundNote("Enter an amount.");
                return;
              }
              void refundSale(String(row.id), cents, reason).then((result) => {
                if (result.ok) onSaved("Refunded.");
                else setMessage(result.message);
              });
            }}
          >
            <label className="mt-3 block">
              Amount
              <input value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} className="mff-input" inputMode="decimal" />
            </label>
            <label className="mt-3 block">
              Reason
              <input value={reason} onChange={(event) => setReason(event.target.value)} className="mff-input" />
            </label>
            <button type="submit" className="btn mt-3">
              Refund
            </button>
            {refundNote ? <p>{refundNote}</p> : null}
          </form>
        </FormPopup>
      ) : null}
      {removing ? (
        <FormPopup title="Delete" front onClose={() => setRemoving(false)}>
          <p>Delete this sale?</p>
          <button
            type="button"
            className="btn mt-3"
            onClick={() =>
              void deleteSale(String(row.id)).then((result) => {
                if (result.ok) onSaved("Sale deleted.");
                else setMessage(result.message);
                setRemoving(false);
              })
            }
          >
            Delete
          </button>
        </FormPopup>
      ) : null}
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}
