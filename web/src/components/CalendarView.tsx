"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { Switch } from "@/components/Switch";
import { TextField } from "@/components/TextField";
import {
  DISPLAY_DEFAULT,
  EVENT_TYPES,
  REPEAT_OPTIONS,
  agendaRange,
  dayRange,
  eventWriteAllowed,
  itemMatchesDisplay,
  readDisplayFilter,
  shiftByDays,
  weekRange,
  writeDisplayFilter,
  type CalendarMode,
  type DisplayFilter,
} from "@/lib/calendar";
import { loadEventPlaces } from "@/lib/dashboard-load";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { applySelection, byContract, ownerStorageKey, pickStorageKey } from "@/lib/key-session";
import { readPreview } from "@/lib/preview";
import { loadCarePlans, loadEventLinks, loadEvents, loadKeysMine, loadPets, loadPlaceNames, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { buildRrule, parseRrule } from "@/lib/rrule";
import { dayKey, itemsForRange, monthRange, shiftMonth, type AgendaItem } from "@/lib/schedule";
import { setActingKey } from "@/lib/supabase";
import { zonedParts, zonedTimeToUtc } from "@/lib/time";
import { EVENT_LOCATION_PLACEHOLDER, EVENT_TYPE_ADD, EVENT_TYPE_ADD_TITLE, PAST_EVENTS } from "@/lib/settings-copy";
import { deleteEvent, saveEvent } from "@/lib/writes";
import type { CalendarEventRow } from "@/lib/types";

export function CalendarView() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [anchor, setAnchor] = useState(() => new Date());
  const [mode, setMode] = useState<CalendarMode>("agenda");
  const [placeId, setPlaceId] = useState("all");
  const [filter, setFilter] = useState<DisplayFilter>(DISPLAY_DEFAULT);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [past, setPast] = useState(false);
  const [adding, setAdding] = useState<CalendarEventRow | true | null>(null);
  const [openId, setOpenId] = useState("");
  const canWrite = useEventWrite();
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const events = useQuery({ queryKey: ["events"], queryFn: loadEvents });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  const links = useQuery({ queryKey: ["event-places"], queryFn: loadEventPlaces });
  const allLinks = useQuery({ queryKey: ["event-links"], queryFn: loadEventLinks });
  useEffect(() => {
    setFilter(readDisplayFilter(window.localStorage));
  }, []);

  const range = useMemo(() => {
    if (mode === "day") return dayRange(anchor, zone);
    if (mode === "week") return weekRange(anchor, zone);
    if (mode === "agenda") return agendaRange(new Date(), zone);
    return monthRange(anchor, zone);
  }, [mode, anchor, zone]);

  const items = useMemo(() => {
    if (!pets.data || !plans.data || !events.data) return [];
    const all = itemsForRange(events.data, plans.data, pets.data, range.from, range.to);
    const homes = new Map(pets.data.map((pet) => [pet.id, pet.location_id]));
    return all.filter((item) => {
      if (!itemMatchesDisplay(item, filter)) return false;
      if (placeId === "all") return true;
      const inPlace =
        item.source === "event"
          ? (links.data?.[item.sourceId ?? ""] ?? []).includes(placeId)
          : Boolean(item.petId && homes.get(item.petId) === placeId);
      return inPlace;
    });
  }, [pets.data, plans.data, events.data, range.from, range.to, placeId, links.data, filter]);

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
  const weekDays = useMemo(() => {
    const start = weekRange(anchor, zone).from;
    return Array.from({ length: 7 }, (_, index) => {
      const at = new Date(start.getTime() + index * 86_400_000);
      return { key: dayKey(at, zone), at };
    });
  }, [anchor, zone]);
  const openEvent = (events.data ?? []).find((event) => event.id === openId);

  function go(delta: number) {
    if (mode === "day") setAnchor(shiftByDays(anchor, delta, zone));
    else if (mode === "week") setAnchor(shiftByDays(anchor, delta * 7, zone));
    else setAnchor(shiftMonth(anchor, delta, zone));
  }

  return (
    <div data-screen="calendar">
      <h1 className="mt-0 text-3xl font-bold">Calendar</h1>
      <p className="text-muted">Events and pet schedules. A dose that repeats only after it&apos;s logged shows its rule, not a full forecast.</p>
      <QueryState query={events} label="the calendar" />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SelectField
          label="Place"
          value={placeId}
          onChange={setPlaceId}
          options={[{ value: "all", label: "All places" }, ...(places.data?.places ?? []).map((place) => ({ value: place.id, label: place.name }))]}
        />
        <SelectField
          label="Calendar view"
          value={mode}
          onChange={(value) => setMode((["agenda", "day", "week", "month"].includes(value) ? value : "agenda") as CalendarMode)}
          options={[
            { value: "agenda", label: "Agenda" },
            { value: "day", label: "Day" },
            { value: "week", label: "Week" },
            { value: "month", label: "Month" },
          ]}
        />
        <button type="button" className="btn" onClick={() => setDisplayOpen(true)}>Display</button>
        <button type="button" className="btn alt" onClick={() => setPast((value) => !value)}>
          {PAST_EVENTS}
        </button>
        {mode !== "agenda" ? (
          <button type="button" className="btn" onClick={() => setAnchor(new Date())}>
            Today
          </button>
        ) : null}
        {canWrite ? (
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            Add
          </button>
        ) : null}
      </div>
      {mode !== "agenda" ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn" aria-label="Previous" onClick={() => go(-1)}>
            Previous
          </button>
          <h2 className="serif m-0 text-2xl">{range.label}</h2>
          <button type="button" className="btn" aria-label="Next" onClick={() => go(1)}>
            Next
          </button>
        </div>
      ) : null}
      <p className="text-sm text-muted">
        <span className="mr-3 inline-block h-2 w-2 rounded-full bg-leaf" /> Events
        <span className="ml-4 mr-3 inline-block h-2 w-2 rounded-full bg-barn" /> Care
      </p>
      {past ? (
        <ul className="space-y-2 p-0">
          {(events.data ?? [])
            .filter((event) => !event.deleted_at && Date.parse(event.starts_at) < Date.now())
            .map((event) => (
              <li key={event.id} className="card list-none">
                <button type="button" className="w-full text-left" onClick={() => setOpenId(event.id)}>
                  <strong>{event.summary || "Event"}</strong>
                  <div className="text-sm text-muted">{event.starts_at.slice(0, 10)}{event.location ? ` · ${event.location}` : ""}</div>
                </button>
              </li>
            ))}
        </ul>
      ) : null}
      {!past && mode === "month" ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[720px] grid-cols-7 gap-px bg-[var(--mff-stroke)] text-sm">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="bg-cream px-2 py-1 font-semibold text-muted">
                {day}
              </div>
            ))}
            {cells.map((cell) => (
              <button
                key={cell.key}
                type="button"
                className={`min-h-28 bg-paper p-1.5 text-left ${cell.inMonth ? "" : "opacity-40"}`}
                onClick={() => {
                  setAnchor(zonedTimeToUtc(Number(cell.key.slice(0, 4)), Number(cell.key.slice(5, 7)), cell.day, 12, 0, zone));
                  setMode("day");
                }}
              >
                <div className="text-xs text-muted">{cell.day}</div>
                {(byDay.get(cell.key) ?? []).slice(0, 3).map((item) => (
                  <div key={item.id} className="mt-1 truncate rounded px-1 text-xs" style={{ background: item.color, color: "var(--mff-on-bar)" }} title={item.title}>
                    {item.title}
                  </div>
                ))}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {!past && mode === "week" ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[700px] grid-cols-7 gap-px bg-[var(--mff-stroke)] text-sm">
            {weekDays.map((day) => (
              <div key={day.key} className="min-h-40 bg-paper p-1.5">
                <div className="text-xs font-semibold">{new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", day: "numeric" }).format(day.at)}</div>
                {(byDay.get(day.key) ?? []).map((item) => (
                  <button key={item.id} type="button" className="mt-1 block w-full truncate rounded px-1 text-left text-xs" style={{ background: item.color, color: "var(--mff-on-bar)" }} onClick={() => item.source === "event" && item.sourceId && setOpenId(item.sourceId)}>
                    {item.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {!past && (mode === "day" || mode === "agenda") ? (
        <ul className="space-y-2 p-0">
          {items.map((item) => (
            <li key={item.id} className="card list-none">
              <button type="button" className="w-full text-left" onClick={() => item.source === "event" && item.sourceId && setOpenId(item.sourceId)}>
                <strong>{item.title}</strong>
                <div className="text-sm text-muted">
                  {formatWhen(item, zone)}
                  {item.detail ? ` · ${item.detail}` : ""}
                </div>
              </button>
            </li>
          ))}
          {items.length === 0 && !events.isLoading ? <li className="list-none">{mode === "agenda" ? "No upcoming events" : "Nothing this day."}</li> : null}
        </ul>
      ) : null}
      {displayOpen ? (
        <DisplayPopup
          filter={filter}
          onClose={() => setDisplayOpen(false)}
          onSave={(next) => {
            setFilter(next);
            writeDisplayFilter(window.localStorage, next);
            setDisplayOpen(false);
          }}
        />
      ) : null}
      {adding && canWrite ? (
        <EventForm
          pets={pets.data ?? []}
          places={places.data?.places ?? []}
          initial={adding === true ? undefined : adding}
          petIds={adding === true ? [] : namesFor(adding.id, "pet", allLinks.data ?? [], pets.data ?? []).length ? (allLinks.data ?? []).filter((link) => link.eventId === adding.id && link.type === "pet").map((link) => link.key) : []}
          locationIds={adding === true ? [] : (allLinks.data ?? []).filter((link) => link.eventId === (adding as CalendarEventRow).id && link.type === "location").map((link) => link.key)}
          onClose={() => setAdding(null)}
          onSaved={() => {
            setAdding(null);
            void events.refetch();
            void allLinks.refetch();
          }}
        />
      ) : null}
      {openEvent ? (
        <EventDetail
          event={openEvent}
          petNames={namesFor(openEvent.id, "pet", allLinks.data ?? [], pets.data ?? [])}
          canWrite={canWrite}
          onClose={() => setOpenId("")}
          onEdit={() => {
            setAdding(openEvent);
            setOpenId("");
          }}
          onDeleted={() => {
            setOpenId("");
            void events.refetch();
          }}
        />
      ) : null}
    </div>
  );
}

function useEventWrite(): boolean {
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
  return eventWriteAllowed({
    preview: Boolean(readPreview()),
    kidRestricted: kidSessionRestricted(profile.data, powers.data),
    key: keys.data ? byContract(keys.data, contractId) : null,
  });
}

function DisplayPopup({
  filter,
  onClose,
  onSave,
}: {
  filter: DisplayFilter;
  onClose: () => void;
  onSave: (filter: DisplayFilter) => void;
}) {
  const [next, setNext] = useState(filter);
  function toggle(key: keyof DisplayFilter) {
    setNext((current) => ({ ...current, [key]: !current[key] }));
  }
  return (
    <FormPopup title="Show on calendar" onClose={onClose}>
      {([
        ["events", "Events"],
        ["care", "Pet Care"],
        ["meds", "Medications"],
        ["harvest", "Harvest"],
      ] as const).map(([key, label]) => (
        <Switch key={key} label={label} checked={next[key]} onChange={() => toggle(key)} />
      ))}
      <button type="button" className="btn mt-3" onClick={() => onSave(next)}>
        Save
      </button>
    </FormPopup>
  );
}

function EventForm({
  pets,
  places,
  initial,
  petIds,
  locationIds,
  onClose,
  onSaved,
}: {
  pets: { id: string; name: string }[];
  places: { id: string; name: string }[];
  initial?: CalendarEventRow;
  petIds?: string[];
  locationIds?: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const parsed = parseRrule(initial?.rrule);
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [eventType, setEventType] = useState(initial?.event_type || "Appointment");
  const [allDay, setAllDay] = useState(initial?.all_day ?? true);
  const [startsAt, setStartsAt] = useState(localInput(initial?.starts_at, initial?.all_day ?? true));
  const [repeat, setRepeat] = useState(parsed.repeat === "none" || !parsed.repeat ? "none" : parsed.repeat);
  const [until, setUntil] = useState(parsed.until ? parsed.until.toISOString().slice(0, 10) : "");
  const [remind, setRemind] = useState(String(initial?.reminders?.[0]?.minutes ?? -1));
  const [location, setLocation] = useState(initial?.location ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [pickedPets, setPickedPets] = useState<string[]>(petIds ?? []);
  const [pickedPlaces, setPickedPlaces] = useState<string[]>(locationIds ?? []);
  const [customTypes, setCustomTypes] = useState<string[]>([]);
  const [newType, setNewType] = useState(false);
  const [typeName, setTypeName] = useState("");
  const [message, setMessage] = useState("");
  const typeOptions = [...EVENT_TYPES, ...customTypes.map((value) => ({ value, label: value }))];
  return (
    <FormPopup title={initial ? "Edit Calendar Event" : "Add Calendar Event"} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!summary.trim()) {
            setMessage("Title is required.");
            return;
          }
          const start = allDay ? dayStartIso(startsAt.slice(0, 10)) : new Date(startsAt).toISOString();
          const rrule = buildRrule({
            repeat,
            until: until ? new Date(`${until}T23:59:59`) : null,
          });
          void saveEvent({
            id: initial?.id,
            summary,
            description,
            location,
            eventType,
            allDay,
            startsAt: start,
            rrule,
            remindMinutes: Number(remind),
            petIds: pickedPets,
            locationIds: pickedPlaces,
          }).then((result) => {
            if (result.ok) onSaved();
            else setMessage(result.message);
          });
        }}
      >
        <TextField label="Title" value={summary} onChange={setSummary} />
        <SelectField label="Type" value={eventType} onChange={setEventType} options={typeOptions} />
        <button type="button" className="btn quiet mt-2" onClick={() => setNewType(true)}>{EVENT_TYPE_ADD}</button>
        <TextField label={EVENT_LOCATION_PLACEHOLDER} value={location} onChange={setLocation} />
        <Switch label="All day" checked={allDay} onChange={setAllDay} />
        <TextField label="Starts" type={allDay ? "date" : "datetime-local"} value={startsAt} onChange={setStartsAt} />
        <SelectField label="Repeat" value={repeat} onChange={setRepeat} options={REPEAT_OPTIONS} />
        {repeat !== "none" ? <TextField label="Ends" type="date" value={until} onChange={setUntil} /> : null}
        <SelectField
          label="Reminder"
          value={remind}
          onChange={setRemind}
          options={
            allDay
              ? [
                  { value: "-1", label: "None" },
                  { value: "0", label: "Morning of (8:00)" },
                  { value: "1440", label: "Day before (8:00)" },
                ]
              : [
                  { value: "-1", label: "None" },
                  { value: "0", label: "At time of event" },
                  { value: "10", label: "10 minutes before" },
                  { value: "60", label: "1 hour before" },
                  { value: "1440", label: "1 day before" },
                ]
          }
        />
        <p className="mt-3 text-sm font-semibold">Related to</p>
        {pets.map((pet) => (
          <Switch key={pet.id} label={pet.name} checked={pickedPets.includes(pet.id)} onChange={() => setPickedPets(toggle(pickedPets, pet.id))} />
        ))}
        {places.map((place) => (
          <Switch key={place.id} label={place.name} checked={pickedPlaces.includes(place.id)} onChange={() => setPickedPlaces(toggle(pickedPlaces, place.id))} />
        ))}
        <TextField label="Description" value={description} onChange={setDescription} multiline />
        <button type="submit" className="btn mt-3">Save</button>
        {message ? <p>{message}</p> : null}
        {newType ? (
          <FormPopup title={EVENT_TYPE_ADD_TITLE} front onClose={() => setNewType(false)}>
            <TextField label="Name" value={typeName} onChange={setTypeName} />
            <button
              type="button"
              className="btn mt-3"
              onClick={() => {
                const name = typeName.trim();
                if (!name) return;
                setCustomTypes((current) => (current.includes(name) ? current : [...current, name]));
                setEventType(name);
                setTypeName("");
                setNewType(false);
              }}
            >
              Save
            </button>
          </FormPopup>
        ) : null}
      </form>
    </FormPopup>
  );
}

function EventDetail({
  event,
  petNames,
  canWrite,
  onClose,
  onEdit,
  onDeleted,
}: {
  event: CalendarEventRow;
  petNames: string[];
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const parsed = parseRrule(event.rrule);
  const remind = event.reminders?.[0]?.minutes;
  return (
    <FormPopup title={event.summary || "Event"} onClose={onClose}>
      <p className="text-sm text-muted">{event.event_type || "Appointment"}</p>
      <p>{event.all_day ? `${event.starts_at.slice(0, 10)} · All day` : event.starts_at}</p>
      {parsed.repeat !== "none" && parsed.repeat ? <p>Repeat: {parsed.repeat}</p> : null}
      {event.location ? <p>{event.location}</p> : null}
      {event.description ? <p>{event.description}</p> : null}
      {petNames.length ? <p>For {petNames.join(", ")}</p> : null}
      <p>{remind == null || remind < 0 ? "No reminder" : "Reminder on"}</p>
      {canWrite ? (
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn" onClick={onEdit}>Edit event</button>
          <button type="button" className="btn danger" onClick={() => setConfirm(true)}>Delete event</button>
        </div>
      ) : null}
      {confirm ? (
        <ConfirmDelete
          title="Delete event"
          message="This cannot be undone."
          onClose={() => setConfirm(false)}
          onConfirm={() =>
            void deleteEvent(event.id).then((result) => {
              if (result.ok) onDeleted();
              else setMessage(result.message);
            })
          }
        />
      ) : null}
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}

function namesFor(eventId: string, type: string, links: { eventId: string; type: string; key: string }[], pets: { id: string; name: string }[]): string[] {
  const ids = links.filter((link) => link.eventId === eventId && link.type === type).map((link) => link.key);
  return pets.filter((pet) => ids.includes(pet.id)).map((pet) => pet.name);
}

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function localInput(iso: string | undefined, allDay: boolean): string {
  if (!iso) {
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return allDay ? stamp : `${stamp}T09:00`;
  }
  return allDay ? iso.slice(0, 10) : iso.slice(0, 16);
}

function dayStartIso(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1, 0, 0, 0).toISOString();
}

function formatWhen(item: AgendaItem, zone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: item.allDay ? undefined : "numeric",
    minute: item.allDay ? undefined : "2-digit",
  }).format(item.at);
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
    const date = new Date(Date.UTC(parts.year, parts.month, extra));
    cells.push({ key: date.toISOString().slice(0, 10), day: date.getUTCDate(), inMonth: false });
  }
  return cells;
}
