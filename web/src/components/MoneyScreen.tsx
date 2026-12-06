"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FormPopup } from "@/components/FormPopup";
import { MoneyTools } from "@/components/MoneyCatalogs";
import { MoneyCostForm, MoneySaleForm } from "@/components/MoneyForms";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { Switch } from "@/components/Switch";
import { TextField } from "@/components/TextField";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadExpenses, loadSales, money, textOf } from "@/lib/farm-records";
import { REFUND_ITEM, REFUND_ONE_ITEM, REFUND_REMOVE, REFUND_WHOLE } from "@/lib/delete-copy";
import { MONEY_MARK_UNPAID, MONEY_PAID_AMOUNT, MONEY_REFUND_REASON } from "@/lib/settings-copy";
import {
  MONEY_PERIODS,
  MONEY_SCOPES,
  MONEY_SHOW,
  inMoneyPeriod,
  matchesScope,
  refundCap,
  refundCents,
  moneyPeriodStart,
  moneyWriteAllowed,
  saleUnpaid,
  type MoneyScope,
  type MoneyShow,
} from "@/lib/money";
import { loadRefundRows, loadSaleLines } from "@/lib/money-reads";
import { type HarvestPeriod } from "@/lib/harvest";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { readPreview } from "@/lib/preview";
import { loadKeysMine, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { setActingKey } from "@/lib/supabase";
import { postDueIfNeededQuiet } from "@/lib/recurring-post";
import { deleteSale, deleteSaleRefund, markSaleUnpaid, recordSalePayment, refundSale, saveSaleTrace } from "@/lib/writes";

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

  useEffect(() => {
    void postDueIfNeededQuiet().then((result) => {
      if (result !== "posted") return;
      void client.invalidateQueries({ queryKey: ["expenses"] });
      void client.invalidateQueries({ queryKey: ["recurring-costs"] });
    });
  }, [client]);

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
        <Switch label="Unpaid" checked={unpaidOnly} onChange={setUnpaidOnly} />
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
      <MoneyTools
        canWrite={canWrite}
        costIds={costRows.map((row) => String(row.id))}
        saleIds={saleRows.map((row) => String(row.id))}
        onChanged={saved}
      />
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
  return <MoneyCostForm initial={initial} canWrite={canWrite} onClose={onClose} onSaved={onSaved} />;
}

