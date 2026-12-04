"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck } from "@/components/CircleCheck";
import { FarmIcon } from "@/components/FarmIcon";
import { deleteCareLog, saveCareLog } from "@/lib/care-log";
import type { CareCheckRow } from "@/lib/dashboard";
import { readPreview } from "@/lib/preview";

export function CareCheckList({ rows, empty, canLog = true }: { rows: CareCheckRow[]; empty: string; canLog?: boolean }) {
  if (rows.length === 0) return empty ? <li>{empty}</li> : null;
  return (
    <>
      {rows.map((row) => (
        <CareCheckItem key={row.key} row={row} canLog={canLog} />
      ))}
    </>
  );
}

function CareCheckItem({ row, canLog }: { row: CareCheckRow; canLog: boolean }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const filled = Math.min(row.slots, row.doneIds.length);

  async function toggle(index: number) {
    if (busy) return;
    setBusy(true);
    const preview = Boolean(readPreview());
    const removing = index < row.doneIds.length;
    const result = removing
      ? await deleteCareLog(row.doneIds[row.doneIds.length - 1] ?? "", preview)
      : await mark("given");
    setBusy(false);
    setNote(result.ok ? "" : result.message);
    if (result.ok) {
      await client.invalidateQueries({ queryKey: ["dashboard"] });
      await client.invalidateQueries({ queryKey: ["logs"] });
      await client.invalidateQueries({ queryKey: ["today-logs"] });
    }
  }

  async function mark(action: "given" | "skipped") {
    return saveCareLog(
      {
        petId: row.petId,
        kind: row.kind || "feed",
        title: row.title,
        planCloudId: row.planId,
        action,
        dueAt: row.dueAt,
      },
      Boolean(readPreview()),
    );
  }

  async function skip() {
    if (busy) return;
    setBusy(true);
    const result = await mark("skipped");
    setBusy(false);
    setNote(result.ok ? "" : result.message);
    if (result.ok) await client.invalidateQueries({ queryKey: ["dashboard"] });
  }

  return (
    <li className="app-todo">
      <FarmIcon name={row.kind || "clipboard"} size={28} />
      <div className="app-todo-text">
        <strong>{row.title}</strong>
        <div className="mff-hint">{row.detail}</div>
        {note ? <div className="mff-hint">{note}</div> : null}
      </div>
      {canLog ? (
        <span className="care-checks">
          {Array.from({ length: row.slots }, (_, index) => (
            <CircleCheck
              key={`${row.key}-${index}`}
              done={index < filled}
              label={index < filled ? `Undo ${row.title}` : `Log ${row.title}`}
              onClick={() => void toggle(index)}
            />
          ))}
          {filled < row.slots ? (
            <button type="button" className="chip" onClick={() => void skip()}>Skip</button>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}

export function ExtraLog({ animals }: { animals: { id: string; name: string }[] }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [petId, setPetId] = useState(animals[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    const result = await saveCareLog(
      {
        petId,
        kind: "feed",
        title: title.trim() || "Care",
        action: "given",
        dueAt: new Date().toISOString(),
      },
      Boolean(readPreview()),
    );
    setNote(result.ok ? "Logged." : result.message);
    if (result.ok) {
      setTitle("");
      await client.invalidateQueries({ queryKey: ["dashboard"] });
      await client.invalidateQueries({ queryKey: ["logs"] });
      await client.invalidateQueries({ queryKey: ["today-logs"] });
    }
  }

  return (
    <li>
      <button type="button" className="chip" onClick={() => setOpen((value) => !value)}>
        + Log
      </button>
      {open ? (
        <form className="mt-2" onSubmit={(event) => void send(event)}>
          <label className="block text-sm">
            Animal
            <select className="mt-1 block w-full" value={petId} onChange={(event) => setPetId(event.target.value)}>
              {animals.map((animal) => (
                <option key={animal.id} value={animal.id}>
                  {animal.name}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-2 block text-sm">
            What you did
            <input className="mt-1 block w-full" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Fed" />
          </label>
          <button type="submit" className="btn mt-2" disabled={!petId}>
            Log
          </button>
          {note ? <p className="mb-0 text-sm">{note}</p> : null}
        </form>
      ) : null}
    </li>
  );
}
