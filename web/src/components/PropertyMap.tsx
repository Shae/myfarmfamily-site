"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { loadLocations, textOf } from "@/lib/farm-records";
import { ensurePropertyMap, loadPropertyMap, removeMapShape, saveMapShape, type MapPoint, type MapShape } from "@/lib/property-map";

const STROKE: Record<MapShape["kind"], string> = {
  property: "var(--mff-accent)",
  building: "var(--mff-ink)",
  area: "var(--mff-leaf)",
};

export function PropertyMapView() {
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const [placeId, setPlaceId] = useState("");
  const [kind, setKind] = useState<MapShape["kind"]>("area");
  const [name, setName] = useState("");
  const [draft, setDraft] = useState<MapPoint[]>([]);
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  const chosen = placeId || String(places.data?.rows[0]?.id ?? "");
  const map = useQuery({
    queryKey: ["property-map", chosen],
    queryFn: () => loadPropertyMap(chosen),
    enabled: Boolean(chosen),
  });

  function refresh() {
    void client.invalidateQueries({ queryKey: ["property-map", chosen] });
  }

  return (
    <div data-screen="property-map">
      <h1 className="mt-0 text-3xl font-bold">Property map</h1>
      <p className="text-muted">Shapes sit on the Place photo in the same 0 to 1 space the My Farm Family app uses. A new photo is still added on a phone.</p>
      <QueryState query={places} label="places" />
      <SelectField
        label="Place"
        value={chosen}
        onChange={(value) => {
          setPlaceId(value);
          setDraft([]);
        }}
        options={(places.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Place") }))}
      />
      {map.data?.error ? <p className="card">{map.data.error}</p> : null}
      <div className="relative max-w-3xl overflow-hidden rounded-xl border border-[var(--mff-stroke)] bg-[var(--mff-track)]">
        {map.data?.imageUrl ? <img src={map.data.imageUrl} alt="" className="block w-full" /> : <div className="aspect-[4/3] w-full" />}
        <svg
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          onClick={(event) => {
            const svg = event.currentTarget;
            const ctm = svg.getScreenCTM();
            if (!ctm) return;
            const point = svg.createSVGPoint();
            point.x = event.clientX;
            point.y = event.clientY;
            const mapped = point.matrixTransform(ctm.inverse());
            setDraft((current) => [...current, { x: mapped.x, y: mapped.y }]);
          }}
        >
          {(map.data?.shapes ?? []).map((shape) => (
            <polygon key={shape.id} points={shape.points.map((point) => `${point.x},${point.y}`).join(" ")} fill={STROKE[shape.kind]} fillOpacity="0.25" stroke={STROKE[shape.kind]} strokeWidth="0.008">
              <title>{shape.name}</title>
            </polygon>
          ))}
          {draft.length > 0 ? <polyline points={draft.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="var(--mff-ink)" strokeWidth="0.006" /> : null}
          {draft.map((point, index) => (
            <circle key={`${point.x}-${point.y}-${index}`} cx={point.x} cy={point.y} r="0.012" fill="var(--mff-ink)" />
          ))}
        </svg>
      </div>
      <form
        className="card mt-4 max-w-lg"
        onSubmit={(event) => {
          event.preventDefault();
          if (!chosen) return;
          void ensurePropertyMap(chosen).then(async (ready) => {
            if (!ready.ok || !ready.id) {
              setMessage(ready.ok ? "Couldn't open a map for that Place." : ready.message);
              return;
            }
            const saved = await saveMapShape({ mapId: ready.id, kind, name, points: draft });
            setMessage(saved.ok ? "Shape saved." : saved.message);
            if (saved.ok) {
              setDraft([]);
              setName("");
              refresh();
            }
          });
        }}
      >
        <h2 className="mt-0 text-lg">New shape</h2>
        <p className="text-sm text-muted">{draft.length} point{draft.length === 1 ? "" : "s"} on the map.</p>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
        <SelectField
          label="Kind"
          value={kind}
          onChange={(value) => setKind(value === "building" || value === "property" ? value : "area")}
          options={[
            { value: "area", label: "Area" },
            { value: "building", label: "Building" },
            { value: "property", label: "Property line" },
          ]}
        />
        <div className="mt-2 flex gap-2">
          <button type="submit" className="btn">Save shape</button>
          <button type="button" className="btn" onClick={() => setDraft([])}>Clear points</button>
        </div>
      </form>
      <ul className="mt-4 grid gap-2 p-0">
        {(map.data?.shapes ?? []).map((shape) => (
          <li key={shape.id} className="card list-none">
            {shape.name} · {shape.kind}
            <button type="button" className="btn ml-2" onClick={() => void removeMapShape(shape.id).then((result) => { setMessage(result.ok ? "Removed." : result.message); if (result.ok) refresh(); })}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {message ? <p>{message}</p> : null}
    </div>
  );
}
