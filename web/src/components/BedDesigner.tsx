"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { loadBed, placeOnBed, removePlacement, saveBedShape, upsertPlacement, upsertLayout } from "@/lib/bed-designer";
import { dropSpot } from "@/lib/bed-group-grid";
import { BedHistory } from "@/lib/bed-history";
import { addPoint, deletePoint, hitEdge, hitVertex, movePoint, translateShape } from "@/lib/bed-hit";
import { areaLocked, bedLocked, plantLocked, placeLocked } from "@/lib/bed-locks";
import { applyPlanted, applyRemoved, plantingAlpha, VIEW_PLAN, VIEW_PLANTED } from "@/lib/bed-planting";
import { loadBedPlantTypes, loadBedPlantings } from "@/lib/bed-plants";
import { copyPlacement, type BedPlacement } from "@/lib/bed-placement";
import { fullRecheck, spacingRadius, type RulePlant } from "@/lib/bed-rules";
import { seasonYears } from "@/lib/bed-seasons";
import { containsPt, copyShape, rectShape, worldOutline, type BedShape } from "@/lib/bed-shape";
import { colorAt, parseCssColor, swatches } from "@/lib/bed-tint";
import { formatIn } from "@/lib/bed-units";
import { cardTitle, unplacedList } from "@/lib/bed-unplaced";
import { warningPanel } from "@/lib/bed-warnings";
import { loadAreas, textOf } from "@/lib/farm-records";
import { loadSessionUserId } from "@/lib/queries";

const HANDLE = 10;

