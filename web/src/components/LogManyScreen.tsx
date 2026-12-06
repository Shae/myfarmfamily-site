"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { excluded } from "@/lib/bulk-log-kinds";
import {
  ADD,
  SHOW_HIDDEN,
  TILE,
  catalogChoices,
  hidden as tileHidden,
  hiddenCsv,
  hide as hideTile,
  merge,
  moveRows,
  orderCsv,
  parse,
  rows as layoutRows,
  show as showTile,
  type Snapshot,
} from "@/lib/bulk-tile-layout";
import { saveCareLogBulkMulti, undoCareBatch } from "@/lib/care-log";
import { readBulkTileHidden, readBulkTileOrder, writeBulkTileHidden, writeBulkTileOrder } from "@/lib/device-settings";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadLocations, loadRecentGroupLogs, textOf } from "@/lib/farm-records";
import { formatDay } from "@/lib/format";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import {
  BULK_ACTIONS,
  BULK_MAX_KINDS,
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
  const [editing, setEditing] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [tiles, setTiles] = useState<Snapshot>(() => parse("", ""));
  const [dragging, setDragging] = useState<number | null>(null);
  const dragFrom = useRef<number | null>(null);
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
  const catalog = useMemo(() => catalogChoices([...BULK_ACTIONS], tiles), [tiles]);
  const tileRows = useMemo(() => layoutRows(catalog, tiles, editing), [catalog, tiles, editing]);
  const cap = bulkCapMessage(picked.length || selectable.length, actions.length);
  const batches = foldBatches(recent.data?.rows ?? []);

  useEffect(() => {
    setTiles(parse(readBulkTileOrder(), readBulkTileHidden()));
  }, []);

  function persistTiles(next: Snapshot) {
    const merged = merge(next, catalogChoices([...BULK_ACTIONS], next));
    setTiles(merged);
    writeBulkTileOrder(orderCsv(merged));
    writeBulkTileHidden(hiddenCsv(merged));
  }

  function toggle(list: string[], id: string, set: (next: string[]) => void) {
    set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  function toggleKind(kind: string) {
    const key = kind.trim().toLowerCase();
    if (actions.includes(key)) {
      setActions(actions.filter((item) => item !== key));
      return;
    }
    if (actions.length >= BULK_MAX_KINDS) {
      setMessage("Choose 10 actions or fewer.");
      return;
    }
    setMessage("");
    setActions([...actions, key]);
  }

  function openCustom() {
    if (actions.length >= BULK_MAX_KINDS) {
      setMessage("Choose 10 actions or fewer.");
      return;
    }
    setMessage("");
    setCustomName("");
    setCustomOpen(true);
  }

  function submitCustom() {
    const name = customName.trim();
    setCustomOpen(false);
    setCustomName("");
    if (!name || excluded(name)) return;
    const key = name.toLowerCase();
    const known = catalog.some((choice) => choice.kind.toLowerCase() === key);
    const nextCatalog = known ? catalog : [...catalog, { kind: name, label: name }];
    if (!actions.includes(key) && actions.length < BULK_MAX_KINDS) {
      setActions([...actions, key]);
    }
    persistTiles(merge(tiles, nextCatalog));
  }

  function onHide(kind: string) {
    const next = hideTile(tiles, kind);
    setActions(actions.filter((item) => item !== kind.trim().toLowerCase()));
    persistTiles(next);
  }

  function onShow(kind: string) {
    persistTiles(showTile(tiles, kind));
  }

  function onMove(from: number, to: number) {
    const next = moveRows(tiles, catalog, true, from, to);
    if (orderCsv(next) === orderCsv(tiles)) return;
    persistTiles(next);
  }

  function onTilePointerDown(event: React.PointerEvent<HTMLElement>, index: number, type: number) {
    if (!editing || type !== TILE) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragFrom.current = index;
    setDragging(index);
  }

  function onTilePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (dragFrom.current == null) return;
    const node = document.elementFromPoint(event.clientX, event.clientY);
    const hit = node instanceof Element ? node.closest("[data-tile-index]") : null;
    if (!(hit instanceof HTMLElement)) return;
    const to = Number(hit.dataset.tileIndex);
    if (!Number.isFinite(to) || to === dragFrom.current) return;
    const next = moveRows(tiles, catalog, true, dragFrom.current, to);
    if (orderCsv(next) === orderCsv(tiles)) return;
    persistTiles(next);
    dragFrom.current = to;
    setDragging(to);
  }

  function onTilePointerUp() {
    dragFrom.current = null;
    setDragging(null);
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
      {canWrite ? (
        <p>
          {editing ? (
            <button type="button" className="btn" onClick={() => setEditing(false)}>
              Done
            </button>
          ) : (
            <button type="button" className="btn alt" onClick={() => setEditing(true)}>
              Edit
            </button>
          )}
        </p>
      ) : null}
      <div className="dash-flow start">
        {tileRows.map((row, index) => {
          if (row.type === SHOW_HIDDEN) {
            if (!canWrite) return null;
            return (
              <button key="show-hidden" type="button" className="log-show-hidden" onClick={() => setEditing(true)}>
                Show hidden
              </button>
            );
          }
          if (row.type === ADD) {
            if (!canWrite) return null;
            return (
              <button key="add" type="button" className="log-action-tile" onClick={openCustom}>
                <FarmIcon name="add" size={28} />
                <span>+ Custom</span>
              </button>
            );
          }
          const choice = row.choice;
          if (!choice) return null;
          const key = choice.kind.toLowerCase();
          const on = actions.includes(key);
          const isHidden = tileHidden(tiles, key);
          const label = choice.label;
          const className = `log-action-tile${on && !editing ? " is-on" : ""}${isHidden ? " is-hidden" : ""}${editing ? " is-edit" : ""}${dragging === index ? " is-dragging" : ""}`;
          const face = (
            <>
              <FarmIcon name={bulkActionIcon(choice.kind)} size={28} />
              <span>{label}</span>
            </>
          );
          const tools = editing ? (
            <span className="log-action-tools">
              <button
                type="button"
                title={isHidden ? "Show" : "Hide"}
                aria-label={isHidden ? "Show action" : "Hide action"}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => (isHidden ? onShow(choice.kind) : onHide(choice.kind))}
              >
                {isHidden ? "+" : "×"}
              </button>
              <button
                type="button"
                aria-label={`Move ${label} up`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onMove(index, index - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move ${label} down`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onMove(index, index + 1)}
              >
                ↓
              </button>
            </span>
          ) : null;
          if (editing) {
            return (
              <div
                key={key}
                className={className}
                data-tile-index={index}
                aria-grabbed={dragging === index}
                onPointerDown={(event) => onTilePointerDown(event, index, row.type)}
                onPointerMove={onTilePointerMove}
                onPointerUp={onTilePointerUp}
                onPointerCancel={onTilePointerUp}
              >
                {face}
                {tools}
              </div>
            );
          }
          return (
            <button
              key={key}
              type="button"
              className={className}
              aria-pressed={on}
              onClick={() => canWrite && toggleKind(choice.kind)}
            >
              {face}
            </button>
          );
        })}
      </div>
      {cap ? <p>{cap}</p> : null}
      {canWrite && !editing ? (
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
      ) : null}
      {canWrite ? null : <p>View only.</p>}
      {step !== "idle" ? (
        <FormPopup title={step === "who" ? "Who" : "Confirm"} onClose={() => setStep("idle")} listenEscape={!customOpen}>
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
                {actions.map((kind) => catalog.find((row) => row.kind.toLowerCase() === kind)?.label || kind).join(", ")} for{" "}
                {selectable.filter((row) => picked.includes(row.pet.id)).map((row) => row.pet.name).join(", ")}
              </p>
              <button
                type="button"
                className="btn mt-3"
                onClick={() => {
                  const labels = actions.map((kind) => catalog.find((row) => row.kind.toLowerCase() === kind)?.label || kind);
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
      {customOpen ? (
        <FormPopup title="Custom care" front={step !== "idle"} onClose={() => setCustomOpen(false)}>
          <label className="block">
            What should we call this?
            <input
              type="text"
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              className="mff-input"
              placeholder="What should we call this?"
              autoCapitalize="sentences"
            />
          </label>
          <p className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={submitCustom}>
              OK
            </button>
            <button type="button" className="btn alt" onClick={() => setCustomOpen(false)}>
              Cancel
            </button>
          </p>
        </FormPopup>
      ) : null}
      {!editing ? (
        <>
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
        </>
      ) : null}
      {message && step === "idle" && !customOpen ? <p>{message}</p> : null}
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
