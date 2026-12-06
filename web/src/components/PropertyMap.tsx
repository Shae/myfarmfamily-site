"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FormPopup } from "@/components/FormPopup";
import { propertyMapDeleteCopy } from "@/lib/delete-copy";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { Switch } from "@/components/Switch";
import { TextField } from "@/components/TextField";
import { loadAreas, loadLocations, textOf } from "@/lib/farm-records";
import { MapEditSession } from "@/lib/property-map-history";
import { pickShape } from "@/lib/property-map-hit";
import { snapPoint } from "@/lib/property-map-snap";
import {
  clampTranslate,
  drawnImageRect,
  fitCamera,
  fitScale,
  OVERLAP_PX_DEFAULT,
  panBy,
  pinchStep,
  persistDeg,
  refitRelative,
  screenToNorm,
  zoomAboutCursor,
} from "@/lib/property-map-zoom";
import { bindWheelZoom } from "@/lib/canvas-wheel";
import { mapColorCss, mapColorOptions, normalizeMapColor } from "@/lib/property-map-colors";
import {
  ensureMapArea,
  ensurePropertyMap,
  loadPropertyMap,
  removeMapShape,
  mapShapeUnchanged,
  saveMapShape,
  savePropertyMapMeta,
  uploadPropertyMapImage,
  type MapShape,
} from "@/lib/property-map";
import { copyRing, mapPt, type MapPt } from "@/lib/property-geom";

function shapeSnapshot(shape: { kind: string; name: string; color: string; locked: boolean; areaId: string; points: { x: number; y: number }[] }) {
  return {
    kind: shape.kind,
    name: shape.name,
    color: shape.color,
    locked: shape.locked,
    areaId: shape.areaId,
    points: shape.points.map((point) => ({ x: point.x, y: point.y })),
  };
}

