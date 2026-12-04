"use client";

import { useState } from "react";
import { careLogsEnabled, saveCareLog, type CareAction } from "@/lib/care-log";
import { readPreview } from "@/lib/preview";

export function CareLogButtons({
  petId,
  kind,
  title,
  planCloudId,
  dueAt,
}: {
  petId: string;
  kind: string;
  title: string;
  planCloudId?: string | null;
  dueAt: string;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function send(action: CareAction) {
    setPending(true);
    const result = await saveCareLog(
      { petId, kind, title, planCloudId, action, dueAt },
      Boolean(readPreview()),
    );
    setPending(false);
    if (result.ok) setMessage("Logged");
    else setMessage(result.message);
  }

  return (
    <div className="mt-2">
      <button type="button" className="chip" onClick={() => setOpen((value) => !value)}>
        Log now
      </button>
      {open ? (
        <div className="mt-2 rounded-2xl bg-[#efeee4] p-3" data-screen="care-log">
          <p className="m-0 text-sm font-bold">{title}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={pending} onClick={() => void send("given")}>
              Given
            </button>
            <button type="button" className="btn ghost" disabled={pending} onClick={() => void send("skipped")}>
              Skip
            </button>
          </div>
          {!careLogsEnabled() ? (
            <p className="mb-0 mt-2 text-sm text-muted">
              Logging from here is off until the new phone build is the one in use. Nothing is sent.
            </p>
          ) : null}
          {message ? <p className="mb-0 mt-2 text-sm">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
