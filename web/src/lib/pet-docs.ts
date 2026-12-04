/**
 * Documents go through the pet-docs function, the same call the phone makes.
 * The browser sends the signed-in session and the anon key. The function
 * signs the upload URL on the server. This file never holds a service key.
 */

import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./site";

export const DOC_TYPES = [
  "vet_record",
  "registration",
  "health_cert",
  "coggins",
  "receipt",
  "insurance",
  "other",
] as const;

export const DOC_MIMES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

const MAX_BYTES = 22_020_096;

export type DocType = (typeof DOC_TYPES)[number];

export type DocResult = { ok: true; url?: string } | { ok: false; message: string };

type CreateBody = {
  action: "create";
  pet_id: string;
  name: string;
  doc_type: DocType;
  mime_type: string;
  size_bytes: number;
  page_count: number;
  is_private: boolean;
  with_thumb: boolean;
};

export function createDocBody(input: {
  petId: string;
  name: string;
  docType: string;
  mime: string;
  size: number;
}): CreateBody | { error: string } {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 120) return { error: "Name the document in 120 characters or fewer." };
  if (!DOC_TYPES.includes(input.docType as DocType)) return { error: "Choose a document type." };
  if (!DOC_MIMES.includes(input.mime as (typeof DOC_MIMES)[number])) {
    return { error: "Use a PDF, JPEG, PNG, or WebP." };
  }
  if (input.size < 1 || input.size > MAX_BYTES) return { error: "That file is empty or larger than 21 MB." };
  return {
    action: "create",
    pet_id: input.petId,
    name,
    doc_type: input.docType as DocType,
    mime_type: input.mime,
    size_bytes: input.size,
    page_count: 1,
    is_private: false,
    with_thumb: false,
  };
}

export async function uploadPetDocument(
  petId: string,
  file: File,
  name: string,
  docType: string,
  preview: boolean,
): Promise<DocResult> {
  if (preview) return { ok: false, message: "This preview does not save a document." };
  const body = createDocBody({ petId, name: name || file.name, docType, mime: file.type, size: file.size });
  if ("error" in body) return { ok: false, message: body.error };
  const created = await call(body);
  if (!created.ok) return created;
  const upload = created.json.upload;
  const signed = upload?.signed_url ?? "";
  if (!created.json.doc_id || !signed) return { ok: false, message: "The upload link did not come back." };
  const put = await fetch(signed, { method: "PUT", headers: { "Content-Type": body.mime_type }, body: file });
  if (!put.ok) {
    await call({ action: "delete", doc_id: created.json.doc_id });
    return { ok: false, message: "The file did not upload." };
  }
  const finished = await call({ action: "finalize", doc_id: created.json.doc_id });
  if (!finished.ok) return finished;
  return { ok: true };
}

export async function openPetDocument(docId: string, preview: boolean): Promise<DocResult> {
  if (preview) return { ok: false, message: "This preview does not open the file." };
  const viewed = await call({ action: "sign_view", doc_id: docId, which: "file", download: false });
  if (!viewed.ok) return viewed;
  const url = typeof viewed.json.url === "string" ? viewed.json.url : "";
  if (!url) return { ok: false, message: "That document is not ready to open." };
  return { ok: true, url };
}

type FnJson = {
  ok?: boolean;
  error?: string;
  doc_id?: string;
  url?: string;
  upload?: { signed_url?: string };
};

async function call(body: unknown): Promise<{ ok: true; json: FnJson } | { ok: false; message: string }> {
  const { getSupabase } = await import("./supabase");
  const session = await getSupabase().auth.getSession();
  const token = session.data.session?.access_token ?? "";
  if (!token || !SUPABASE_ANON_KEY) return { ok: false, message: "Sign in to work with documents." };
  const response = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/pet-docs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify(body),
  });
  let json: FnJson = {};
  try {
    json = (await response.json()) as FnJson;
  } catch {
    json = {};
  }
  if (!response.ok || json.ok === false) return { ok: false, message: docMessage(json.error) };
  return { ok: true, json };
}

function docMessage(error: string | undefined): string {
  switch (error) {
    case "plan_required":
      return "Saving documents on our servers needs any MFF Subscription.";
    case "forbidden":
    case "forbidden_private":
      return "Your account can't add a document for this animal.";
    case "file_too_large":
    case "invalid_size":
      return "That file is empty or larger than 21 MB.";
    case "capacity_exceeded":
      return "Storage on your MFF Subscription is full.";
    case "invalid_mime":
    case "invalid_type":
      return "Use a PDF, JPEG, PNG, or WebP.";
    case "unauthorized":
      return "Sign in again to work with documents.";
    default:
      return "Couldn't save that document.";
  }
}
