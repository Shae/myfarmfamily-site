"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { careFactEntries, clockLabel, formatDay, profileFieldEntries, titleCaseToken } from "@/lib/format";
import { loadCarePlans, loadHealth, loadLogs, loadPet, loadPlaceNames } from "@/lib/queries";
import { readPreview, withPreview } from "@/lib/preview";
import { repeatLabel } from "@/lib/recurrence";
import { zonedParts, zonedTimeToUtc } from "@/lib/time";
import { readDb } from "@/lib/supabase";
import { CareLogButtons } from "./CareLogSheet";
import { FarmIcon } from "./FarmIcon";
import { QueryState } from "./QueryState";
import { loadKeys, loadLocationShares, textOf } from "@/lib/farm-records";

export function AnimalDetail() {
  const [id, setId] = useState<string | null>(null);
  const [tab, setTab] = useState<"profile" | "activity" | "health" | "schedule" | "access" | "board">("profile");
  const [logOpen, setLogOpen] = useState(false);
  useEffect(() => {
    const match = window.location.pathname.match(/\/app\/animals\/([^/]+)/);
    const raw = match ? decodeURIComponent(match[1]) : "";
    setId(/^[0-9a-f-]{8,80}$/i.test(raw) ? raw : "");
  }, []);
  const pet = useQuery({ queryKey: ["pet", id], queryFn: () => loadPet(id || ""), enabled: Boolean(id) });
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames, enabled: Boolean(id) });
  const logs = useQuery({ queryKey: ["logs", id], queryFn: () => loadLogs(id || ""), enabled: Boolean(id) && tab === "activity" });
  const health = useQuery({ queryKey: ["health", id], queryFn: () => loadHealth(id || ""), enabled: Boolean(id) && tab === "health" });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans, enabled: Boolean(id) && tab === "schedule" });
  const photo = useQuery({
    queryKey: ["photo", pet.data?.photo_thumb_path],
    queryFn: () => readDb().petPhotoUrl(pet.data?.photo_thumb_path ?? null),
    enabled: Boolean(pet.data?.photo_thumb_path) && !readPreview(),
  });

  if (id === "") {
    return (
      <p>
        That animal link isn't valid. <Link href={withPreview("/app/animals/")}>Back to animals</Link>
      </p>
    );
  }
  if (id === null || pet.isLoading) return <p>Loading animal…</p>;
  if (pet.isError) return <p className="card">{pet.error.message}</p>;
  if (!pet.data) {
    return (
      <p>
        That animal isn't on your account. <Link href={withPreview("/app/animals/")}>Back to animals</Link>
      </p>
    );
  }

  const row = pet.data;
  const place = places.data?.places.find((item) => item.id === row.location_id)?.name;
  const area = places.data?.areas.find((item) => item.id === row.area_id)?.name;
  const facts = careFactEntries(row.care_facts);
  const fields = profileFieldEntries(row.profile_fields);
  const tabs = [
    ["profile", "Profile"],
    ["activity", "Activity"],
    ["health", "Health"],
    ["schedule", "Schedule"],
    ["access", "Who has access"],
    ["board", "Board"],
  ] as const;

  return (
    <article data-screen="animal">
      <p className="m-0">
        <Link href={withPreview("/app/animals/")}>Animals</Link>
      </p>
      <div className="mt-3 flex items-center gap-4">
        {photo.data ? (
          <img src={photo.data} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <span className="avatar">{row.name.slice(0, 1)}</span>
        )}
        <div>
          <h1 className="m-0 text-4xl font-bold">{row.name}</h1>
          <p className="m-0 text-muted">
            {[row.breed || row.common_name || row.kind, row.sex ? titleCaseToken(row.sex) : null, place, area]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      <div className="my-4 flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" className={tab === key ? "chip on" : "chip"} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "profile" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card">
            <h2 className="serif mt-0 text-2xl">Profile</h2>
            <dl className="m-0 grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
              <Fact label="Birthday" value={row.birthday ? formatDay(row.birthday, "UTC") : ""} />
              <Fact label="Weight" value={row.weight} />
              <Fact label="Head count" value={row.head_count && row.head_count > 1 ? String(row.head_count) : ""} />
              <Fact label="Code" value={row.pet_code} />
              <Fact label="Owner" value={row.owner_name} />
              <Fact label="Status" value={row.deceased ? "Deceased" : row.archived ? "Former" : titleCaseToken(row.status || "active")} />
              {fields.map((field) => (
                <Fact key={field.label} label={field.label} value={field.value} />
              ))}
            </dl>
          </section>
          {facts.length > 0 ? (
            <section className="card">
              <h2 className="serif mt-0 text-2xl">Care facts</h2>
              <dl className="m-0">
                {facts.map((fact) => (
                  <div key={fact.label} className="mb-2">
                    <dt className="text-sm text-muted">{fact.label}</dt>
                    <dd className="m-0">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      ) : null}
      {tab === "activity" ? (
        <section>
          <QueryState query={logs} label="activity" />
          {logs.data && logs.data.length === 0 ? <p>No activity on the server yet.</p> : null}
          <ul className="space-y-2 p-0">
            {(logs.data ?? []).map((log) => (
              <li key={log.id} className="card list-none">
                <div className="text-sm text-muted">
                  {formatDay(log.happened_at)} · {titleCaseToken(log.kind)}
                </div>
                <p className="mb-0">{log.body || "Logged"}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {tab === "health" ? (
        <section>
          <QueryState query={health} label="health records" />
          {health.data && health.data.length === 0 ? <p>No health records on the server yet.</p> : null}
          <ul className="space-y-2 p-0">
            {(health.data ?? []).map((row) => (
              <li key={row.id} className="card list-none">
                <strong>{row.title || titleCaseToken(row.kind)}</strong>
                <div className="text-sm text-muted">
                  {formatDay(row.given_on, "UTC")}
                  {row.next_due ? ` · Next ${formatDay(row.next_due, "UTC")}` : ""}
                  {row.vet_name ? ` · ${row.vet_name}` : ""}
                </div>
                {row.note ? <p className="mb-0">{row.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {tab === "schedule" || logOpen ? (
        <section>
          <QueryState query={plans} label="schedules" />
          <ScheduleList petId={row.id} plans={plans.data ?? []} />
        </section>
      ) : null}
      {tab === "access" ? <AccessPanel locationId={row.location_id} /> : null}
      {tab === "board" ? <Board name={row.name} /> : null}
      <button type="button" className="log-fab" aria-label="Log care" onClick={() => { setTab("schedule"); setLogOpen(true); }}>
        <FarmIcon name="add" size={28} />
      </button>
    </article>
  );
}

function AccessPanel({ locationId }: { locationId: string | null }) {
  const shares = useQuery({ queryKey: ["shares"], queryFn: loadLocationShares });
  const keys = useQuery({ queryKey: ["keys"], queryFn: loadKeys });
  const here = (shares.data?.rows ?? []).filter((row) => !locationId || row.location_id === locationId);
  return (
    <section>
      <h2 className="serif text-2xl">Who has access</h2>
      {shares.data?.error ? <p className="card">{shares.data.error}</p> : null}
      {here.length === 0 && shares.data && !shares.data.error ? <p>Nobody else has this Place right now.</p> : null}
      <ul className="space-y-2 p-0">
        {here.map((row) => (
          <li key={String(row.id)} className="card list-none">
            {textOf(row, ["role"], "Key")}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        Open keys on the account: {(keys.data?.rows ?? []).filter((row) => !row.consumed_at && !row.disabled_at).length}
      </p>
    </section>
  );
}

const BOARD = [
  ["Tank water", "The water rests level here. On a phone it sloshes when you tilt."],
  ["Egg nest", "The eggs rest. A tap still opens the cell."],
  ["Cat ball", "The ball rests. A click still pushes it."],
  ["Cow bell", "The bell hangs still. A click still pushes it."],
  ["Heat lamp", "The lamp hangs still. A tap still works."],
  ["Id tag", "The tag hangs still. A click still pushes it."],
  ["Horseshoe", "The shoe hangs still. A click still pushes it."],
  ["Squeak toy", "The toy rests. A tap still works."],
] as const;

function Board({ name }: { name: string }) {
  const [note, setNote] = useState("");
  return (
    <section>
      <p className="text-sm text-muted">{name}&apos;s board. Motion stays off on the web. The cells stay here and still take a click.</p>
      <div className="board-grid">
        {BOARD.map(([title, body]) => (
          <button key={title} type="button" className="card board-cell" onClick={() => setNote(body)}>
            <strong>{title}</strong>
          </button>
        ))}
      </div>
      {note ? <p>{note}</p> : null}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="m-0">{value}</dd>
    </>
  );
}

function ScheduleList({
  petId,
  plans,
}: {
  petId: string;
  plans: Array<{
    id: string;
    pet_id: string | null;
    title: string;
    kind: string;
    repeat: string;
    repeat_interval: number;
    weekdays: number;
    hour: number | null;
    minute: number | null;
    dosage: string | null;
    times_per_period: number;
    after_unit: string | null;
    if_missed: string;
  }>;
}) {
  const mine = plans.filter((plan) => plan.pet_id === petId);
  if (mine.length === 0) return <p>No care schedule on the server yet.</p>;
  return (
    <ul className="space-y-2 p-0">
      {mine.map((plan) => (
        <li key={plan.id} className="card list-none">
          <strong>{plan.title || titleCaseToken(plan.kind)}</strong>
          <div className="text-sm text-muted">
            {repeatLabel({
              repeat: plan.repeat,
              interval: plan.repeat_interval,
              weekdays: plan.weekdays,
              afterUnit: plan.after_unit,
            })}
            {" · "}
            {clockLabel(plan.hour, plan.minute)}
            {plan.times_per_period > 1 ? ` · ${plan.times_per_period} times` : ""}
            {plan.dosage ? ` · ${plan.dosage}` : ""}
          </div>
          {plan.repeat === "after" ? (
            <p className="mb-0 text-sm">Later doses follow the last time it was logged.</p>
          ) : null}
          {plan.pet_id ? (
            <CareLogButtons
              petId={plan.pet_id}
              kind={plan.kind}
              title={plan.title || plan.kind}
              planCloudId={plan.id}
              dueAt={slotTime(plan.hour, plan.minute)}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function slotTime(hour: number | null, minute: number | null): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const parts = zonedParts(new Date(), timeZone);
  const h = hour != null && hour >= 0 ? hour : 0;
  const m = minute != null && minute >= 0 ? minute : 0;
  return zonedTimeToUtc(parts.year, parts.month, parts.day, h, m, timeZone).toISOString();
}
