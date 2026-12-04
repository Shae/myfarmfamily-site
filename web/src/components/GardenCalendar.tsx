"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { QueryState } from "@/components/QueryState";
import {
  frostOnYear,
  frostUsable,
  loadGardenSource,
  plantingSpan,
  savePlaceFrost,
  typeBands,
  yearFraction,
  type Band,
} from "@/lib/garden-calendar";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Line = { id: string; name: string; start: string; end: string; tone: string };

export function GardenCalendar() {
  const source = useQuery({ queryKey: ["garden-calendar"], queryFn: loadGardenSource });
  const client = useQueryClient();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [placeId, setPlaceId] = useState("");
  const [spring, setSpring] = useState("");
  const [fall, setFall] = useState("");
  const [zone, setZone] = useState("");
  const [message, setMessage] = useState("");
  const data = source.data;
  const place = data?.places.find((item) => item.id === (placeId || data.places[0]?.id)) ?? data?.places[0];
  const chosenId = place?.id ?? "";

  const lines = useMemo(() => {
    if (!data || !place) return [];
    const areaIds = new Set(data.areas.filter((area) => area.locationId === place.id).map((area) => area.id));
    const types = new Map(data.types.map((type) => [type.id, type]));
    const rows: Line[] = [];
    for (const planting of data.plantings) {
      if (areaIds.size > 0 && planting.areaId && !areaIds.has(planting.areaId)) continue;
      const type = types.get(planting.typeId);
      const span = plantingSpan({
        startedOn: planting.startedOn,
        method: planting.method,
        harvestStart: planting.harvestStart,
        harvestEnd: planting.harvestEnd,
        fields: type?.fields,
      });
      if (!span || !overlaps(span.start, span.end, year)) continue;
      const name = [type?.name, planting.label].filter(Boolean).join(" · ") || "Planting";
      rows.push({ id: planting.id, name, start: span.start, end: span.end, tone: "bg-leaf" });
    }
    if (place && frostUsable(place.frost)) {
      for (const type of data.types) {
        for (const band of typeBands(type.fields, place.frost, year)) {
          if (band.kind === "harvest") continue;
          if (!overlaps(band.start, band.end, year)) continue;
          rows.push({ id: `${type.id}-${band.kind}`, name: `${type.name} · ${band.label}`, ...band, tone: toneFor(band) });
        }
      }
    }
    return rows;
  }, [data, place, year]);

  const springMark = place && frostUsable(place.frost) ? frostOnYear(place.frost.lastSpring, year) : null;
  const fallMark = place && frostUsable(place.frost) ? frostOnYear(place.frost.firstFall, year) : null;

  return (
    <div data-screen="garden-calendar">
      <h1 className="mt-0 text-3xl font-bold">Garden calendar</h1>
      <p className="text-muted">Plantings and the start, transplant, and sow windows around this Place's frost dates.</p>
      <QueryState query={source} label="the garden calendar" />
      {data?.error ? <p className="card">{data.error}</p> : null}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" className="chip" onClick={() => setYear((value) => value - 1)}>Previous</button>
        <h2 className="serif m-0 text-2xl">{year}</h2>
        <button type="button" className="chip" onClick={() => setYear((value) => value + 1)}>Next</button>
        <label className="text-sm">
          Place
          <select
            className="ml-2 rounded-lg border border-black/10 bg-paper px-2 py-1"
            value={chosenId}
            onChange={(event) => {
              setPlaceId(event.target.value);
              const next = data?.places.find((item) => item.id === event.target.value);
              setSpring(next?.frost.lastSpring ?? "");
              setFall(next?.frost.firstFall ?? "");
              setZone(next?.frost.zone ?? "");
            }}
          >
            {(data?.places ?? []).map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
      </div>
      {place ? (
        <form
          className="card mb-4 max-w-lg"
          onSubmit={(event) => {
            event.preventDefault();
            void savePlaceFrost(place, { zone, lastSpring: spring || place.frost.lastSpring, firstFall: fall || place.frost.firstFall }).then((result) => {
              setMessage(result.ok ? "Frost dates saved." : result.message);
              if (result.ok) void client.invalidateQueries({ queryKey: ["garden-calendar"] });
            });
          }}
        >
          <h2 className="mt-0 text-lg">Frost at {place.name}</h2>
          <p className="text-sm text-muted">
            {frostUsable(place.frost)
              ? `Last spring frost ${place.frost.lastSpring}, first fall frost ${place.frost.firstFall}${place.frost.zone ? `, zone ${place.frost.zone}` : ""}.`
              : "These dates are not set yet, so planting windows stay hidden."}
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input value={spring} onChange={(event) => setSpring(event.target.value)} placeholder="04-15" aria-label="Last spring frost" className="rounded-lg border border-black/10 bg-paper px-3 py-2" />
            <input value={fall} onChange={(event) => setFall(event.target.value)} placeholder="10-15" aria-label="First fall frost" className="rounded-lg border border-black/10 bg-paper px-3 py-2" />
            <input value={zone} onChange={(event) => setZone(event.target.value)} placeholder="Zone" aria-label="Zone" className="rounded-lg border border-black/10 bg-paper px-3 py-2" />
          </div>
          <button type="submit" className="btn mt-2">Save frost dates</button>
          {message ? <p>{message}</p> : null}
        </form>
      ) : null}
      <div className="card overflow-x-auto">
        <div className="mb-2 grid grid-cols-12 text-xs text-muted">
          {MONTHS.map((month) => (
            <div key={month}>{month}</div>
          ))}
        </div>
        {lines.length === 0 ? <p>Nothing on the calendar for {year}.</p> : null}
        <ul className="m-0 grid list-none gap-2 p-0">
          {lines.map((line) => {
            const left = yearFraction(line.start, year) * 100;
            const width = Math.max(1.5, (yearFraction(line.end, year) - yearFraction(line.start, year)) * 100);
            return (
              <li key={line.id}>
                <div className="text-sm">{line.name}</div>
                <div className="relative mt-1 h-3 rounded-full bg-[#efe4d4]">
                  <span className={`absolute top-0 h-3 rounded-full ${line.tone}`} style={{ left: `${left}%`, width: `${width}%` }} />
                  {springMark ? <span className="absolute top-0 h-3 w-px bg-barn" style={{ left: `${yearFraction(springMark, year) * 100}%` }} /> : null}
                  {fallMark ? <span className="absolute top-0 h-3 w-px bg-barn" style={{ left: `${yearFraction(fallMark, year) * 100}%` }} /> : null}
                </div>
                <div className="text-xs text-muted">{line.start} to {line.end}</div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function overlaps(start: string, end: string, year: number): boolean {
  return start.slice(0, 4) <= String(year) && end.slice(0, 4) >= String(year);
}

function toneFor(band: Band): string {
  if (band.kind === "start_indoors") return "bg-[#e7c56a]";
  if (band.kind === "transplant") return "bg-[#f3e6c8]";
  return "bg-leaf";
}