export function PropertyMapView() {
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const [placeId, setPlaceId] = useState("");
  const [kind, setKind] = useState<MapShape["kind"]>("area");
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [areaId, setAreaId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [sheet, setSheet] = useState<"shape" | "scale" | "">("");
  const [dropShapeId, setDropShapeId] = useState("");
  const [message, setMessage] = useState("");
  const [snap, setSnap] = useState(true);
  const [spaceDown, setSpaceDown] = useState(false);
  const [cam, setCam] = useState({ scale: 1, rot: 0, tx: 0, ty: 0 });
  const session = useRef(new MapEditSession());
  const canvas = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef({ dist: 0, rot: 0 });
  const drag = useRef<{
    kind: "pan" | "vertex" | "shape";
    index: number;
    last: { x: number; y: number };
    origin?: { kind: string; name: string; color: string; locked: boolean; areaId: string; points: { x: number; y: number }[] };
  } | null>(null);
  const client = useQueryClient();
  const chosen = placeId || String(places.data?.rows[0]?.id ?? "");
  const map = useQuery({
    queryKey: ["property-map", chosen],
    queryFn: () => loadPropertyMap(chosen),
    enabled: Boolean(chosen),
  });
  const [view, setView] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [, bump] = useState(0);
  function redraw() {
    bump((n) => n + 1);
  }
  const canEdit = Boolean(map.data?.canEdit);
  const imageW = Math.max(1, map.data?.width || natural.w || 1000);
  const imageH = Math.max(1, map.data?.height || natural.h || 750);

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) return;
      setView({ w: box.width, h: box.height });
    });
    ro.observe(node);
    const start = node.getBoundingClientRect();
    setView({ w: start.width, h: start.height });
    return () => ro.disconnect();
  }, []);

  const mapKey = `${map.data?.id ?? ""}:${imageW}x${imageH}`;
  const fittedKey = useRef("");

  useEffect(() => {
    if (!map.data) return;
    session.current.shapes = map.data.shapes.map((shape) => ({
      id: shape.id,
      kind: shape.kind,
      name: shape.name,
      points: shape.points.map((p) => mapPt(p.x, p.y)),
      pointsRaw: copyRing(shape.pointsRaw),
      areaId: shape.areaId,
      typeId: shape.typeId,
      color: shape.color,
      locked: shape.locked,
      labelDx: shape.labelDx,
      labelDy: shape.labelDy,
      geomKind: shape.geomKind,
      geomParams: JSON.stringify(shape.geomParams ?? {}),
      sort: shape.sort,
    }));
    session.current.history.clear();
    fittedKey.current = "";
    redraw();
  }, [map.data]);

  const viewRef = useRef(view);
  useEffect(() => {
    if (view.w < 8 || view.h < 8) return;
    const fitted = fitCamera(view.w, view.h, imageW, imageH);
    if (fittedKey.current !== mapKey) {
      fittedKey.current = mapKey;
      viewRef.current = view;
      setCam({ scale: fitted.scale, rot: map.data?.viewRotationDeg || 0, tx: fitted.tx, ty: fitted.ty });
      return;
    }
    const prev = viewRef.current;
    viewRef.current = view;
    if (prev.w < 8 || prev.h < 8 || (prev.w === view.w && prev.h === view.h)) return;
    setCam((cur) => {
      const next = refitRelative(prev.w, prev.h, view.w, view.h, imageW, imageH, cur.scale, cur.rot, cur.tx, cur.ty);
      return { ...cur, scale: next.scale, tx: next.tx, ty: next.ty };
    });
  }, [view, imageW, imageH, mapKey, map.data?.viewRotationDeg]);

  function refresh() {
    void client.invalidateQueries({ queryKey: ["property-map", chosen] });
  }

  function toNorm(clientX: number, clientY: number): MapPt {
    const box = canvas.current?.getBoundingClientRect();
    const x = clientX - (box?.left ?? 0);
    const y = clientY - (box?.top ?? 0);
    const n = screenToNorm(x, y, imageW, imageH, cam.scale, cam.rot, cam.tx, cam.ty);
    return mapPt(Math.min(1, Math.max(0, n.x)), Math.min(1, Math.max(0, n.y)));
  }

  const onKey = useCallback(
    (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code === "Space") {
        setSpaceDown(event.type === "keydown");
        event.preventDefault();
      }
      if (event.type !== "keydown") return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) session.current.redo();
        else session.current.undo();
        redraw();
        return;
      }
      if (!canEdit) return;
      if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
        event.preventDefault();
        setDropShapeId(selectedId);
        return;
      }
      const step = (event.shiftKey ? 0.01 : 0.002) * (event.key.startsWith("Arrow") ? 1 : 0);
      if (!step || !selectedId) return;
      const shape = session.current.shapes.find((row) => row.id === selectedId);
      if (!shape || shape.locked) return;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      session.current.push();
      shape.points = shape.points.map((p) => mapPt(p.x + dx, p.y + dy));
      redraw();
      void saveMapShape({ mapId: map.data?.id ?? "", id: shape.id, kind: shape.kind, name: shape.name, points: shape.points, color: shape.color, locked: shape.locked, areaId: shape.areaId });
    },
    [canEdit, selectedId, cam, map.data?.id],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [onKey]);

  const onWheel = useRef<(event: WheelEvent) => void>(() => {});
  onWheel.current = (event: WheelEvent) => {
    const box = canvas.current?.getBoundingClientRect();
    if (!box) return;
    const fit = fitScale(box.width, box.height, imageW, imageH);
    const next = zoomAboutCursor(event.clientX - box.left, event.clientY - box.top, event.deltaY < 0 ? 1.12 : 1 / 1.12, imageW, imageH, cam.scale, cam.rot, cam.tx, cam.ty, fit);
    const clamped = clampTranslate(box.width, box.height, imageW, imageH, next.scale, cam.rot, next.tx, next.ty, OVERLAP_PX_DEFAULT);
    setCam({ scale: next.scale, rot: cam.rot, tx: clamped.tx, ty: clamped.ty });
  };

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    return bindWheelZoom(node, (event) => onWheel.current(event));
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (event.button === 1 || spaceDown) {
      drag.current = { kind: "pan", index: -1, last: { x: event.clientX, y: event.clientY } };
      return;
    }
    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), rot: Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) };
      return;
    }
    const n = toNorm(event.clientX, event.clientY);
    const cands = session.current.shapes.map((s) => ({ id: s.id, locked: s.locked, ring: s.points }));
    const hit = pickShape(cands, selectedId, n.x, n.y, 0.01);
    if (hit) {
      setSelectedId(hit);
      const shape = session.current.shapes.find((s) => s.id === hit);
      if (shape) {
        setName(shape.name);
        setKind(shape.kind === "building" || shape.kind === "area" ? shape.kind : "property");
        setColor(normalizeMapColor(shape.color));
        setAreaId(shape.areaId);
        setSheet("shape");
        const vi = shape.points.findIndex((p) => Math.hypot(p.x - n.x, p.y - n.y) < 0.02);
        drag.current = { kind: vi >= 0 ? "vertex" : "shape", index: vi, last: n, origin: shapeSnapshot(shape) };
      }
      return;
    }
    if (!canEdit) return;
    session.current.addPoint(n.x, n.y);
    if (snap) {
      const last = session.current.draft[session.current.draft.length - 1];
      const snapped = snapPoint(last, session.current.shapes.map((s) => s.points), 0.02);
      last.x = snapped.x;
      last.y = snapped.y;
    }
    redraw();
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const box = canvas.current?.getBoundingClientRect();
      if (box && pinch.current.dist > 0) {
        const fit = fitScale(box.width, box.height, imageW, imageH);
        const focus = { x: (pts[0].x + pts[1].x) / 2 - box.left, y: (pts[0].y + pts[1].y) / 2 - box.top };
        const next = pinchStep(imageW, imageH, fit, cam.scale, cam.rot, cam.tx, cam.ty, focus.x, focus.y, focus.x, focus.y, dist / pinch.current.dist, ((ang - pinch.current.rot) * 180) / Math.PI);
        setCam({ scale: next.scale, rot: next.rotDeg, tx: next.tx, ty: next.ty });
        pinch.current = { dist, rot: ang };
      }
      return;
    }
    const action = drag.current;
    if (!action) return;
    if (action.kind === "pan") {
      const box = canvas.current?.getBoundingClientRect();
      const dx = event.clientX - action.last.x;
      const dy = event.clientY - action.last.y;
      action.last = { x: event.clientX, y: event.clientY };
      setCam((cur) => {
        if (!box) return { ...cur, tx: cur.tx + dx, ty: cur.ty + dy };
        const fit = fitScale(box.width, box.height, imageW, imageH);
        const next = panBy(dx, dy, box.width, box.height, imageW, imageH, cur.scale, cur.rot, cur.tx, cur.ty, fit, OVERLAP_PX_DEFAULT);
        return { ...cur, tx: next.tx, ty: next.ty };
      });
      return;
    }
    if (!canEdit) return;
    const n = toNorm(event.clientX, event.clientY);
    const shape = session.current.shapes.find((s) => s.id === selectedId);
    if (!shape || shape.locked) return;
    const dx = n.x - action.last.x;
    const dy = n.y - action.last.y;
    if (action.kind === "vertex" && action.index >= 0) {
      let p = mapPt(shape.points[action.index].x + dx, shape.points[action.index].y + dy);
      if (snap) p = snapPoint(p, session.current.shapes.map((s) => s.points), 0.015, session.current.shapes.indexOf(shape), action.index);
      shape.points[action.index] = p;
    } else {
      shape.points = shape.points.map((p) => mapPt(p.x + dx, p.y + dy));
    }
    action.last = n;
    redraw();
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    const action = drag.current;
    drag.current = null;
    if (!canEdit || !action || action.kind === "pan") return;
    const shape = session.current.shapes.find((s) => s.id === selectedId);
    if (shape && map.data?.id && action.origin && mapShapeUnchanged(action.origin, shapeSnapshot(shape))) return;
    if (shape && map.data?.id) {
      void saveMapShape({ mapId: map.data.id, id: shape.id, kind: shape.kind, name: shape.name, points: shape.points, color: shape.color, locked: shape.locked, areaId: shape.areaId });
    }
  }

  const selected = session.current.shapes.find((s) => s.id === selectedId);
  const photo = drawnImageRect(imageW, imageH, cam.scale, cam.tx, cam.ty);

  return (
    <div data-screen="property-map" className="mff-designer flex min-h-[70dvh] flex-col md:min-h-[calc(100dvh-8rem)]">
      <h1 className="mt-0 text-3xl font-bold">Property map</h1>
      <p className="text-muted">Draw Places and Areas on the map image. Scroll to zoom about the cursor. Space or the middle button pans. Snap keeps corners lined up.</p>
      <QueryState query={places} label="places" />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <SelectField
          label="Place"
          value={chosen}
          onChange={(value) => {
            setPlaceId(value);
            session.current.draft = [];
          }}
          options={(places.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Place") }))}
        />
        <SelectField
          label="Kind"
          value={kind}
          onChange={(value) => setKind(value === "building" || value === "area" ? value : "property")}
          options={[
            { value: "property", label: "Property line" },
            { value: "building", label: "Building" },
            { value: "area", label: "Area" },
          ]}
        />
        <div className="mff-map-tools">
          <button
            type="button"
            className="mff-tool-btn"
            aria-label="Undo"
            disabled={!canEdit || !session.current.canUndo()}
            onClick={() => {
              session.current.undo();
              redraw();
            }}
          >
            ↶
          </button>
          <button
            type="button"
            className="mff-tool-btn"
            aria-label="Redo"
            disabled={!canEdit || !session.current.canRedo()}
            onClick={() => {
              session.current.redo();
              redraw();
            }}
          >
            ↷
          </button>
        </div>
        <Switch label="Snap" checked={snap} onChange={setSnap} />
      </div>
      {map.data?.error ? <p className="card">{map.data.error}</p> : null}
      {!canEdit ? <p className="text-muted">This key can look at the map. It cannot change it.</p> : null}
      <div
        ref={canvas}
        className="relative min-h-[28rem] flex-1 overflow-hidden rounded-xl border border-[var(--mff-stroke)] bg-[var(--mff-track)] touch-none md:min-h-[calc(100dvh-18rem)]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="pointer-events-none absolute"
          style={{
            left: photo.x,
            top: photo.y,
            width: photo.w,
            height: photo.h,
            transform: cam.rot ? `rotate(${cam.rot}deg)` : undefined,
            transformOrigin: "center center",
          }}
        >
          {map.data?.imageUrl ? (
            <img
              src={map.data.imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full"
              style={{ objectFit: "fill" }}
              onLoad={(event) => {
                if (map.data?.width && map.data?.height) return;
                const img = event.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNatural({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
            />
          ) : (
            <div className="absolute inset-0 bg-[var(--mff-moss)]" />
          )}
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            {session.current.shapes.map((shape) => {
              const fill = mapColorCss(shape.color);
              return (
                <polygon
                  key={shape.id}
                  points={shape.points.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill={fill}
                  fillOpacity={shape.id === selectedId ? 0.4 : 0.25}
                  stroke={fill}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={shape.id === selectedId ? 3 : 2}
                >
                  <title>{shape.name}</title>
                </polygon>
              );
            })}
            {session.current.draft.length ? (
              <polyline
                points={session.current.draft.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke="var(--mff-ink)"
                vectorEffect="non-scaling-stroke"
                strokeWidth="2"
              />
            ) : null}
            {session.current.draft.map((p, i) => (
              <circle key={`d-${i}`} cx={p.x} cy={p.y} r={6 / Math.max(photo.w, 1)} fill="var(--mff-ink)" />
            ))}
          </svg>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn min-h-11"
          disabled={!canEdit || session.current.draft.length < 3}
          onClick={() => {
            void ensurePropertyMap(chosen).then(async (ready) => {
              if (!ready.ok) {
                setMessage(ready.message);
                return;
              }
              if (!ready.id) {
                setMessage("Couldn't open a map for that Place.");
                return;
              }
              const saved = await saveMapShape({ mapId: ready.id, kind, name: name.trim() || "Shape", points: session.current.draft, color, areaId });
              setMessage(saved.ok ? "Shape saved." : saved.message);
              if (saved.ok) {
                session.current.draft = [];
                refresh();
              }
            });
          }}
        >
          Save shape
        </button>
        <button type="button" className="btn quiet min-h-11" disabled={!canEdit} onClick={() => { session.current.draft = []; redraw(); }}>
          Clear draft
        </button>
        <label className="btn quiet min-h-11">
          Map photo
          <input
            type="file"
            accept="image/jpeg"
            className="sr-only"
            disabled={!canEdit}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void uploadPropertyMapImage(chosen, file).then(async (result) => {
                if (!result.ok) {
                  setMessage(result.message);
                  return;
                }
                if (!result.path) {
                  setMessage("Couldn't save that photo.");
                  return;
                }
                const ready = await ensurePropertyMap(chosen);
                if (!ready.ok) {
                  setMessage(ready.message);
                  return;
                }
                if (!ready.id) {
                  setMessage("Couldn't open a map for that Place.");
                  return;
                }
                const saved = await savePropertyMapMeta({
                  id: ready.id,
                  locationId: chosen,
                  userId: map.data?.userId || "",
                  imagePath: result.path,
                  width: imageW,
                  height: imageH,
                  viewRotationDeg: persistDeg(cam.rot),
                });
                setMessage(saved.ok ? "Photo saved." : saved.message);
                if (saved.ok) refresh();
              });
            }}
          />
        </label>
      </div>
      {message ? <p>{message}</p> : null}

      {sheet === "shape" && selected ? (
        <FormPopup title={selected.name || "Shape"} onClose={() => setSheet("")}>
          <TextField label="Name" value={name} onChange={setName} />
          <SelectField
            label="Kind"
            value={kind}
            onChange={(value) => setKind(value === "building" || value === "area" ? value : "property")}
            options={[
              { value: "property", label: "Property line" },
              { value: "building", label: "Building" },
              { value: "area", label: "Area" },
            ]}
          />
          <SelectField label="Color" value={color} onChange={setColor} options={mapColorOptions()} />
          <SelectField
            label="Linked Area"
            value={areaId}
            onChange={setAreaId}
            options={[{ value: "", label: "None" }, ...(areas.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Area") }))]}
          />
          <button
            type="button"
            className="btn min-h-11"
            disabled={!canEdit || !map.data?.id}
            onClick={() => {
              selected.name = name.trim() || selected.name;
              selected.kind = kind;
              selected.color = color;
              selected.areaId = areaId;
              void saveMapShape({ mapId: map.data!.id, id: selected.id, kind, name: selected.name, points: selected.points, color, areaId, locked: selected.locked }).then((result) => {
                setMessage(result.ok ? "Shape saved." : result.message);
                if (result.ok) {
                  setSheet("");
                  refresh();
                }
              });
            }}
          >
            Save
          </button>
          <button
            type="button"
            className="btn quiet min-h-11"
            disabled={!canEdit}
            onClick={() => {
              selected.locked = !selected.locked;
              redraw();
              if (map.data?.id) {
                void saveMapShape({ mapId: map.data.id, id: selected.id, kind: selected.kind, name: selected.name, points: selected.points, color: selected.color, locked: selected.locked, areaId: selected.areaId });
              }
            }}
          >
            {selected.locked ? "Unlock" : "Lock"}
          </button>
          {kind === "area" ? (
            <button
              type="button"
              className="btn quiet min-h-11"
              disabled={!canEdit}
              onClick={() => {
                void ensureMapArea({
                  locationId: chosen,
                  areaId: areaId || undefined,
                  name: name.trim() || selected.name,
                  typeId: "area_garden",
                  icon: "ic_area_garden",
                }).then((result) => {
                  setMessage(result.ok ? "Area linked." : result.message);
                  if (result.ok && result.id) setAreaId(result.id);
                });
              }}
            >
              Ensure Area
            </button>
          ) : null}
          <button
            type="button"
            className="btn quiet min-h-11"
            disabled={!canEdit}
            onClick={() => setDropShapeId(selected.id)}
          >
            Remove
          </button>
        </FormPopup>
      ) : null}
      {dropShapeId ? (
        <ConfirmDelete
          title={propertyMapDeleteCopy(session.current.shapes.find((shape) => shape.id === dropShapeId)?.name ?? "").title}
          message={propertyMapDeleteCopy(session.current.shapes.find((shape) => shape.id === dropShapeId)?.name ?? "").message}
          onClose={() => setDropShapeId("")}
          onConfirm={() => {
            const id = dropShapeId;
            setDropShapeId("");
            void removeMapShape(id).then((result) => {
              setMessage(result.ok ? "Removed." : result.message);
              if (sheet === "shape") setSheet("");
              if (result.ok) refresh();
            });
          }}
        />
      ) : null}
    </div>
  );
}
