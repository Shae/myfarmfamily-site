"use client";

import { useMemo, useState } from "react";
import { googleCalendarUrl, type IcsEvent } from "@/lib/ics";
import { dayKey } from "@/lib/schedule";
import { zonedParts, zonedTimeToUtc } from "@/lib/time";

const ZONE = "America/Chicago";

function monthLabel(anchor: Date): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: ZONE, month: "long", year: "numeric" }).format(anchor);
}

function eventStart(event: IcsEvent): Date {
  if (event.allDay) return new Date(`${event.startsAt.slice(0, 10)}T12:00:00Z`);
  return new Date(event.startsAt);
}

export function EventsBoard({ events }: { events: IcsEvent[] }) {
  const [anchor, setAnchor] = useState(() => new Date());
  const [mode, setMode] = useState<"month" | "agenda">("month");
  const parts = zonedParts(anchor, ZONE);
  const grid = useMemo(() => buildGrid(parts.year, parts.month), [parts.year, parts.month]);
  const byDay = useMemo(() => {
    const map = new Map<string, IcsEvent[]>();
    for (const event of events) {
      const key = event.allDay ? event.startsAt.slice(0, 10) : dayKey(eventStart(event), ZONE);
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const upcoming = [...events].sort((a, b) => eventStart(a).getTime() - eventStart(b).getTime());

  return (
    <div data-screen="events">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className="chip" onClick={() => setAnchor(shift(anchor, -1))}>
            Previous
          </button>
          <h2 className="serif m-0 text-2xl">{monthLabel(anchor)}</h2>
          <button type="button" className="chip" onClick={() => setAnchor(shift(anchor, 1))}>
            Next
          </button>
        </div>
        <div className="flex gap-2" role="group" aria-label="Calendar layout">
          <button type="button" className={mode === "month" ? "chip on" : "chip"} onClick={() => setMode("month")}>
            Month
          </button>
          <button type="button" className={mode === "agenda" ? "chip on" : "chip"} onClick={() => setMode("agenda")}>
            Agenda
          </button>
        </div>
      </div>

      {mode === "month" ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[640px] grid-cols-7 gap-px bg-[#e6dccb] text-sm">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="bg-cream px-2 py-1 font-semibold text-muted">
                {day}
              </div>
            ))}
            {grid.map((cell) => (
              <div key={cell.key} className={`min-h-24 bg-paper p-2 ${cell.inMonth ? "" : "opacity-40"}`}>
                <div className="text-xs text-muted">{cell.day}</div>
                {(byDay.get(cell.key) ?? []).map((event) => (
                  <a key={event.id} href={`#event-${event.id}`} className="mt-1 block rounded bg-[#e7f0e4] px-1 py-0.5 text-xs no-underline">
                    {event.title.replace(/^Sample:\s*/, "")}
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <ol className="mt-6 space-y-4 p-0">
        {upcoming.map((event) => (
          <li id={`event-${event.id}`} key={event.id} className="card list-none">
            <h3 className="serif m-0 text-xl">{event.title}</h3>
            <p className="m-0 text-sm text-muted">
              {formatEventWhen(event)}
              {event.location ? ` · ${event.location}` : ""}
            </p>
            {event.summary ? <p>{event.summary}</p> : null}
            <p className="mb-0 flex flex-wrap gap-3 text-sm">
              <a href={googleCalendarUrl(event)} rel="noopener noreferrer">
                Add to Google Calendar
              </a>
              <a href={`/events/${event.id}.ics`} download>
                Download .ics
              </a>
            </p>
          </li>
        ))}
      </ol>
      <p>
        <a href="/events/calendar.ics">Download the whole calendar (.ics)</a>
      </p>
    </div>
  );
}

function formatEventWhen(event: IcsEvent): string {
  if (event.allDay) {
    return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "full" }).format(
      new Date(`${event.startsAt.slice(0, 10)}T12:00:00Z`),
    );
  }
  return new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    dateStyle: "full",
    timeStyle: "short",
  }).format(eventStart(event));
}

function shift(anchor: Date, delta: number): Date {
  const parts = zonedParts(anchor, ZONE);
  return zonedTimeToUtc(parts.year, parts.month + delta, 1, 12, 0, ZONE);
}

function buildGrid(year: number, month: number): Array<{ key: string; day: number; inMonth: boolean }> {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = first.getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<{ key: string; day: number; inMonth: boolean }> = [];
  for (let i = 0; i < start; i += 1) {
    const date = new Date(Date.UTC(year, month - 1, 1 - (start - i)));
    cells.push({ key: iso(date), day: date.getUTCDate(), inMonth: false });
  }
  for (let day = 1; day <= days; day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day));
    cells.push({ key: iso(date), day, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const date = new Date(Date.UTC(year, month - 1, days + (cells.length - start - days) + 1));
    cells.push({ key: iso(date), day: date.getUTCDate(), inMonth: false });
  }
  return cells;
}

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}
