"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DOC_TYPES, openPetDocument, uploadPetDocument } from "@/lib/pet-docs";
import { readPreview } from "@/lib/preview";

const LABELS: Record<(typeof DOC_TYPES)[number], string> = {
  vet_record: "Vet record",
  registration: "Registration",
  health_cert: "Health certificate",
  coggins: "Coggins",
  receipt: "Receipt",
  insurance: "Insurance",
  other: "Other",
};

export function DocumentUpload({ petId }: { petId: string }) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [docType, setDocType] = useState<(typeof DOC_TYPES)[number]>("other");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const result = await uploadPetDocument(petId, file, name || file.name.replace(/\.[^.]+$/, ""), docType, Boolean(readPreview()));
    setBusy(false);
    setNote(result.ok ? "Document added." : result.message);
    if (result.ok) {
      setName("");
      await client.invalidateQueries({ queryKey: ["docs", petId] });
    }
  }

  return (
    <form className="mb-3 flex flex-wrap items-end gap-2">
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2" />
      </label>
      <label>
        Type
        <select value={docType} onChange={(event) => setDocType(event.target.value as (typeof DOC_TYPES)[number])} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2">
          {DOC_TYPES.map((type) => (
            <option key={type} value={type}>
              {LABELS[type]}
            </option>
          ))}
        </select>
      </label>
      <label>
        File
        <input
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="mt-1 block"
          disabled={busy}
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>
      {note ? <p className="mb-0 text-sm">{note}</p> : null}
    </form>
  );
}

export function DocumentOpen({ docId }: { docId: string }) {
  const [note, setNote] = useState("");
  return (
    <button
      type="button"
      className="chip ml-2"
      onClick={() => {
        void openPetDocument(docId, Boolean(readPreview())).then((result) => {
          if (result.ok && result.url) window.open(result.url, "_blank", "noopener");
          else setNote(result.ok ? "" : result.message);
        });
      }}
    >
      Open
      {note ? <span className="ml-2 font-normal">{note}</span> : null}
    </button>
  );
}