function SaleForm({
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
  return <MoneySaleForm initial={initial} canWrite={canWrite} onClose={onClose} onSaved={onSaved} />;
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
  const saleId = String(row.id);
  const client = useQueryClient();
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const ownerId = me.data ?? "";
  const lines = useQuery({
    queryKey: ["sale-lines", ownerId, saleId],
    queryFn: () => loadSaleLines(ownerId, [saleId]),
    enabled: Boolean(ownerId),
  });
  const refundRows = useQuery({
    queryKey: ["sale-refunds", ownerId],
    queryFn: () => loadRefundRows(ownerId),
    enabled: Boolean(ownerId),
  });
  const saleLines = (lines.data?.rows ?? []).filter((line) => String(line.sale_id ?? "") === saleId);
  const saleRefunds = refundsForSale(refundRows.data?.rows ?? [], saleId);
  const refunded = saleRefunds.reduce((sum, refund) => sum + Number(refund.amount_cents ?? 0), 0);
  const cap = refundCap(Number(row.amount_cents ?? 0), refunded);
  const [pay, setPay] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [dropRefund, setDropRefund] = useState("");
  const [lineId, setLineId] = useState("");
  const [unpaid, setUnpaid] = useState(false);
  const [dueOn, setDueOn] = useState("");
  const [traceOpen, setTraceOpen] = useState(false);
  const [lot, setLot] = useState("");
  const [slaughtered, setSlaughtered] = useState("");
  const [processor, setProcessor] = useState("");
  const [packaged, setPackaged] = useState("");
  const [traceNote, setTraceNote] = useState("");
  const [traceLine, setTraceLine] = useState("");
  const [amount, setAmount] = useState(String(Number(row.amount_cents ?? 0) / 100));
  const [refundAmount, setRefundAmount] = useState(String(cap / 100));
  const [reason, setReason] = useState("");
  const [refundNote, setRefundNote] = useState("");
  const [message, setMessage] = useState("");
  const lineOptions = saleLines.map((line) => ({
    value: String(line.id),
    label: textOf(line, ["item_name"], REFUND_ITEM),
  }));
  const dropping = saleRefunds.find((refund) => String(refund.id) === dropRefund);
  const paid = textOf(row, ["paid_status"]).toLowerCase() === "paid" || Number(row.paid_cents ?? 0) > 0;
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
          {paid ? (
            <button type="button" className="btn alt" onClick={() => setUnpaid(true)}>
              {MONEY_MARK_UNPAID}
            </button>
          ) : null}
          <button type="button" className="btn alt" onClick={() => setTraceOpen(true)}>
            Trace
          </button>
          <button
            type="button"
            className="btn alt"
            onClick={() => {
              setRefundAmount(cap > 0 ? String(cap / 100) : "");
              setLineId("");
              setRefundNote("");
              setRefunding(true);
            }}
          >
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
            <TextField label="Dollars" value={amount} onChange={setAmount} />
            <button type="submit" className="btn mt-3">
              Save
            </button>
          </form>
        </FormPopup>
      ) : null}
      {canWrite && saleRefunds.length ? (
        <div className="mt-3">
          <h3 className="text-lg">Refunds</h3>
          {saleRefunds.map((refund) => (
            <div key={String(refund.id)} className="mt-2">
              <p className="m-0">{refundLine(refund)}</p>
              {canWrite ? (
                <button type="button" className="btn danger mt-2" onClick={() => setDropRefund(String(refund.id))}>
                  {REFUND_REMOVE}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {unpaid ? (
        <FormPopup title={MONEY_MARK_UNPAID} front onClose={() => setUnpaid(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void markSaleUnpaid(saleId, dueOn).then((result) => {
                if (result.ok) onSaved("Marked unpaid.");
                else setMessage(result.message);
              });
            }}
          >
            <TextField label="Due" type="date" value={dueOn} onChange={setDueOn} />
            <button type="submit" className="btn mt-3">Save</button>
          </form>
        </FormPopup>
      ) : null}
      {traceOpen ? (
        <FormPopup title="Trace" front onClose={() => setTraceOpen(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void saveSaleTrace(saleId, {
                sale_line_id: traceLine,
                lot_code: lot,
                slaughtered_on: slaughtered,
                processor,
                packaged_on: packaged,
                note: traceNote,
              }).then((result) => {
                if (result.ok) onSaved("Trace saved.");
                else setMessage(result.message);
              });
            }}
          >
            <SelectField
              label={REFUND_ITEM}
              value={traceLine}
              onChange={setTraceLine}
              options={[{ value: "", label: "Whole sale" }, ...lineOptions]}
            />
            <TextField label="Lot" value={lot} onChange={setLot} />
            <TextField label="Slaughtered" type="date" value={slaughtered} onChange={setSlaughtered} />
            <TextField label="Processor" value={processor} onChange={setProcessor} />
            <TextField label="Packaged" type="date" value={packaged} onChange={setPackaged} />
            <TextField label="Note" value={traceNote} onChange={setTraceNote} />
            <button type="submit" className="btn mt-3">Save</button>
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
              void refundSale(saleId, cents, reason, lineId).then((result) => {
                if (result.ok) onSaved("Refunded.");
                else setMessage(result.message);
              });
            }}
          >
            <SelectField
              label={REFUND_ONE_ITEM}
              value={lineId}
              onChange={setLineId}
              options={[{ value: "", label: REFUND_WHOLE }, ...lineOptions]}
            />
            <TextField label={MONEY_PAID_AMOUNT} value={refundAmount} onChange={setRefundAmount} />
            <TextField label={MONEY_REFUND_REASON} value={reason} onChange={setReason} />
            <button type="submit" className="btn mt-3">
              Save
            </button>
            {refundNote ? <p>{refundNote}</p> : null}
          </form>
        </FormPopup>
      ) : null}
      {dropping ? (
        <ConfirmDelete
          title={REFUND_REMOVE}
          message={refundLine(dropping)}
          action={REFUND_REMOVE}
          onClose={() => setDropRefund("")}
          onConfirm={() => {
            const id = dropRefund;
            setDropRefund("");
            void deleteSaleRefund(id).then((result) => {
              if (result.ok) {
                void client.invalidateQueries({ queryKey: ["sale-refunds"] });
                void client.invalidateQueries({ queryKey: ["sales"] });
              } else setMessage(result.message);
            });
          }}
        />
      ) : null}
      {removing ? (
        <ConfirmDelete
          title="Delete"
          message="Delete this sale?"
          onClose={() => setRemoving(false)}
          onConfirm={() =>
            void deleteSale(String(row.id)).then((result) => {
              if (result.ok) onSaved("Sale deleted.");
              else setMessage(result.message);
              setRemoving(false);
            })
          }
        />
      ) : null}
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}

/** CloudMoney.refunds: refunded_on descending, then id ascending, for this sale. */
function refundsForSale(rows: Record<string, unknown>[], saleId: string): Record<string, unknown>[] {
  return rows
    .filter((row) => String(row.sale_id ?? "") === saleId)
    .sort((a, b) => {
      const byDay = String(b.refunded_on ?? "").localeCompare(String(a.refunded_on ?? ""));
      if (byDay) return byDay;
      return String(a.id ?? "").localeCompare(String(b.id ?? ""));
    });
}

/** SaleEditFragment.paintRefunds: date, amount, then the reason when there is one. */
function refundLine(row: Record<string, unknown>): string {
  const when = textOf(row, ["refunded_on"]);
  const amount = money(row.amount_cents);
  const reason = textOf(row, ["reason"]);
  return [when, amount, reason].filter(Boolean).join("  ");
}
