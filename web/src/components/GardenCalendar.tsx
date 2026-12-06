"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { SeasonChart } from "@/components/SeasonChart";
import { displayMd, frostUsable, gardenPlace, loadGardenSource, typeBands } from "@/lib/garden-calendar";
import { currentAndNext } from "@/lib/calendar-span";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { loadUnlockProducts } from "@/lib/farm-records";
import { kidFeatureHidden } from "@/lib/key-session";
import { withPreview } from "@/lib/preview";
import { calendarGroups, FILTER_ALL, FILTER_AREA, frostBandsSpan } from "@/lib/season-plan";
import { todayIso } from "@/lib/season-dates";
import { asPlanArea, asPlanPlace, asPlanPlanting, asPlanType, builderHref, gardenUnlocked, plantingHref, takePendingSnack } from "@/lib/season-view";
import { persistPlantingShift, removeSeasonPlantings, SHIFT_UNDO_MS } from "@/lib/season-io";
import { samePlanting, shiftAll } from "@/lib/planting-series";

export function GardenCalendar() {
  const source = useQuery({ queryKey: ["garden-calendar"], queryFn: loadGardenSource });
  const client = useQueryClient();
  const router = useRouter();
  const kid = useGardenKidLocked();
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const unlocks = useQuery({ queryKey: ["unlock-products"], queryFn: loadUnlockProducts });
  const [areaId, setAreaId] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [snack, setSnack] = useState<{ text: string; undo?: () => void; placeInBeds?: boolean } | null>(null);
  const data = source.data;
  const year = new Date().getFullYear();
  const span = currentAndNext(`${year}-01-01`);
  const today = todayIso();
  const openGarden = gardenUnlocked(plan.data?.plan, unlocks.data ?? [], Boolean(plan.data?.unlock_all));

  const place = data ? gardenPlace(data.places) : undefined;
  const groups = useMemo(() => {
    if (!data) return [];
    const filter = areaId ? FILTER_AREA + areaId : FILTER_ALL;
    return calendarGroups(
      data.plantings.map(asPlanPlanting),
      data.types.map(asPlanType),
      data.areas.map(asPlanArea),
      data.places.map(asPlanPlace),
      filter,
    );
  }, [data, areaId]);

  const frost = place && frostUsable(place.frost) ? frostBandsSpan(place.frost, year, 2) : [];
  const allAreas = data
    ? data.areas.filter((area) => data.plantings.some((row) => row.areaId === area.id))
    : [];
  useEffect(() => {
    const pending = takePendingSnack();
    if (!pending) return;
    setSnack({
      text: pending.text,
      placeInBeds: pending.placeInBeds,
      undo: pending.undoIds?.length
        ? () => {
            void removeSeasonPlantings(pending.undoIds ?? []).then(() => void client.invalidateQueries({ queryKey: ["garden-calendar"] }));
          }
        : undefined,
    });
    window.setTimeout(() => setSnack(null), SHIFT_UNDO_MS);
  }, [client]);

  const windows = useMemo(() => {
    if (!data || !place || !frostUsable(place.frost)) return [];
    const out: { start: string; end: string; kind: string; typeId: string; name: string }[] = [];
    for (const type of data.types) {
      for (const band of typeBands(type.fields, place.frost, year)) {
        if (band.kind === "harvest" || band.kind === "bloom") continue;
        out.push({ start: band.start, end: band.end, kind: band.kind, typeId: type.id, name: `${type.name} · ${band.label}` });
      }
    }
    return out;
  }, [data, place, year]);

  if (kid) {
    return (
      <div data-screen="garden-calendar">
        <h1 className="mt-0 text-3xl font-bold">Garden calendar</h1>
        <p>That screen is not in My Farm Family.</p>
      </div>
    );
  }

  const empty = groups.length === 0;

  return (
    <div data-screen="garden-calendar">
      <h1 className="mt-0 text-3xl font-bold">Garden calendar</h1>
      <p className="text-muted">Plantings grouped by plant. One bar per planting: indoor start, transplant, sow outdoors, growing, harvest, bloom. Tap a bar to open it. Tap a plant header to collapse. Tap a type window below to start a planting on that date.</p>
      <QueryState query={source} label="the garden calendar" />
      {data?.error ? <p className="card">{data.error}</p> : null}
      {!openGarden ? <p className="card">Garden is locked on this plan. Unlock it in the My Farm Family app.</p> : null}
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <SelectField
          label="Area"
          value={allAreas.some((area) => area.id === areaId) ? areaId : ""}
          onChange={setAreaId}
          options={[{ value: "", label: "All areas" }, ...allAreas.map((area) => ({ value: area.id, label: area.name }))]}
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className="btn" href={withPreview("/app/section/season-planner/")}>Season planner</Link>
        <Link className="btn" href={withPreview("/app/section/season-builder/")}>{empty ? "Build my season" : "+ Add another plant"}</Link>
      </div>
      {place ? (
        <section className="card mb-4">
          <h2 className="mt-0 text-lg">Frost at {place.name}</h2>
          <p className="text-sm text-muted">
            {frostUsable(place.frost)
              ? `Last spring frost ${displayMd(place.frost.lastSpring) || place.frost.lastSpring}, first fall frost ${displayMd(place.frost.firstFall) || place.frost.firstFall}${place.frost.zone ? `, zone ${place.frost.zone}` : ""}${place.frost.source ? ` · ${place.frost.source === "you" ? "dates you entered" : "lookup"}` : ""}.`
              : "Set frost dates on a Location, or add plant types, to see windows here."}
          </p>
        </section>
      ) : null}
      <div className="card overflow-x-auto">
        {empty ? <p>Set frost dates on a Location, or add plant types, to see windows here.</p> : null}
        <SeasonChart
          span={span}
          groups={groups}
          frost={frost}
          collapsed={collapsed}
          today={today}
          drag
          onToggle={(id) => setCollapsed((prev) => toggle(prev, id))}
          onOpen={(id) => router.push(withPreview(plantingHref(id)))}
          onShift={(id, days) => {
            if (!data || !days) return;
            const row = data.plantings.find((item) => item.id === id);
            if (!row) return;
            const group = samePlanting(data.plantings, row);
            const undo = group.map((item) => ({ ...item }));
            shiftAll(group, days);
            void persistPlantingShift(group).then((result) => {
              if (!result.ok) {
                setSnack({ text: result.message });
                return;
              }
              void client.invalidateQueries({ queryKey: ["garden-calendar"] });
              setSnack({
                text: "Dates moved",
                undo: () => {
                  void persistPlantingShift(undo).then(() => void client.invalidateQueries({ queryKey: ["garden-calendar"] }));
                },
              });
              window.setTimeout(() => setSnack(null), SHIFT_UNDO_MS);
            });
          }}
        />
      </div>
      {windows.length > 0 ? (
        <section className="card mt-4">
          <h2 className="mt-0 text-lg">Type windows</h2>
          <p className="text-sm text-muted">Tap a window to start a planting on that date.</p>
          <ul className="m-0 grid list-none gap-2 p-0">
            {windows.map((band) => (
              <li key={`${band.typeId}-${band.kind}-${band.start}`}>
                <Link className="btn ghost" href={withPreview(builderHref({ type: band.typeId, date: band.start, method: band.kind === "start_indoors" ? "start_indoors" : band.kind === "transplant" ? "bought_start" : "direct_sow" }))}>
                  {band.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="card mt-4" data-garden-tasks="true">
        <h2 className="mt-0 text-lg">This season</h2>
        <p className="text-sm text-muted">{empty ? "Nothing is planted for this year yet." : `${groups.reduce((n, group) => n + group.plantings.length, 0)} plantings on this chart.`}</p>
      </section>
      {snack ? (
        <div className="mff-season-snack" role="status">
          <span>{snack.text}</span>
          {snack.undo ? <button type="button" className="btn ghost" onClick={() => { snack.undo?.(); setSnack(null); }}>Undo</button> : null}
          {snack.placeInBeds ? <Link className="btn" href={withPreview("/app/section/bed-designer/")}>Place in beds</Link> : null}
        </div>
      ) : null}
    </div>
  );
}

function toggle(prev: Set<string>, id: string): Set<string> {
  const next = new Set(prev);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function useGardenKidLocked() {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  return kidFeatureHidden("drawer_plants", kidSessionRestricted(profile.data, powers.data));
}
