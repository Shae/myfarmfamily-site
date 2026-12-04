"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CareLogButtons } from "@/components/CareLogSheet";
import { loadCarePlans, loadEvents, loadPets } from "@/lib/queries";
import { withPreview } from "@/lib/preview";
import { dayKey, itemsForRange } from "@/lib/schedule";
import { zonedParts, zonedTimeToUtc } from "@/lib/time";

export function TodayBoard() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const events = useQuery({ queryKey: ["events"], queryFn: loadEvents });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const now = new Date();
  const parts = zonedParts(now, zone);
  const from = zonedTimeToUtc(parts.year, parts.month, parts.day, 0, 0, zone);
  const to = new Date(from.getTime() + 8 * 86_400_000);
  const items =
    pets.data && plans.data && events.data ? itemsForRange(events.data, plans.data, pets.data, from, to) : [];
  const todayKey = dayKey(now, zone);
  const today = items.filter((item) => dayKey(item.at, zone) === todayKey);
  const later = items.filter((item) => dayKey(item.at, zone) !== todayKey).slice(0, 12);

  return (
    <div data-screen="today">
      <h1 className="mt-0 text-3xl font-bold">Dashboard</h1>
      <p className="text-muted">Today&apos;s care</p>
      <QueryState query={pets} label="animals" />
      <section>
        <h2 className="text-xl font-bold">Today&apos;s care</h2>
        {today.length === 0 && !pets.isLoading ? <p>No care scheduled today.</p> : null}
        <ItemList items={today} zone={zone} />
      </section>
      <section>
        <h2 className="serif text-2xl">Coming up</h2>
        {later.length === 0 && !pets.isLoading ? <p>Nothing in the next week.</p> : null}
        <ItemList items={later} zone={zone} />
        <p>
          <Link href={withPreview("/app/calendar/")}>Open the calendar</Link>
        </p>
      </section>
    </div>
  );
}

function ItemList({
  items,
  zone,
}: {
  items: Array<{ id: string; at: Date; title: string; detail: string; allDay: boolean; petId?: string | null; planId?: string | null; kind?: string; source?: string }>;
  zone: string;
}) {
  return (
    <ul className="space-y-2 p-0">
      {items.map((item) => (
        <li key={item.id} className="card list-none">
          <strong>{item.title}</strong>
          <div className="text-sm text-muted">
            {item.allDay
              ? "Any time"
              : new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", hour: "numeric", minute: "2-digit" }).format(item.at)}
            {item.detail ? ` · ${item.detail}` : ""}
          </div>
          {item.source === "care" && item.petId ? (
            <CareLogButtons petId={item.petId} kind={item.kind || "feed"} title={item.title} planCloudId={item.planId} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function QueryState({
  query,
  label,
}: {
  query: { isLoading: boolean; isError: boolean; error: Error | null };
  label: string;
}) {
  if (query.isLoading) return <p>Loading {label}…</p>;
  if (query.isError) return <p className="card">{query.error?.message ?? `Couldn't load ${label}.`}</p>;
  return null;
}