export function BedDesigner() {
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const session = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const types = useQuery({ queryKey: ["bed-plant-types"], queryFn: loadBedPlantTypes });
  const [areaId, setAreaId] = useState("");
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [layoutId, setLayoutId] = useState("");
  const [view, setView] = useState(VIEW_PLAN);
  const [typeId, setTypeId] = useState("");
  const [placingPlanting, setPlacingPlanting] = useState("");
  const [message, setMessage] = useState("");
  const [sheet, setSheet] = useState<"plant" | "shape" | "group" | "picker" | "mark" | "measure" | "">("");
  const [selected, setSelected] = useState<string[]>([]);
  const [width, setWidth] = useState("96");
  const [height, setHeight] = useState("48");
  const [note, setNote] = useState("");
  const [plantedOn, setPlantedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [cam, setCam] = useState({ scale: 6, x: 24, y: 24 });
  const [spaceDown, setSpaceDown] = useState(false);
  const history = useRef(new BedHistory());
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ kind: "pan" | "plant" | "vertex" | "shape"; ids: string[]; index: number; last: { x: number; y: number } } | null>(null);
  const client = useQueryClient();
  const chosen = areaId || String(areas.data?.rows[0]?.id ?? "");
  const bed = useQuery({
    queryKey: ["bed", chosen, year, layoutId],
    queryFn: () => loadBed(chosen, year, layoutId),
    enabled: Boolean(chosen),
  });
  const plantings = useQuery({
    queryKey: ["bed-plantings", chosen],
    queryFn: () => loadBedPlantings(chosen),
    enabled: Boolean(chosen),
  });
  const [shape, setShape] = useState<BedShape | null>(null);
  const [placements, setPlacements] = useState<BedPlacement[]>([]);
  const canEdit = Boolean(bed.data?.canEdit) && !areaLocked(shape) && !bedLocked(shape);

  useEffect(() => {
    if (!bed.data) return;
    setShape(bed.data.shape ? copyShape(bed.data.shape) : null);
    setPlacements(bed.data.placements.map(copyPlacement));
    if (bed.data.shape) {
      setWidth(String(Math.round(bed.data.shape.w)));
      setHeight(String(Math.round(bed.data.shape.h)));
    }
    history.current.clear();
  }, [bed.data]);

  const typeMap = useMemo(() => new Map((types.data ?? []).map((row) => [row.id, row])), [types.data]);
  const years = seasonYears(new Date().getFullYear(), [year]);
  const unplaced = unplacedList(chosen, layoutId, plantings.data ?? [], placements, new Map([...(types.data ?? []).map((row) => [row.id, row.name] as const)]));
  const rules = useMemo(() => {
    const plants: RulePlant[] = placements.filter((row) => !row.deletedAt).map((row) => {
      const kind = typeMap.get(row.plantTypeId);
      const r = spacingRadius(row.spacingIn, kind?.inRowIn ?? null, kind?.spreadMaxIn ?? null);
      return {
        id: row.id,
        typeId: row.plantTypeId,
        name: row.label || kind?.name || "Plant",
        commonName: kind?.name || row.label,
        starterId: kind?.speciesKey || kind?.id || "",
        x: row.xIn,
        y: row.yIn,
        spacingR: r,
        companionKeys: kind?.companionKeys ?? [],
        avoidKeys: kind?.avoidKeys ?? [],
      };
    });
    return fullRecheck(plants, shape, Boolean(shape && shape.scale !== "none"));
  }, [placements, shape, typeMap]);
  const warnings = warningPanel(rules);
  const palette = useMemo(() => {
    if (typeof window === "undefined") return [];
    const style = getComputedStyle(document.documentElement);
    const leaf = parseCssColor(style.getPropertyValue("--mff-leaf")) ?? 0x2e7d32;
    const card = parseCssColor(style.getPropertyValue("--mff-card")) ?? 0xfbf8f0;
    return swatches(leaf, card);
  }, []);

  function refresh() {
    void client.invalidateQueries({ queryKey: ["bed", chosen, year, layoutId] });
    void client.invalidateQueries({ queryKey: ["bed-plantings", chosen] });
  }

  function say(result: { ok: true } | { ok: false; message: string }, good: string) {
    setMessage(result.ok ? good : result.message);
    if (result.ok) refresh();
  }

  function toWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    const node = svg.current;
    if (!node) return null;
    const box = node.getBoundingClientRect();
    return { x: (clientX - box.left - cam.x) / cam.scale, y: (clientY - box.top - cam.y) / cam.scale };
  }

  const onKey = useCallback(
    (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code === "Space") {
        setSpaceDown(event.type === "keydown");
        event.preventDefault();
      }
      if (event.type !== "keydown") return;
      const step = event.shiftKey ? 6 : 1;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) history.current.takeRedo();
        else history.current.takeUndo();
        return;
      }
      if (!canEdit) return;
      if (event.key === "Delete" || event.key === "Backspace") {
        const id = selected[0];
        if (id) void removePlacement(id).then((result) => say(result, "Removed."));
      }
      if (event.key === "ArrowLeft") nudge(-step, 0);
      if (event.key === "ArrowRight") nudge(step, 0);
      if (event.key === "ArrowUp") nudge(0, -step);
      if (event.key === "ArrowDown") nudge(0, step);
    },
    [canEdit, selected, cam, placements],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [onKey]);

  function nudge(dx: number, dy: number) {
    if (!canEdit || !selected.length) return;
    const before = placements.map(copyPlacement);
    const next = placements.map((row) => {
      if (!selected.includes(row.id) || placeLocked(placingPlanting, false, row) || plantLocked(shape, row.id)) return row;
      const copy = copyPlacement(row);
      copy.xIn += dx;
      copy.yIn += dy;
      return copy;
    });
    history.current.push(before, next, null, null, false);
    setPlacements(next);
    for (const row of next) if (selected.includes(row.id)) void upsertPlacement(row);
  }

  function onWheel(event: React.WheelEvent) {
    event.preventDefault();
    const world = toWorld(event.clientX, event.clientY);
    if (!world) return;
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    const scale = Math.min(40, Math.max(1.5, cam.scale * factor));
    setCam({
      scale,
      x: event.clientX - (svg.current?.getBoundingClientRect().left ?? 0) - world.x * scale,
      y: event.clientY - (svg.current?.getBoundingClientRect().top ?? 0) - world.y * scale,
    });
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    const world = toWorld(event.clientX, event.clientY);
    if (!world) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (event.button === 1 || spaceDown || event.altKey) {
      drag.current = { kind: "pan", ids: [], index: -1, last: { x: event.clientX, y: event.clientY } };
      return;
    }
    if (pointers.current.size === 2) {
      drag.current = { kind: "pan", ids: [], index: -1, last: { x: event.clientX, y: event.clientY } };
      return;
    }
    const beds = shape ? [{ id: chosen, shape, selectable: true }] : [];
    const vertex = hitVertex(beds, world.x, world.y, HANDLE / cam.scale);
    if (vertex && canEdit) {
      drag.current = { kind: "vertex", ids: [], index: vertex.index, last: world };
      setSheet("shape");
      return;
    }
    const plants = placements.filter((row) => !row.deletedAt);
    const hit = plants.find((row) => Math.hypot(row.xIn - world.x, row.yIn - world.y) <= 8 / cam.scale + 2);
    if (hit) {
      setSelected([hit.id]);
      drag.current = { kind: "plant", ids: [hit.id], index: -1, last: world };
      setSheet("plant");
      setNote(hit.note);
      return;
    }
    if (shape && containsPt(shape, world.x, world.y)) {
      if (canEdit && (typeId || placingPlanting)) {
        const kind = typeMap.get(typeId);
        void placeOnBed({
          areaId: chosen,
          year,
          typeId: typeId || unplaced.find((row) => row.plantingId === placingPlanting)?.plantTypeId || "",
          label: kind?.name || "",
          x: world.x,
          y: world.y,
          layoutId,
          plantingId: placingPlanting,
        }).then((result) => say(result, "Plant placed."));
        return;
      }
      drag.current = { kind: "shape", ids: [], index: -1, last: world };
      setSheet("shape");
      setSelected([]);
      return;
    }
    setSelected([]);
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()];
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const world = toWorld(mid.x, mid.y);
      if (world && dist > 8) {
        const scale = Math.min(40, Math.max(1.5, cam.scale * (event.movementY < 0 ? 1.02 : 0.98)));
        setCam((cur) => ({ ...cur, scale }));
      }
      setCam((cur) => ({ ...cur, x: cur.x + event.movementX / 2, y: cur.y + event.movementY / 2 }));
      return;
    }
    const action = drag.current;
    if (!action) return;
    if (action.kind === "pan") {
      setCam((cur) => ({ ...cur, x: cur.x + event.clientX - action.last.x, y: cur.y + event.clientY - action.last.y }));
      action.last = { x: event.clientX, y: event.clientY };
      return;
    }
    const world = toWorld(event.clientX, event.clientY);
    if (!world || !canEdit) return;
    if (action.kind === "vertex" && shape) {
      const next = movePoint(shape, action.index, world.x, world.y);
      if (next) setShape(next);
    }
    if (action.kind === "shape" && shape) {
      const next = translateShape(shape, world.x - action.last.x, world.y - action.last.y);
      if (next) setShape(next);
      action.last = world;
    }
    if (action.kind === "plant") {
      setPlacements((rows) =>
        rows.map((row) => {
          if (!action.ids.includes(row.id) || placeLocked(placingPlanting, false, row)) return row;
          const copy = copyPlacement(row);
          copy.xIn += world.x - action.last.x;
          copy.yIn += world.y - action.last.y;
          return copy;
        }),
      );
      action.last = world;
    }
  }

  function onPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
    const action = drag.current;
    drag.current = null;
    if (!canEdit || !action) return;
    if (action.kind === "vertex" || action.kind === "shape") {
      if (shape) void saveBedShape(chosen, shape).then((result) => say(result, "Bed saved."));
    }
    if (action.kind === "plant") {
      for (const row of placements) if (action.ids.includes(row.id)) void upsertPlacement(row);
    }
  }

  function onEdgeAdd(event: React.MouseEvent<SVGSVGElement>) {
    if (!canEdit || !shape) return;
    const world = toWorld(event.clientX, event.clientY);
    if (!world) return;
    const edge = hitEdge([{ id: chosen, shape, selectable: true }], world.x, world.y, 12 / cam.scale);
    if (!edge) return;
    const next = addPoint(shape, edge.edgeIndex, world.x, world.y);
    if (next) {
      setShape(next);
      void saveBedShape(chosen, next);
    }
  }

  const outline = shape ? worldOutline(shape) : [];
  const selectedPlant = placements.find((row) => row.id === selected[0]);
  const w = Math.max(shape?.w ?? 96, 40);
  const h = Math.max(shape?.h ?? 48, 40);

  return (
    <div data-screen="bed-designer" className="mff-designer flex min-h-[70dvh] flex-col md:min-h-[calc(100dvh-8rem)]">
      <h1 className="mt-0 text-3xl font-bold">Bed designer</h1>
      <p className="text-muted">Draw the bed in inches, then place plants for this year. Scroll to zoom, drag to move, and use Space or the middle button to pan.</p>
      <QueryState query={areas} label="areas" />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <SelectField
          label="Area"
          value={chosen}
          onChange={setAreaId}
          options={(areas.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Area") }))}
        />
        <SelectField label="Year" value={String(year)} onChange={(value) => setYear(Number(value) || year)} options={years.map((y) => ({ value: String(y), label: String(y) }))} />
        <SelectField
          label="Layout"
          value={layoutId}
          onChange={setLayoutId}
          options={[{ value: "", label: "Active" }, ...(bed.data?.layouts ?? []).map((row) => ({ value: row.id, label: row.name }))]}
        />
        <SelectField
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: VIEW_PLAN, label: "Plan" },
            { value: VIEW_PLANTED, label: "Planted" },
          ]}
        />
        <button type="button" className="btn min-h-11" disabled={!canEdit} onClick={() => setSheet("shape")}>
          Shape
        </button>
        <button type="button" className="btn min-h-11" disabled={!canEdit} onClick={() => setSheet("picker")}>
          Plants
        </button>
        <button type="button" className="btn min-h-11" disabled={!canEdit || !selectedPlant} onClick={() => setSheet("mark")}>
          Mark planted
        </button>
      </div>
      {bed.data?.error ? <p className="card">{bed.data.error}</p> : null}
      {!canEdit ? <p className="text-muted">This key can look at the bed. It cannot change it.</p> : null}
      <div className="relative min-h-[28rem] flex-1 overflow-hidden rounded-xl border border-[var(--mff-stroke)] bg-[var(--mff-track)] md:min-h-[calc(100dvh-18rem)]">
        <svg
          ref={svg}
          className="h-full w-full touch-none"
          role="img"
          aria-label="Bed"
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={onEdgeAdd}
        >
          <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.scale})`}>
            {outline.length >= 3 ? (
              <polygon
                points={outline.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="color-mix(in srgb, var(--mff-moss) 70%, transparent)"
                stroke="var(--mff-leaf)"
                strokeWidth={Math.max(w, h) / 90}
              />
            ) : null}
            {placements
              .filter((row) => !row.deletedAt)
              .map((row) => {
                const kind = typeMap.get(row.plantTypeId);
                const fill = colorAt(palette, kind?.bedTint, "var(--mff-accent)");
                const dim = placeLocked(placingPlanting, false, row);
                const alpha = plantingAlpha(row, view) * (dim ? 0.45 : 1);
                const r = Math.max(2.2, spacingRadius(row.spacingIn, kind?.inRowIn ?? null, kind?.spreadMaxIn ?? null) * 0.35);
                return (
                  <circle
                    key={row.id}
                    cx={row.xIn}
                    cy={row.yIn}
                    r={r}
                    fill={fill}
                    fillOpacity={alpha}
                    stroke={selected.includes(row.id) ? "var(--mff-ink)" : "var(--mff-stroke)"}
                    strokeWidth={selected.includes(row.id) ? 0.6 : 0.25}
                  >
                    <title>{row.label || kind?.name || row.status}</title>
                  </circle>
                );
              })}
            {canEdit && outline.map((p, i) => <circle key={`v-${i}`} cx={p.x} cy={p.y} r={HANDLE / cam.scale} fill="var(--mff-card)" stroke="var(--mff-ink)" strokeWidth={1 / cam.scale} />)}
          </g>
        </svg>
      </div>
      {warnings.length ? (
        <ul className="mt-3 grid gap-1 p-0">
          {warnings.map((line) => (
            <li key={`${line.aId}-${line.bId}-${line.message}`} className="list-none text-sm">
              {line.message}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No spacing warnings</p>
      )}
      {unplaced.length ? (
        <div className="mt-3">
          <h2 className="mt-0 text-lg">Unplaced</h2>
          <ul className="grid gap-2 p-0 sm:grid-cols-2">
            {unplaced.map((row) => (
              <li key={row.plantingId} className="card list-none">
                <button
                  type="button"
                  className="btn min-h-11"
                  disabled={!canEdit}
                  onClick={() => {
                    setPlacingPlanting(row.plantingId);
                    setTypeId(row.plantTypeId);
                    setMessage(`Place ${row.remaining} ${cardTitle(row.name, row.variety)}.`);
                  }}
                >
                  {cardTitle(row.name, row.variety)} · {row.remaining} left
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {message ? <p>{message}</p> : null}

      {sheet === "shape" ? (
        <FormPopup title="Bed shape" onClose={() => setSheet("")}>
          <TextField label="Width (in)" value={width} onChange={setWidth} type="number" />
          <TextField label="Height (in)" value={height} onChange={setHeight} type="number" />
          <p className="text-muted">{shape ? `${formatIn(true, shape.w)} by ${formatIn(true, shape.h)}` : "No bed yet."}</p>
          <button
            type="button"
            className="btn min-h-11"
            disabled={!canEdit}
            onClick={() => {
              const next = rectShape(Number(width) || 96, Number(height) || 48);
              setShape(next);
              void saveBedShape(chosen, next).then((result) => say(result, `Bed is ${next.w} by ${next.h} inches.`));
              setSheet("");
            }}
          >
            Save rectangle
          </button>
          {shape && outline.length > 3 ? (
            <button
              type="button"
              className="btn quiet min-h-11"
              disabled={!canEdit}
              onClick={() => {
                const next = deletePoint(shape, outline.length - 1);
                if (next) {
                  setShape(next);
                  void saveBedShape(chosen, next);
                }
              }}
            >
              Delete last point
            </button>
          ) : null}
        </FormPopup>
      ) : null}

      {sheet === "picker" ? (
        <FormPopup title="Plant picker" onClose={() => setSheet("")}>
          <SelectField
            label="Plant type"
            value={typeId}
            onChange={setTypeId}
            options={[{ value: "", label: "Choose a plant type" }, ...(types.data ?? []).map((row) => ({ value: row.id, label: row.name }))]}
          />
          <button
            type="button"
            className="btn min-h-11"
            disabled={!canEdit || !typeId || !shape}
            onClick={() => {
              const [x, y] = dropSpot(shape, placements);
              const kind = typeMap.get(typeId);
              void placeOnBed({ areaId: chosen, year, typeId, label: kind?.name || "", x, y, layoutId, plantingId: placingPlanting }).then((result) => {
                say(result, "Plant placed.");
                if (result.ok) setSheet("");
              });
            }}
          >
            Place in bed
          </button>
        </FormPopup>
      ) : null}

      {sheet === "plant" && selectedPlant ? (
        <FormPopup title={selectedPlant.label || typeMap.get(selectedPlant.plantTypeId)?.name || "Plant"} onClose={() => setSheet("")}>
          <TextField label="Note" value={note} onChange={setNote} multiline />
          <p className="text-muted">
            {Math.round(selectedPlant.xIn)} in, {Math.round(selectedPlant.yIn)} in · {selectedPlant.status}
          </p>
          <button
            type="button"
            className="btn min-h-11"
            disabled={!canEdit}
            onClick={() => {
              const row = copyPlacement(selectedPlant);
              row.note = note;
              void upsertPlacement(row).then((result) => say(result, "Saved."));
              setSheet("");
            }}
          >
            Save
          </button>
          <button type="button" className="btn quiet min-h-11" disabled={!canEdit} onClick={() => setSheet("mark")}>
            Mark planted
          </button>
          <button
            type="button"
            className="btn quiet min-h-11"
            disabled={!canEdit}
            onClick={() => {
              void removePlacement(selectedPlant.id).then((result) => {
                say(result, "Removed.");
                setSheet("");
              });
            }}
          >
            Remove
          </button>
        </FormPopup>
      ) : null}

      {sheet === "mark" && selectedPlant ? (
        <FormPopup title="Mark planted" onClose={() => setSheet("")}>
          <TextField label="Planted on" value={plantedOn} onChange={setPlantedOn} type="date" />
          <button
            type="button"
            className="btn min-h-11"
            disabled={!canEdit}
            onClick={() => {
              const row = copyPlacement(selectedPlant);
              applyPlanted(row, row.plantingId || placingPlanting || row.id, plantedOn);
              void upsertPlacement(row).then((result) => {
                say(result, "Marked planted.");
                setSheet("");
              });
            }}
          >
            Mark planted
          </button>
          <button
            type="button"
            className="btn quiet min-h-11"
            disabled={!canEdit}
            onClick={() => {
              const row = copyPlacement(selectedPlant);
              applyRemoved(row, plantedOn);
              void upsertPlacement(row).then((result) => {
                say(result, "Marked removed.");
                setSheet("");
              });
            }}
          >
            Mark removed
          </button>
        </FormPopup>
      ) : null}

      {sheet === "group" ? (
        <FormPopup title="Group" onClose={() => setSheet("")}>
          <p className="text-muted">Select plants of one type, then save a grid on the bed.</p>
        </FormPopup>
      ) : null}

      {sheet === "measure" ? (
        <FormPopup title="Measure" onClose={() => setSheet("")}>
          <p className="text-muted">Double-tap an edge after you know a real length, then type it on Shape.</p>
        </FormPopup>
      ) : null}

      <LayoutSaver areaId={chosen} year={year} userId={session.data ?? placements[0]?.userId ?? ""} canEdit={canEdit} onSaved={refresh} />
    </div>
  );
}

function LayoutSaver({
  areaId,
  year,
  userId,
  canEdit,
  onSaved,
}: {
  areaId: string;
  year: number;
  userId: string;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  if (!canEdit) return null;
  return (
    <form
      className="card mt-4 max-w-lg"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim() || !userId) return;
        void upsertLayout({
          id: crypto.randomUUID(),
          userId,
          areaId,
          seasonYear: year,
          name: name.trim(),
          note: "",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: "",
        }).then((result) => {
          if (result.ok) {
            setName("");
            onSaved();
          }
        });
      }}
    >
      <TextField label="Save layout as" value={name} onChange={setName} />
      <button type="submit" className="btn min-h-11">
        Save layout
      </button>
    </form>
  );
}
