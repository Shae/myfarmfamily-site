"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { saveCareLogBulkMulti, undoCareBatch } from "@/lib/care-log";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadLocations, loadRecentGroupLogs, textOf } from "@/lib/farm-records";
import { formatDay } from "@/lib/format";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import {
  BULK_ACTIONS,
  bulkActionIcon,
  bulkCapMessage,
  bulkReason,
  bulkReasonLabel,
  logManyWriteAllowed,
} from "@/lib/log-many";
import { readPreview } from "@/lib/preview";
import { loadKeysMine, loadPets, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { setActingKey } from "@/lib/supabase";

export function LogManyScreen() {
  const client = useQueryClient();
  const canWrite = useLogManyWrite();
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const recent = useQuery({ queryKey: ["group-logs"], queryFn: loadRecentGroupLogs });
  const [who, setWho] = useState("all");
  const [placeId, setPlaceId] = useState("");
  const [actions, setActions] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [when, setWhen] = useState(() => new Date().toISOString().slice(0, 16));
  const [step, setStep] = useState<"idle" | "who" | "confirm">("idle");
  const [message, setMessage] = useState("");
  const eligible = useMemo(() => {
    return (pets.data ?? []).map((pet) => {
      const reason = bulkReason(pet, canWrite);
      return { pet, reason };
    });
  }, [pets.data, canWrite]);
  const selectable = eligible.filter((row) => {
    if (row.reason) return false;
    if (who === "place") return Boolean(row.pet.location_id && row.pet.location_id === placeId);
    return true;
  });
  const cap = bulkCapMessage(picked.length || selectable.length, actions.length);
  const batches = foldBatches(recent.data?.rows ?? []);

  function toggle(list: string[], id: string, set: (next: string[]) => void) {
    set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  return (
    <div data-screen="log-for-many">
      <h1 className="mt-0 text-3xl font-bold">Log for many</h1>
      <QueryState query={pets} label="animals" />
      <p className="text-sm text-muted">Pick the actions, then the animals, then confirm. One batch.</p>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField
          label="Who"
          value={who}
          onChange={setWho}
          options={[
            { value: "all", label: "All" },
            { value: "place", label: "Place" },
            { value: "pick", label: "Pick" },
          ]}
        />
        {who === "place" ? (
          <SelectField
            label="Place"
            value={placeId}
            onChange={setPlaceId}
            options={[{ value: "", label: "Place" }, ...(places.data?.rows ?? []).map((place) => ({ value: String(place.id), label: textOf(place, ["name"]) }))]}
          />
        ) : null}
      </div>
      <h2 className="serif text-2xl">Actions</h2>
      <div className="dash-flow start">
        {BULK_ACTIONS.map((action) => (
          <button
            key={action.kind}
            type="button"
            className="log-action-tile"
            aria-pressed={actions.includes(action.kind)}
            style={actions.includes(action.kind) ? { outline: "2px solid var(--mff-leaf)" } : undefined}
            onClick={() => canWrite && toggle(actions, action.kind, setActions)}
          >
            <FarmIcon name={bulkActionIcon(action.kind)} size={28} />
            <span>{action.label}</span>
          </button>
        ))}
      </div>
      {cap ? <p>{cap}</p> : null}
      {canWrite ? (
        <p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (actions.length === 0) {
                setMessage("Choose at least one action.");
                return;
              }
              setMessage("");
              setStep("who");
              if (who !== "pick") setPicked(selectable.map((row) => row.pet.id));
            }}
          >
            Next
          </button>
        </p>
      ) : (
        <p>View only.</p>
      )}
      {step !== "idle" ? (
        <FormPopup title={step === "who" ? "Who" : "Confirm"} onClose={() => setStep("idle")}>
          {step === "who" ? (
            <>
              <button type="button" className="btn alt mb-2" onClick={() => setPicked(selectable.map((row) => row.pet.id))}>
                Select all
              </button>
              {selectable.map((row) => (
                <label key={row.pet.id} className="mt-1 flex items-center gap-2">
                  <input type="checkbox" checked={picked.includes(row.pet.id)} onChange={() => toggle(picked, row.pet.id, setPicked)} />
                  {row.pet.name}
                </label>
              ))}
              {eligible
                .filter((row) => row.reason)
                .map((row) => (
                  <p key={row.pet.id} className="text-sm text-muted">
                    {row.pet.name} · {bulkReasonLabel(row.reason)}
                  </p>
                ))}
              <label className="mt-3 block">
                When
                <input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="mff-input" />
              </label>
              <button
                type="button"
                className="btn mt-3"
                onClick={() => {
                  if (picked.length === 0) {
                    setMessage("Choose at least one animal.");
                    return;
                  }
                  const limit = bulkCapMessage(picked.length, actions.length);
                  if (limit) {
                    setMessage(limit);
                    return;
                  }
                  setStep("confirm");
                }}
              >
                Next
              </button>
            </>
          ) : (
            <>
              <p>
                {actions.map((kind) => BULK_ACTIONS.find((row) => row.kind === kind)?.label || kind).join(", ")} for{" "}
                {selectable.filter((row) => picked.includes(row.pet.id)).map((row) => row.pet.name).join(", ")}
              </p>
              <button
                type="button"
                className="btn mt-3"
                onClick={() => {
                  const labels = actions.map((kind) => BULK_ACTIONS.find((row) => row.kind === kind)?.label || kind);
                  void saveCareLogBulkMulti(picked, actions, labels.join(", "), new Date(when).toISOString(), labels.join(", "), Boolean(readPreview())).then((result) => {
                    if (result.ok) {
                      setStep("idle");
                      setMessage(`Logged ${labels.join(", ")} for ${picked.length}.`);
                      void client.invalidateQueries({ queryKey: ["group-logs"] });
                    } else setMessage(result.message);
                  });
                }}
              >
                Log
              </button>
            </>
          )}
          {message ? <p>{message}</p> : null}
        </FormPopup>
      ) : null}
      <h2 className="serif text-2xl">Recent group logs</h2>
      {batches.length === 0 ? <p className="text-sm text-muted">No group logs yet.</p> : null}
      {batches.map((batch) => (
        <article key={batch.id} className="card">
          <strong>{batch.label}</strong>
          <div className="text-sm text-muted">{batch.at ? formatDay(batch.at) : ""} · {batch.count} logs</div>
          {canWrite ? (
            <button type="button" className="btn alt mt-2" onClick={() => void undoCareBatch(batch.id, Boolean(readPreview())).then((result) => {
              setMessage(result.ok ? "Undone." : result.message);
              void client.invalidateQueries({ queryKey: ["group-logs"] });
            })}>
              Undo
            </button>
          ) : null}
        </article>
      ))}
      {message && step === "idle" ? <p>{message}</p> : null}
    </div>
  );
}

function foldBatches(rows: Record<string, unknown>[]): { id: string; label: string; at: string; count: number }[] {
  const map = new Map<string, { id: string; label: string; at: string; count: number }>();
  for (const row of rows) {
    const id = String(row.batch_id ?? "");
    if (!id) continue;
    const current = map.get(id) ?? { id, label: textOf(row, ["batch_label", "kind"], "Care"), at: textOf(row, ["happened_at"]), count: 0 };
    current.count += 1;
    map.set(id, current);
  }
  return [...map.values()];
}

function useLogManyWrite(): boolean {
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
  return logManyWriteAllowed({
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key: keys.data ? byContract(keys.data, contractId) : null,
  });
}
