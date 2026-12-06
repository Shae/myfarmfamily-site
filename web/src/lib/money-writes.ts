/**
 * Money writes. RPCs match CloudMoney.kt. Catalog upserts match MoneyCustomer /
 * MoneyProduct / MoneyCategory toJson. No service role.
 */
import { readPreview } from "./preview";
import { getSupabase } from "./supabase";
import {
  categoryWrite,
  costPayload,
  customerWrite,
  isUuid,
  productWrite,
  receiptPath,
  recurringWrite,
  salePayload,
  type CategoryRow,
  type CostDraft,
  type SaleDraft,
  type Share,
  type TargetKind,
} from "./money-parity";

export type WriteResult = { ok: true; id?: string } | { ok: false; message: string };

function blocked(): WriteResult | null {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  return null;
}

function failed(error: { message?: string } | null, fallback: string): WriteResult {
  const text = error?.message ?? "";
  if (/42501|permission|policy/i.test(text)) return { ok: false, message: "Your account can't change that." };
  return { ok: false, message: text || fallback };
}

async function userId(): Promise<string> {
  const session = await getSupabase().auth.getUser();
  return session.data.user?.id ?? "";
}

/** money_ledger_owner() — family head, or the signed-in user. Categories require this owner_id. */
async function ledgerOwner(): Promise<string> {
  const { data, error } = await getSupabase().rpc("money_ledger_owner");
  if (error || data == null || data === "") return "";
  return String(data);
}

export async function saveCostWithLines(draft: CostDraft, categories: CategoryRow[]): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!draft.spentOn) return { ok: false, message: "A cost needs a date." };
  if (draft.lines.length === 0 && draft.amountCents < 0) return { ok: false, message: "Enter an amount." };
  if (draft.lines.some((line) => !line.description.trim())) return { ok: false, message: "Type a product name." };
  const body = costPayload(draft, categories);
  const { error } = await getSupabase().rpc("save_cost_with_lines", body);
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  return { ok: true, id: draft.id };
}

export async function saveSaleWithLines(draft: SaleDraft): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!draft.soldOn) return { ok: false, message: "A sale needs a date." };
  if (draft.lines.length === 0 || draft.lines.some((line) => !line.itemName.trim())) {
    return { ok: false, message: "Add at least one item." };
  }
  const body = salePayload(draft);
  const { data, error } = await getSupabase().rpc("save_sale_with_lines", body);
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  const id = data && typeof data === "object" && data !== null && "id" in data ? String((data as { id: unknown }).id) : draft.id;
  return { ok: true, id };
}

export async function assignInvoice(saleId: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("sale_assign_invoice", { p_sale_id: saleId });
  if (error) return failed(error, "Couldn't make an invoice.");
  return { ok: true, id: saleId };
}

export async function saveCustomer(input: {
  id?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  note: string;
  taxExempt: boolean;
  contactId?: string;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const name = input.name.trim();
  if (!name) return { ok: false, message: "Type a product name." };
  const id = input.id || crypto.randomUUID();
  const row = customerWrite({ ...input, id, name, contactId: input.contactId ?? "" });
  const { error } = await getSupabase().from("money_customers").upsert(row);
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  return { ok: true, id };
}

export async function deleteCustomer(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().from("money_customers").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return failed(error, "Couldn't delete that customer.");
  return { ok: true };
}

export async function saveProduct(input: {
  id?: string;
  name: string;
  unit: string;
  unitPriceCents: number;
  harvestItemId: string;
  meat: boolean;
  taxable: boolean;
  sortOrder: number;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.name.trim()) return { ok: false, message: "Type a product name." };
  const id = input.id || crypto.randomUUID();
  const row = productWrite({ ...input, id });
  const { error } = await getSupabase().from("money_products").upsert(row);
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  return { ok: true, id };
}

export async function deleteProduct(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().from("money_products").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return failed(error, "Couldn't delete that product.");
  return { ok: true };
}

export async function saveCategory(input: { id?: string; name: string; code: string; qbAccount: string; sortOrder: number; archived: boolean }): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.name.trim()) return { ok: false, message: "Type a product name." };
  const ownerId = await ledgerOwner();
  if (!ownerId) return { ok: false, message: "Your account can't change that." };
  const id = input.id || crypto.randomUUID();
  const row = categoryWrite({ ...input, id, ownerId });
  const { error } = await getSupabase().from("money_categories").upsert(row);
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  return { ok: true, id };
}

export async function saveRecurring(input: {
  id?: string;
  title: string;
  vendor: string;
  amountCents: number;
  categoryId: string;
  scope: string;
  locationId: string;
  areaId: string;
  petId: string;
  kind: TargetKind;
  targetId: string;
  shares: Share[];
  cadence: string;
  startOn: string;
  nextDueOn: string;
  endOn: string;
  active: boolean;
}): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  if (!input.title.trim()) return { ok: false, message: "Type a product name." };
  if (input.amountCents <= 0) return { ok: false, message: "Enter an amount." };
  if (!input.startOn) return { ok: false, message: "A cost needs a date." };
  const id = input.id || crypto.randomUUID();
  const row = recurringWrite({ ...input, id });
  const { error } = await getSupabase().rpc("save_recurring_cost", { p_row: row });
  if (error) return failed(error, "Couldn't save. Check your connection and try again.");
  return { ok: true, id };
}

export async function deleteRecurring(id: string): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("delete_recurring_cost", { p_id: id });
  if (error) return failed(error, "Couldn't delete that cost.");
  return { ok: true };
}

/** CloudMoney.postDueRecurring. The app posts costs that are due while Money is open. */
export async function postDueRecurring(): Promise<WriteResult> {
  const stop = blocked();
  if (stop) return stop;
  const { error } = await getSupabase().rpc("post_due_recurring_costs", {});
  if (error) return failed(error, "Couldn't add the costs that are due.");
  return { ok: true };
}

const MAX_RECEIPT = 20 * 1024 * 1024;

export async function uploadReceipt(file: File, rowId: string, sale: boolean): Promise<WriteResult & { path?: string }> {
  const stop = blocked();
  if (stop) return stop;
  if (!isUuid(rowId)) return { ok: false, message: "Save isn't ready yet." };
  if (file.size > MAX_RECEIPT) return { ok: false, message: "That file is too big. Attach one under 20 MB." };
  const pdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const jpeg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
  if (!pdf && !jpeg) return { ok: false, message: "Use a photo or a PDF." };
  const me = await userId();
  if (!me) return { ok: false, message: "Sign in to keep costs and sales." };
  const path = receiptPath(me, rowId, pdf ? "pdf" : "jpg", sale);
  const { error } = await getSupabase().storage.from("pet-photos").upload(path, file, {
    contentType: pdf ? "application/pdf" : "image/jpeg",
    upsert: true,
  });
  if (error) return failed(error, "Couldn't attach that file.");
  return { ok: true, path };
}
