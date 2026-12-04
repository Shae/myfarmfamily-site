"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { loadEventPlaces } from "@/lib/dashboard-load";
import { loadCarePlans, loadEvents, loadPets, loadPlaceNames } from "@/lib/queries";
import { dayKey, itemsForRange, monthRange, shiftMonth, type AgendaItem } from "@/lib/schedule";
import { zonedParts } from "@/lib/time";
import { QueryState } from "./QueryState";
import { saveEvent } from "@/lib/writes";

export function CalendarView() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [anchor, setAnchor] = useState(() => new Date());
  const [mode, setMode] = useState<"month" | "agenda">("month");
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const events = useQuery({ queryKey: ["events"], queryFn: loadEvents });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const links = useQuery({ queryKey: ["event-places"], queryFn: loadEventPlaces });
  const [placeId, setPlaceId] = useState("all");
  const [kind, setKind] = useState<"all" | "events" | "meds" | "harvest">("all");
  const range = monthRange(anchor, zone);
  const items = useMemo(() => {
    if (!pets.data || !plans.data || !events.data) return [];
    const all = itemsForRange(events.data, plans.data, pets.data, range.from, range.to);
    const homes = new Map(pets.data.map((pet) => [pet.id, pet.location_id]));
    return all.filter((item) => {
      if (placeId !== "all") {
        const inPlace = item.source === "event"
          ? (links.data?.[item.sourceId ?? ""] ?? []).includes(placeId)
          : Boolean(item.petId && homes.get(item.petId) === placeId);
        if (!inPlace) return false;
      }
      if (kind === "events") return item.source === "event";
      if (kind === "meds") return item.kind.trim().toLowerCase() === "med";
      if (kind === "harvest") return item.kind.trim().toLowerCase() === "harvest";
      return true;
    });
  }, [pets.data, plans.data, events.data, range.from, range.to, placeId, links.data, kind]);
  const byDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const item of items) {
      const key = dayKey(item.at, zone);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [items, zone]);
  const cells = useMemo(() => monthCells(anchor, zone), [anchor, zone]);

  return (
    <div data-screen="calendar">
      <h1 className="mt-0 text-3xl font-bold">Calendar</h1>
      <p className="text-muted">
        Events and pet schedules. A dose that repeats only after it&apos;s logged shows its rule, not a full forecast.
        Reminders still fire from the phone.
      </p>
      <QueryState query={events} label="the calendar" />
      <label className="mb-3 block">
        Place
        <select className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2" value={placeId} onChange={(event) => setPlaceId(event.target.value)}>
          <option value="all">All places</option>
          {(places.data?.places ?? []).map((place) => (
            <option key={place.id} value={place.id}>{place.name}</option>
          ))}
        </select>
      </label>
      <EventForm />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className="chip" onClick={() => setAnchor(shiftMonth(anchor, -1, zone))}>
            Previous
          </button>
          <h2 className="serif m-0 text-2xl">{range.label}</h2>
          <button type="button" className="chip" onClick={() => setAnchor(shiftMonth(anchor, 1, zone))}>
            Next
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "events", "meds", "harvest"] as const).map((value) => (
            <button key={value} type="button" className={kind === value ? "chip on" : "chip"} onClick={() => setKind(value)}>
              {value === "all" ? "All" : value === "events" ? "Events" : value === "meds" ? "Medications" : "Harvest"}
            </button>
          ))}
          <button type="button" className={mode === "month" ? "chip on" : "chip"} onClick={() => setMode("month")}>
            Month
          </button>
          <button type="button" className={mode === "agenda" ? "chip on" : "chip"} onClick={() => setMode("agenda")}>
            Agenda
          </button>
        </div>
      </div>
      <p className="text-sm text-muted">
        <span className="mr-3 inline-block h-2 w-2 rounded-full bg-leaf" /> Events
        <span className="ml-4 mr-3 inline-block h-2 w-2 rounded-full bg-barn" /> Care
      </p>
      {mode === "month" ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[720px] grid-cols-7 gap-px bg-[#e6dccb] text-sm">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="bg-cream px-2 py-1 font-semibold text-muted">
                {day}
              </div>
            ))}
            {cells.map((cell) => (
              <div key={cell.key} className={`min-h-28 bg-paper p-1.5 ${cell.inMonth ? "" : "opacity-40"}`}>
                <div className="text-xs text-muted">{cell.day}</div>
                {(byDay.get(cell.key) ?? []).slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="mt-1 truncate rounded px-1 text-xs text-white"
                    style={{ background: item.color }}
                    title={item.title}
                  >
                    {item.title}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <ul className="space-y-2 p-0">
          {items.map((item) => (
            <li key={item.id} className="card list-none">
              <strong>{item.title}</strong>
              <div className="text-sm text-muted">
                {new Intl.DateTimeFormat("en-US", {
                  timeZone: zone,
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: item.allDay ? undefined : "numeric",
                  minute: item.allDay ? undefined : "2-digit",
                }).format(item.at)}
                {item.detail ? ` · ${item.detail}` : ""}
              </div>
            </li>
          ))}
          {items.length === 0 && !events.isLoading ? <li className="list-none">Nothing this month.</li> : null}
        </ul>
      )}
    </div>
  );
}

function monthCells(anchor: Date, zone: string): Array<{ key: string; day: number; inMonth: boolean }> {
  const parts = zonedParts(anchor, zone);
  const firstUtc = new Date(Date.UTC(parts.year, parts.month - 1, 1));
  const lead = firstUtc.getUTCDay();
  const count = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
  const cells: Array<{ key: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < lead; i += 1) {
    const date = new Date(Date.UTC(parts.year, parts.month - 1, 1 - (lead - i)));
    cells.push({ key: date.toISOString().slice(0, 10), day: date.getUTCDate(), inMonth: false });
  }
  for (let day = 1; day <= count; day += 1) {
    const date = new Date(Date.UTC(parts.year, parts.month - 1, day));
    cells.push({ key: date.toISOString().slice(0, 10), day, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const extra = cells.length - lead - count + 1;
    const date = new Date(Date.UTC(parts.year, parts.month - 1, count + extra));
    cells.push({ key: date.toISOString().slice(0, 10), day: date.getUTCDate(), inMonth: false });
  }
  return cells;
}

function EventForm() {
  const client = useQueryClient();
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const [summary, setSummary] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [locationId, setLocationId] = useState("");
  const [message, setMessage] = useState("");
  return (
    <form
      className="card mb-4 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const iso = startsAt ? new Date(startsAt).toISOString() : "";
        void saveEvent({ summary, startsAt: iso, locationId: locationId || undefined }).then((result) => {
          setMessage(result.ok ? "Saved." : result.message);
          if (result.ok) {
            void client.invalidateQueries({ queryKey: ["events"] });
            void client.invalidateQueries({ queryKey: ["dashboard"] });
          }
        });
      }}
    >
      <label>
        Event
        <input value={summary} onChange={(event) => setSummary(event.target.value)} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2" />
      </label>
      <label>
        Starts
        <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2" />
      </label>
      <label>
        Place
        <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="mt-1 block rounded-lg border border-black/10 bg-paper px-3 py-2">
          <option value="">Whole account</option>
          {(places.data?.places ?? []).map((place) => (
            <option key={place.id} value={place.id}>{place.name}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn">Add event</button>
      {message ? <span className="text-sm">{message}</span> : null}
    </form>
  );
}
