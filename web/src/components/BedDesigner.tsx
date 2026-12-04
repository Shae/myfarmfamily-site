"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { QueryState } from "@/components/QueryState";
import { insideOutline, loadBed, placeOnBed, rectOutline, removeBedDot, saveBedOutline } from "@/lib/bed-designer";
import { loadAreas, loadPlantTypes, textOf } from "@/lib/farm-records";

export function BedDesigner() {
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const types = useQuery({ queryKey: ["plant-types"], queryFn: loadPlantTypes });
  const [areaId, setAreaId] = useState("");
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [width, setWidth] = useState("96");
  const [height, setHeight] = useState("48");
  const [typeId, setTypeId] = useState("");
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  const chosen = areaId || String(areas.data?.rows[0]?.id ?? "");
  const bed = useQuery({
    queryKey: ["bed", chosen, year],
    queryFn: () => loadBed(chosen, year),
    enabled: Boolean(chosen),
  });
  const outline = bed.data?.outline;

  function refresh() {
    void client.invalidateQueries({ queryKey: ["bed", chosen, year] });
  }

  return (
    <div data-screen="bed-designer">
      <h1 className="mt-0 text-3xl font-bold">Bed designer</h1>
      <p className="text-muted">Draw the bed in inches, then tap inside it to place a plant for this year.</p>
      <QueryState query={areas} label="areas" />
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="text-sm">
          Area
          <select className="ml-2 rounded-lg border border-black/10 bg-paper px-2 py-1" value={chosen} onChange={(event) => setAreaId(event.target.value)}>
            {(areas.data?.rows ?? []).map((row) => (
              <option key={String(row.id)} value={String(row.id)}>{textOf(row, ["name"], "Area")}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Year
          <input type="number" className="ml-2 w-24 rounded-lg border border-black/10 bg-paper px-2 py-1" value={year} onChange={(event) => setYear(Number(event.target.value) || year)} />
        </label>
      </div>
      {bed.data?.error ? <p className="card">{bed.data.error}</p> : null}
      <form
        className="card mb-4 max-w-lg"
        onSubmit={(event) => {
          event.preventDefault();
          if (!chosen) return;
          const next = rectOutline(Number(width), Number(height));
          void saveBedOutline(chosen, next).then((result) => {
            setMessage(result.ok ? `Bed is ${next.w} by ${next.h} inches.` : result.message);
            if (result.ok) refresh();
          });
        }}
      >
        <h2 className="mt-0 text-lg">Rectangle</h2>
        <div className="flex gap-2">
          <input value={width} onChange={(event) => setWidth(event.target.value)} aria-label="Width in inches" className="w-28 rounded-lg border border-black/10 bg-paper px-3 py-2" />
          <input value={height} onChange={(event) => setHeight(event.target.value)} aria-label="Height in inches" className="w-28 rounded-lg border border-black/10 bg-paper px-3 py-2" />
          <button type="submit" className="btn">Save bed</button>
        </div>
      </form>
      <label className="mb-3 block max-w-lg text-sm">
        Plant to place
        <select className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" value={typeId} onChange={(event) => setTypeId(event.target.value)}>
          <option value="">Choose a plant type</option>
          {(types.data?.rows ?? []).map((row) => (
            <option key={String(row.id)} value={String(row.id)}>{textOf(row, ["name"], "Plant")}</option>
          ))}
        </select>
      </label>
      {outline ? (
        <svg
          viewBox={`0 0 ${outline.w} ${outline.h}`}
          className="max-h-[28rem] w-full rounded-xl border border-black/10 bg-[#f6f1e6]"
          role="img"
          aria-label="Bed"
          onClick={(event) => {
            if (!chosen || !typeId) {
              setMessage("Choose a plant type, then tap the bed.");
              return;
            }
            const svg = event.currentTarget;
            const ctm = svg.getScreenCTM();
            if (!ctm) return;
            const point = svg.createSVGPoint();
            point.x = event.clientX;
            point.y = event.clientY;
            const mapped = point.matrixTransform(ctm.inverse());
            if (!insideOutline(outline, mapped.x, mapped.y)) {
              setMessage("Tap inside the bed.");
              return;
            }
            const type = (types.data?.rows ?? []).find((row) => String(row.id) === typeId);
            void placeOnBed({ areaId: chosen, year, typeId, label: textOf(type ?? {}, ["name"]), x: mapped.x, y: mapped.y }).then((result) => {
              setMessage(result.ok ? "Plant placed." : result.message);
              if (result.ok) refresh();
            });
          }}
        >
          <polygon points={outline.points.map((point) => `${point.x},${point.y}`).join(" ")} fill="#d7e7c8" stroke="#2f6b3a" strokeWidth={Math.max(outline.w, outline.h) / 80} />
          {(bed.data?.dots ?? []).map((dot) => (
            <circle key={dot.id} cx={dot.x} cy={dot.y} r={Math.max(outline.w, outline.h) / 40} fill="#6b3a2f">
              <title>{dot.label || dot.status}</title>
            </circle>
          ))}
        </svg>
      ) : (
        <p className="card">This Area has no bed yet. Save a rectangle to start.</p>
      )}
      <ul className="mt-4 grid gap-2 p-0">
        {(bed.data?.dots ?? []).map((dot) => (
          <li key={dot.id} className="card list-none">
            {dot.label || "Plant"} · {Math.round(dot.x)} in, {Math.round(dot.y)} in · {dot.status}
            <button type="button" className="chip ml-2" onClick={() => void removeBedDot(dot.id).then((result) => { setMessage(result.ok ? "Removed." : result.message); if (result.ok) refresh(); })}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {message ? <p>{message}</p> : null}
    </div>
  );
}
