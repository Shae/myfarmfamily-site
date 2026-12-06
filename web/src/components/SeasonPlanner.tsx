"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { SeasonChart } from "@/components/SeasonChart";
import { frostUsable, gardenPlace, loadGardenSource } from "@/lib/garden-calendar";
import { ofYears } from "@/lib/calendar-span";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadUnlockProducts } from "@/lib/farm-records";
import { kidFeatureHidden } from "@/lib/key-session";
import { withPreview } from "@/lib/preview";
import { loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { samePlanting, shiftAll } from "@/lib/planting-series";
import { persistPlantingShift, SHIFT_UNDO_MS } from "@/lib/season-io";
import { calendarGroups, FILTER_ALL, frostBands, planFilters } from "@/lib/season-plan";
import { todayIso } from "@/lib/season-dates";
import { asPlanArea, asPlanPlace, asPlanPlanting, asPlanType, gardenUnlocked, plantingHref } from "@/lib/season-view";

export function SeasonPlanner() {
  const source = useQuery({ queryKey: ["garden-calendar"], queryFn: loadGardenSource });
  const client = useQueryClient();
  const router = useRouter();
  const kid = useGardenKidLocked();
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const unlocks = useQuery({ queryKey: ["unlock-products"], queryFn: loadUnlockProducts });
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [filter, setFilter] = useState(FILTER_ALL);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [snack, setSnack] = useState<{ text: string; undo?: () => void } | null>(null);
  const data = source.data;
  const span = ofYears(year, 1);
  const today = todayIso();
  const openGarden = gardenUnlocked(plan.data?.plan, unlocks.data ?? [], Boolean(plan.data?.unlock_all));
  const place = data ? gardenPlace(data.places) : undefined;

  const groups = useMemo(() => {
    if (!data) return [];
    return calendarGroups(
      data.plantings.map(asPlanPlanting),
      data.types.map(asPlanType),
      data.areas.map(asPlanArea),
      data.places.map(asPlanPlace),
      filter,
    );
  }, [data, filter]);

  const filters = data
    ? planFilters(data.plantings.map(asPlanPlanting), data.areas.map(asPlanArea), data.places.map(asPlanPlace), "All")
    : [{ id: FILTER_ALL, label: "All" }];
  const frost = place && frostUsable(place.frost) ? frostBands(place.frost, year) : [];

  if (kid) {
    return (
      <div data-screen="season-planner">
        <h1 className="mt-0 text-3xl font-bold">Season planner</h1>
        <p>That screen is not in My Farm Family.</p>
      </div>
    );
  }

  return (
    <div data-screen="season-planner">
      <h1 className="mt-0 text-3xl font-bold">Season planner</h1>
      <p className="text-muted">Plantings grouped by plant. Long-press a bar, then drag it sideways to move its dates. Tap a bar to open that planting. Tap a plant header to collapse the group.</p>
      <QueryState query={source} label="the season planner" />
      {!openGarden ? <p className="card">Garden is locked on this plan. Unlock it in the My Farm Family app.</p> : null}
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <SelectField label="Show" value={filter} onChange={setFilter} options={filters.map((item) => ({ value: item.id, label: item.label }))} />
        <div className="mff-segment" role="group" aria-label="Year">
          <button type="button" className={year === thisYear ? "is-on" : ""} aria-pressed={year === thisYear} onClick={() => setYear(thisYear)}>This year</button>
          <button type="button" className={year === thisYear + 1 ? "is-on" : ""} aria-pressed={year === thisYear + 1} onClick={() => setYear(thisYear + 1)}>Next year</button>
        </div>
      </div>
      <div className="card overflow-x-auto">
        {groups.length === 0 ? <p>Add a planting to see it on this calendar.</p> : null}
        <SeasonChart
          span={span}
          groups={groups}
          frost={frost}
          collapsed={collapsed}
          today={today}
          drag
          onToggle={(id) => setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })}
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
      <p className="mt-4">
        <Link className="btn ghost" href={withPreview("/app/section/garden-calendar/")}>Garden calendar</Link>
      </p>
      {snack ? (
        <div className="mff-season-snack" role="status">
          <span>{snack.text}</span>
          {snack.undo ? <button type="button" className="btn ghost" onClick={() => { snack.undo?.(); setSnack(null); }}>Undo</button> : null}
        </div>
      ) : null}
    </div>
  );
}

function useGardenKidLocked() {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  return kidFeatureHidden("drawer_plants", kidSessionRestricted(profile.data, powers.data));
}
