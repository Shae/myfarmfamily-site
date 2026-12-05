"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck } from "@/components/CircleCheck";
import { FarmIcon } from "@/components/FarmIcon";
import { Sheet } from "@/components/Sheet";
import { QueryState } from "@/components/QueryState";
import { COPY, storageLine } from "@/lib/dashboard-copy";
import { buildDashboard, dialCenterText, emptyStallFaces, visibleDashboardCards, type DashboardCardId, type DashInput, type DashLayout, type DashModel } from "@/lib/dashboard";
import { colorAt, parseCssColor, swatches } from "@/lib/bed-tint";
import { defaultKey } from "@/lib/action-icons";
import { earlyLogQuestion, groupTodos, orderedTodos, rollupTodos, todoDetail, todoHref, todoRowKey, type SheetGroupBy, type TodayTodo } from "@/lib/dashboard-today";
import { checkTodo, undoDeleteIds, undoTodo, type TodoWrite } from "@/lib/today-writes";
import { loadDashInput } from "@/lib/dashboard-load";
import { dialAddLabel, kidSessionRestricted, showDialAdd, showLogMany } from "@/lib/dial-sheet";
import { loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { PlaceScope, useAreaRows } from "@/components/FarmSections";
import { breedingCardRows, loadBreedings, loadHarvest, loadKeys, textOf } from "@/lib/farm-records";
import { keyKindLabel } from "@/lib/keys";
import { defaultLayout, layoutJson, moveCard, toggleHidden } from "@/lib/layout";
import { readPreview, withPreview } from "@/lib/preview";
import { saveDashboardLayout } from "@/lib/prefs";

const INFO: Record<DashboardCardId, string> = {
  today: COPY.info.today,
  today_logs: COPY.info.todayLogs,
  random_fact: COPY.info.fact,
  alerts: COPY.info.alerts,
  stalls: COPY.info.stalls,
  garden: COPY.info.garden,
  access: "Timed keys for Pet Sitters and vets. Each row is someone with that key and how long it lasts. Tap to manage Access.",
  locations: COPY.info.locations,
  money: COPY.info.money,
  supplies_summary: COPY.info.supplies,
  account: COPY.info.account,
  harvest: "What you've collected, like eggs, milk and honey, for the selected time window. Change the window with the dropdown. Tap an item to open it.",
  breeding: "Every female with an active breeding. Overdue first, then confirmed by due date (with days left), then unconfirmed by bred date. Lost and delivered breedings drop off. Tap a row to open that breeding.",
};

export function Dashboard() {
  const board = useQuery({ queryKey: ["dashboard"], queryFn: loadDashInput });
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const areas = useAreaRows();
  const [placeId, setPlaceId] = useState("all");
  const [areaId, setAreaId] = useState("all");
  const [mineOnly, setMineOnly] = useState(false);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setMineOnly(window.localStorage.getItem("mff-mine-only") === "1");
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  function rememberMine(on: boolean) {
    setMineOnly(on);
    window.localStorage.setItem("mff-mine-only", on ? "1" : "0");
  }
  const scoped = board.data ? scopeFarm(board.data, placeId, areaId, areas.data ?? []) : undefined;
  const model = scoped ? buildDashboard({ ...scoped, mineOnly, userId: me.data }) : undefined;
  const [editing, setEditing] = useState(false);
  const [layout, setLayout] = useState<DashLayout | null>(null);
  const [note, setNote] = useState("");
  const current = layout ?? model?.layout ?? defaultLayout();
  const quiet = new Set<DashboardCardId>();
  if (model && model.alerts.length === 0) quiet.add("alerts");
  const cards = editing ? current.order : visibleDashboardCards(current).filter((id) => !(current.onlyActive.includes(id) && quiet.has(id)));

  async function finish(next: DashLayout) {
    setLayout(next);
    setEditing(false);
    try {
      const saved = await saveDashboardLayout(layoutJson(next));
      setLayout(saved.layout);
      setNote(saved.applied ? "" : "A newer layout was already saved. Showing that one.");
    } catch {
      setNote("The layout is on this screen. It was not saved.");
    }
  }

  return (
    <div className="mff-dash" data-screen="today">
      <header className="mff-appbar">
        <h1>Dashboard</h1>
        {!online ? <span className="mff-hint">Offline</span> : null}
        {editing ? (
          <span className="flex gap-2">
            <button type="button" className="mff-icon-btn" onClick={() => void finish(defaultLayout())}>
              Reset
            </button>
            <button type="button" className="mff-icon-btn" onClick={() => void finish(current)}>
              Done
            </button>
          </span>
        ) : (
          <button type="button" className="mff-icon-btn" onClick={() => { setLayout(current); setEditing(true); }}>
            Edit
          </button>
        )}
      </header>
      {note ? <p className="mff-hint">{note}</p> : null}
      {editing ? (
        <p className="flex gap-3 text-sm">
          <label>
            <input
              type="checkbox"
              checked={current.allFacts}
              onChange={(event) => setLayout({ ...current, allFacts: event.target.checked })}
            />
            All facts
          </label>
          <label>
            <input
              type="checkbox"
              checked={current.showUnusedStalls}
              onChange={(event) => setLayout({ ...current, showUnusedStalls: event.target.checked })}
            />
            Empty stalls
          </label>
          <label>
            <input
              type="checkbox"
              checked={current.gardenActiveOnly}
              onChange={(event) => setLayout({ ...current, gardenActiveOnly: event.target.checked })}
            />
            Planted only
          </label>
        </p>
      ) : null}
      <PlaceScope
        places={board.data?.places ?? []}
        areas={areas.data ?? []}
        placeId={placeId}
        areaId={areaId}
        onPlace={(id) => {
          setPlaceId(id);
          setAreaId("all");
        }}
        onArea={setAreaId}
      />
      <QueryState query={board} label="the dashboard" />
      {model ? (
        <div className="mff-dash-grid">
          {cards.map((id) => (
            <Card
              key={id}
              id={id}
              title={titleFor(id, model.zooTitle, model.gardenTitle)}
              editing={editing}
              hidden={current.hidden.includes(id)}
              onToggle={() => setLayout(toggleHidden(current, id))}
              onMove={(direction) => setLayout(moveCard(current, id, direction))}
              mineOnly={id === "today" ? mineOnly : undefined}
              onMineOnly={id === "today" ? rememberMine : undefined}
            >
              {id === "today" ? <TodayCard model={model} /> : null}
              {id === "today_logs" ? <LogsCard model={model} /> : null}
              {id === "random_fact" ? <FactCard fact={model.fact} /> : null}
              {id === "alerts" ? <AlertsCard model={model} /> : null}
              {id === "stalls" ? <StallsCard model={{ ...model, layout: current }} /> : null}
              {id === "garden" ? <GardenCard model={{ ...model, layout: current }} /> : null}
              {id === "access" ? <KeysCard /> : null}
              {id === "locations" ? <PlacesCard model={model} /> : null}
              {id === "money" ? <MoneyCard model={model} /> : null}
              {id === "supplies_summary" ? <SuppliesCard model={model} /> : null}
              {id === "account" ? <AccountCard model={model} /> : null}
              {id === "harvest" ? <HarvestCard /> : null}
              {id === "breeding" ? <BreedingCard /> : null}
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function EmptyCard({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="mff-empty">
      <FarmIcon name={icon} size={52} />
      <p>{text}</p>
    </div>
  );
}

function scopeFarm(input: DashInput, placeId: string, areaId: string, areas: { id: string; parent_id: string | null }[]): DashInput {
  if (placeId === "all") return input;
  const areaIds = areaId === "all" ? null : descendantIds(areaId, areas);
  const pets = input.pets.filter((pet) => {
    if (pet.location_id !== placeId) return false;
    if (!areaIds) return true;
    return pet.area_id != null && areaIds.has(pet.area_id);
  });
  const petIds = new Set(pets.map((pet) => pet.id));
  const plans = input.plans.filter((plan) => {
    if (plan.pet_id && petIds.has(plan.pet_id)) return true;
    return areaIds != null && plan.area_id != null && areaIds.has(plan.area_id);
  });
  const links = input.eventPlaces ?? {};
  const events = input.events.filter((event) => {
    const places = links[event.id] ?? [];
    if (places.length === 0) return true;
    return places.includes(placeId);
  });
  return { ...input, pets, plans, events };
}

function descendantIds(root: string, areas: { id: string; parent_id: string | null }[]): Set<string> {
  const ids = new Set<string>([root]);
  let grew = true;
  while (grew && ids.size < 4 + areas.length) {
    grew = false;
    for (const area of areas) {
      if (area.parent_id && ids.has(area.parent_id) && !ids.has(area.id)) {
        ids.add(area.id);
        grew = true;
      }
    }
  }
  return ids;
}

function titleFor(id: DashboardCardId, zoo: string, garden: string): string {
  switch (id) {
    case "today":
      return COPY.today;
    case "today_logs":
      return COPY.todayLogs;
    case "random_fact":
      return COPY.fact;
    case "alerts":
      return COPY.alerts;
    case "stalls":
      return zoo;
    case "garden":
      return garden;
    case "locations":
      return COPY.locations;
    case "money":
      return COPY.money;
    case "supplies_summary":
      return COPY.supplies;
    case "account":
      return COPY.account;
    case "access":
      return "Timed keys";
    case "harvest":
      return "Harvest";
    case "breeding":
      return "Breeding - StorkWatch";
    default:
      return id;
  }
}

function Card({
  id,
  title,
  children,
  editing,
  hidden,
  onToggle,
  onMove,
  mineOnly,
  onMineOnly,
}: {
  id: DashboardCardId;
  title: string;
  children: ReactNode;
  editing?: boolean;
  hidden?: boolean;
  onToggle?: () => void;
  onMove?: (direction: -1 | 1) => void;
  mineOnly?: boolean;
  onMineOnly?: (on: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const fact = id === "random_fact";
  return (
    <section className={fact ? "mff-card mff-card-fact" : "mff-card"} aria-labelledby={`card-${id}`}>
      <div className="mff-card-title">
        {fact ? <FarmIcon name="fact" size={20} className="mff-fact-bulb" /> : null}
        <h2 id={`card-${id}`}>{title}</h2>
        <button
          type="button"
          className="mff-info"
          aria-expanded={open}
          aria-label={`About ${title}`}
          onClick={() => setOpen((value) => !value)}
        >
          <FarmIcon name="info" size={12} />
        </button>
        {onMineOnly ? (
          <label className="mine-only">
            <input type="checkbox" checked={Boolean(mineOnly)} onChange={(event) => onMineOnly(event.target.checked)} />
            Mine only
          </label>
        ) : null}
        {editing ? (
          <span className="flex gap-1">
            <button type="button" className="mff-icon-btn" aria-label="Move up the column" onClick={() => onMove?.(-1)}>↑</button>
            <button type="button" className="mff-icon-btn" aria-label="Move down the column" onClick={() => onMove?.(1)}>↓</button>
            <button type="button" className="mff-icon-btn" onClick={onToggle}>{hidden ? "Show" : "Hide"}</button>
          </span>
        ) : null}
        {id === "stalls" || id === "garden" ? (
          <Link href={withPreview(id === "garden" ? "/app/section/plants/" : "/app/animals/")} className="mff-add" aria-label={id === "garden" ? "Add a plant" : "Add an animal"}>
            <FarmIcon name="add" size={24} />
          </Link>
        ) : null}
      </div>
      {open ? <p className="mff-info-copy">{INFO[id]}</p> : null}
      <div className="mff-card-body">{children}</div>
    </section>
  );
}

function TodayCard({ model }: { model: DashModel }) {
  const client = useQueryClient();
  const [sheet, setSheet] = useState<string | null>(null);
  const open = model.dials.find((dial) => dial.key === sheet) ?? null;
  if (model.todayError) {
    return (
      <p className="mff-hint">
        {model.todayError}{" "}
        <button type="button" className="mff-more" onClick={() => void client.invalidateQueries({ queryKey: ["dashboard"] })}>
          Retry
        </button>
      </p>
    );
  }
  return (
    <>
      <div className="mff-dials">
        {model.dials.map((dial) => (
          <Dial key={dial.key} label={dial.label} done={dial.done} total={dial.total} onOpen={() => setSheet(dial.key)} />
        ))}
      </div>
      {open ? <DialSheet dial={open} model={model} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

function DialSheet({ dial, model, onClose }: { dial: DashModel["dials"][number]; model: DashModel; onClose: () => void }) {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({
    queryKey: ["profile", me.data],
    queryFn: () => loadProfile(me.data || ""),
    enabled: Boolean(me.data),
  });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  const restricted = kidSessionRestricted(profile.data, powers.data);
  const addHref = dial.key === "events" ? "/app/calendar/" : "/app/animals/";
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const rows = model.todos.filter((todo) => todo.dialKey === dial.key);
  const filtered = needle
    ? rows.filter((todo) => `${todo.name} ${todo.petName} ${todo.location}`.toLowerCase().includes(needle))
    : rows;
  const [groupBy, setGroupBy] = useState<SheetGroupBy>("none");
  const [openRoll, setOpenRoll] = useState<string | null>(null);
  const ordered = orderedTodos(filtered, dial.key as "care" | "meds" | "events" | "garden");
  const coming = ordered.filter((todo) => todo.status === "coming_up");
  const current = ordered.filter((todo) => todo.status !== "coming_up");
  const sections = groupTodos(current, groupBy);
  return (
    <Sheet title={dial.label} labelledBy="dial-sheet-title" onClose={onClose}>
      <div className="mff-sheet-head">
        <h2 id="dial-sheet-title" tabIndex={0}>{dial.label}</h2>
        {showLogMany(dial.key, restricted) ? (
          <Link href={withPreview("/app/section/log-many/")} className="mff-sheet-icon" aria-label="Log for many">
            <FarmIcon name="log_many" size={24} />
          </Link>
        ) : null}
        {showDialAdd(dial.key, restricted) ? (
          <Link href={withPreview(addHref)} className="mff-sheet-icon" aria-label={dialAddLabel(dial.key)}>
            <FarmIcon name="add" size={24} />
          </Link>
        ) : null}
      </div>
      <label className="mff-hint">
        Group by{" "}
        <select value={groupBy} onChange={(event) => setGroupBy(event.target.value as SheetGroupBy)}>
          <option value="none">No grouping</option>
          <option value="status">Status</option>
          <option value="kind">Kind</option>
          <option value="time">Time</option>
        </select>
      </label>
      {ordered.length === 0 ? <p className="mff-hint">All caught up</p> : (
        <>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" className="mb-2 w-full" />
          {sections.map((section) => (
            <section key={section.key}>
              {section.title ? <h3>{section.title}</h3> : null}
              <TodoGroups rows={section.rows} openRoll={openRoll} setOpenRoll={setOpenRoll} />
            </section>
          ))}
          {coming.length > 0 ? (
            <section>
              <h3>Coming up</h3>
              <ul className="mff-plain">
                {coming.map((todo) => (
                  <TodoRow key={todoRowKey(todo)} todo={todo} />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

function TodoGroups({
  rows,
  openRoll,
  setOpenRoll,
}: {
  rows: TodayTodo[];
  openRoll: string | null;
  setOpenRoll: (key: string | null) => void;
}) {
  const groups = rollupTodos(rows);
  return (
    <>
      {groups.map((group) =>
        group.rows.length > 1 ? (
          <div key={group.key} className="card mb-2">
            <button type="button" className="font-bold" onClick={() => setOpenRoll(openRoll === group.key ? null : group.key)}>
              {group.title} · {group.rows.length}
            </button>
            <RollActions rows={group.rows} />
            {openRoll === group.key ? (
              <ul className="mff-plain">
                {group.rows.map((todo) => (
                  <TodoRow key={todoRowKey(todo)} todo={todo} />
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <ul key={group.key} className="mff-plain">
            {group.rows.map((todo) => (
              <TodoRow key={todoRowKey(todo)} todo={todo} />
            ))}
          </ul>
        ),
      )}
    </>
  );
}

function RollActions({ rows }: { rows: TodayTodo[] }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const pending = rows.filter((todo) => todo.canLog && !todo.done && todo.nav !== "event" && todo.nav !== "new_planting");
  if (pending.length === 0) return null;
  async function all(action: "given" | "skipped") {
    for (const todo of pending) {
      const result = await checkTodo(todo, action, Boolean(readPreview()));
      if (!result.ok) {
        setNote(result.message);
        return;
      }
    }
    setNote("");
    await client.invalidateQueries({ queryKey: ["dashboard"] });
  }
  return (
    <p className="flex gap-3">
      <button type="button" className="mff-more" onClick={() => void all("given")}>Log all ({pending.length})</button>
      <button type="button" className="mff-more" onClick={() => void all("skipped")}>Skip all for today</button>
      {note ? <span className="mff-hint">{note}</span> : null}
    </p>
  );
}

function TodoRow({ todo }: { todo: TodayTodo }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [written, setWritten] = useState<TodoWrite | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const done = todo.done || Boolean(written?.ok);
  async function mark(action: "given" | "skipped", confirmed = false) {
    if (busy) return;
    if (action === "given" && !confirmed) {
      const question = earlyLogQuestion(todo, new Date());
      if (question) {
        setAsk(question);
        return;
      }
    }
    setBusy(true);
    const result = await checkTodo(todo, action, Boolean(readPreview()));
    setBusy(false);
    setNote(result.ok ? "" : result.message);
    if (result.ok) {
      setWritten(result);
      await client.invalidateQueries({ queryKey: ["dashboard"] });
    }
  }
  async function undo() {
    if (busy) return;
    setBusy(true);
    const result = await undoTodo(todo, written, Boolean(readPreview()));
    setBusy(false);
    setNote(result.ok ? "" : result.message);
    if (result.ok) {
      setWritten(null);
      await client.invalidateQueries({ queryKey: ["dashboard"] });
    }
  }
  const canCheck = todo.canLog && todo.nav !== "event" && todo.nav !== "new_planting";
  const canUndo = Boolean(written?.openId) || Boolean(undoDeleteIds(todo, written));
  const href = todoHref(todo);
  const late = todo.status === "overdue";
  return (
    <li className="app-todo">
      <FarmIcon name={defaultKey(todo.kind)} size={28} />
      <div className={late ? "app-todo-text mff-danger" : "app-todo-text"}>
        {href ? (
          <Link href={withPreview(href)}><strong>{todo.name}</strong></Link>
        ) : (
          <strong>{todo.name}</strong>
        )}
        <div className={late ? "" : "mff-hint"}>{todoDetail(todo)}</div>
        {note ? <div className="mff-hint">{note}</div> : null}
        {ask ? (
          <Sheet title="Log it again?" onClose={() => setAsk(null)}>
            <h2>Log it again?</h2>
            <p>{ask}</p>
            <p className="flex gap-3">
              <button type="button" className="mff-btn" onClick={() => { setAsk(null); void mark("given", true); }}>Log it again</button>
              <button type="button" className="mff-more" onClick={() => setAsk(null)}>Not now</button>
            </p>
          </Sheet>
        ) : null}
      </div>
      {canCheck ? (
        <span className="care-checks">
          <CircleCheck
            done={done}
            label={done ? `Undo ${todo.name}` : `Log ${todo.name}`}
            onClick={done && !canUndo ? undefined : () => void (done ? undo() : mark("given"))}
          />
          {!done && todo.planId ? (
            <button type="button" className="mff-more" onClick={() => void mark("skipped")}>Skip</button>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}

function Dial({
  label,
  done,
  total,
  onOpen,
}: {
  label: string;
  done: number;
  total: number;
  onOpen: () => void;
}) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const dash = 2 * Math.PI * 26;
  return (
    <button type="button" className="mff-dial" aria-label={`${label} dial`} onClick={onOpen}>
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill="none" stroke="var(--mff-track)" strokeWidth="8" />
        <circle
          cx="32"
          cy="32"
          r="26"
          fill="none"
          stroke="var(--mff-accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${dash * fraction} ${dash}`}
          transform="rotate(-90 32 32)"
        />
        <text x="32" y="32" textAnchor="middle" dominantBaseline="central" fill="var(--mff-ink)" fontSize="11" fontWeight="700">
          {dialCenterText(done, total)}
        </text>
      </svg>
      <span>{label}</span>
    </button>
  );
}

function LogsCard({ model }: { model: DashModel }) {
  const [all, setAll] = useState(false);
  if (model.logs.length === 0) {
    return (
      <div className="mff-empty">
        <FarmIcon name="clipboard" size={52} />
        <p>{COPY.logsEmpty}</p>
      </div>
    );
  }
  const shown = all ? model.logs : model.logs.slice(0, 5);
  return (
    <ul className="mff-plain">
      {shown.map((log) => (
        <li key={log.id}>
          {log.petId ? (
            <Link href={withPreview(`/app/animals/${log.petId}/`)}><strong>{log.title}</strong></Link>
          ) : (
            <strong>{log.title}</strong>
          )}
          <div className="mff-hint">{log.detail}</div>
        </li>
      ))}
      {model.logs.length > 5 && !all ? (
        <li>
          <button type="button" className="mff-more" onClick={() => setAll(true)}>Show all ({model.logs.length})</button>
        </li>
      ) : null}
    </ul>
  );
}

function FactCard({ fact }: { fact: string | null }) {
  if (!fact) return <p className="mff-hint">No fact for today.</p>;
  return <p>{fact}</p>;
}

function AlertsCard({ model }: { model: DashModel }) {
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("mff-alert-settings");
      if (raw) setHidden(JSON.parse(raw) as string[]);
    } catch {
      setHidden([]);
    }
  }, []);
  const alerts = model.alerts.filter((alert) => !hidden.includes(alert.icon));
  if (alerts.length === 0) {
    return (
      <div className="mff-empty">
        <FarmIcon name="check" size={52} />
        <p>{COPY.alertsEmpty}</p>
      </div>
    );
  }
  return (
    <Capped
      moreLabel="See all"
      items={alerts}
      render={(alert) => (
        <li key={alert.text} className="mff-alert">
          <FarmIcon name={alert.icon} size={22} />
          <span className="mff-danger">{alert.text}</span>
          {alert.count > 1 ? <span className="mff-badge">{alert.count}</span> : null}
        </li>
      )}
    />
  );
}

function StallsCard({ model }: { model: DashModel }) {
  const [more, setMore] = useState(false);
  if (model.stallsUsed === 0 && model.stallTypes.length === 0) {
    return (
      <div className="mff-empty">
        <FarmIcon name="barn" size={52} />
        <p>{COPY.stallsEmpty}</p>
      </div>
    );
  }
  const cap = model.stallsCapacity;
  const fraction = cap && cap > 0 ? Math.min(1, model.stallsUsed / cap) : 1;
  return (
    <>
      <div className="mff-bar-row">
        <span>{COPY.stalls}</span>
        <span>{cap == null ? String(model.stallsUsed) : `${model.stallsUsed} of ${cap}`}</span>
      </div>
      <div className="mff-bar" aria-hidden="true">
        <span style={{ width: `${fraction * 100}%` }} />
      </div>
      <ZooCells model={model} />
      {cap != null && model.stallsUsed >= cap ? (
        <p className="mff-card-link">
          <button type="button" className="mff-more" onClick={() => setMore(true)}>{COPY.getMore}</button>
        </p>
      ) : null}
      {more ? (
        <Sheet title="Get more" onClose={() => setMore(false)}>
          <h2>Get more</h2>
          <p>Use a token for one more animal slot, or open Store.</p>
          <p>
            <Link href={withPreview("/app/section/store/?topic=slots")}>Store</Link>
          </p>
          <button type="button" onClick={() => setMore(false)}>Close</button>
        </Sheet>
      ) : null}
    </>
  );
}

function readThemeColors(): { leaf: string; card: string; mark: string } | null {
  if (typeof document === "undefined") return null;
  const style = getComputedStyle(document.documentElement);
  const leaf = style.getPropertyValue("--mff-leaf").trim();
  const card = style.getPropertyValue("--mff-card").trim();
  const mark = style.getPropertyValue("--mff-mark").trim();
  if (!leaf || !card || !mark) return null;
  return { leaf, card, mark };
}

function useBedPalette(): { palette: string[]; mark: string } | null {
  const [colors, setColors] = useState(readThemeColors);
  useEffect(() => {
    const read = () => setColors(readThemeColors());
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class"] });
    return () => observer.disconnect();
  }, []);
  return useMemo(() => {
    if (!colors) return null;
    const leaf = parseCssColor(colors.leaf);
    const card = parseCssColor(colors.card);
    const mark = parseCssColor(colors.mark);
    if (leaf == null || card == null || mark == null) return null;
    return { palette: swatches(leaf, card), mark: `#${mark.toString(16).padStart(6, "0")}` };
  }, [colors]);
}

function GardenCard({ model }: { model: DashModel }) {
  const beds = useBedPalette();
  if (model.garden.length === 0) {
    return (
      <div className="mff-empty">
        <FarmIcon name="leaf" size={52} />
        <p>{COPY.gardenEmpty}</p>
      </div>
    );
  }
  const cap = model.plantSlots && model.plantSlots > 0 ? model.plantSlots : Math.max(12, model.gardenTracked);
  return (
    <>
      <div className="mff-bar-row">
        <span>Plant types</span>
        <span>{model.gardenTracked} of {cap}</span>
      </div>
      <p>
        <Link href={withPreview("/app/section/garden-calendar/")}>Garden calendar</Link>
      </p>
      {model.layout.gardenActiveOnly ? <p className="mff-hint">{model.garden.filter((row) => row.count > 0).reduce((sum, row) => sum + row.count, 0)} planted</p> : null}
      {!beds ? null : (
      <div className="dash-flow">
        {(model.layout.gardenActiveOnly ? model.garden.filter((row) => row.count > 0) : model.garden).map((row) => (
          <Link key={row.id} href={withPreview(`/app/section/plants/?type=${encodeURIComponent(row.id)}`)} className="dash-square dash-garden-cell" aria-label={row.label}>
            {row.glyph ? <FarmIcon name={row.glyph} size={28} className="dash-type-icon" color={colorAt(beds.palette, row.tint, beds.mark)} /> : null}
            <span className="dash-plant-name">{row.label}</span>
          </Link>
        ))}
        <Link href={withPreview("/app/section/plants/")} className="dash-square dash-garden-cell" aria-label="Add a plant type">
          <FarmIcon name="add" size={28} />
        </Link>
      </div>
      )}
    </>
  );
}

function ZooCells({ model }: { model: DashModel }) {
  const care = model.stallTypes.filter((cell) => cell.bucket === "care");
  const own = model.stallTypes.filter((cell) => cell.bucket !== "care");
  const unused = model.layout.showUnusedStalls && model.stallsCapacity != null ? model.stallsCapacity - model.stallsUsed : 0;
  const empty = emptyStallFaces(unused);
  return (
    <>
      {care.length > 0 ? (
        <>
          <p className="dash-group">Pets in my care</p>
          <div className="dash-flow">{care.map((cell) => <ZooCell key={`care-${cell.typeId}`} cell={cell} />)}</div>
        </>
      ) : null}
      <div className="dash-flow">
        {own.map((cell) => <ZooCell key={`${cell.own}-${cell.typeId}`} cell={cell} />)}
        {Array.from({ length: empty.squares }, (_, index) => (
          <Link key={`empty-${index}`} href={withPreview("/app/animals/")} className="dash-square dash-empty" aria-label="Empty stall">
            <FarmIcon name="add" size={28} className="dash-type-icon" />
          </Link>
        ))}
        {empty.more > 0 ? <span className="dash-square dash-empty" aria-label={`${empty.more} more empty stalls`}>+{empty.more}</span> : null}
      </div>
    </>
  );
}

function roleIcon(role: string): string {
  const key = role.trim().toLowerCase();
  if (key === "sitter" || key === "vet" || key === "family" || key === "general") return key;
  return "access";
}

function ZooCell({ cell }: { cell: DashModel["stallTypes"][number] }) {
  return (
    <Link href={withPreview(`/app/animals/?type=${encodeURIComponent(cell.typeId)}&own=${cell.own}`)} className="dash-square" aria-label={`${cell.label}, ${cell.count}`}>
      {cell.role ? <FarmIcon name={roleIcon(cell.role)} size={12} className="dash-role" /> : null}
      {cell.glyph ? <FarmIcon name={cell.glyph} size={28} className="dash-type-icon" /> : null}
      <span className="dash-count">{cell.count}</span>
    </Link>
  );
}

function Capped<T>({ items, render, moreLabel = "More" }: { items: T[]; render: (item: T) => ReactNode; moreLabel?: string }) {
  const [more, setMore] = useState(false);
  const shown = more ? items : items.slice(0, 5);
  return (
    <ul className="mff-plain">
      {shown.map(render)}
      {items.length > 5 && !more ? (
        <li>
          <button type="button" className="mff-more" onClick={() => setMore(true)}>
            {moreLabel}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function PlacesCard({ model }: { model: DashModel }) {
  if (model.places.length === 0) {
    return (
      <div className="mff-empty">
        <FarmIcon name="home" size={52} />
        <p>{COPY.locationsEmpty}</p>
      </div>
    );
  }
  return (
    <>
      <ul className="mff-places">
        {model.places.map((place) => (
          <li key={place.id}>
            <FarmIcon name="home" size={22} />
            <Link href={withPreview(`/app/section/places/?id=${place.id}`)} className="no-underline">
              {place.name}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mff-seat-row">
        <span className="mff-areas">{COPY.areas}</span>
        {model.openKeys.length > 0 ? (
          <p className="mff-keys">
            <span>{COPY.available}</span>
            {model.openKeys.map((key) => (
              <span key={key.kind} className="mff-key">
                <FarmIcon name={key.kind} size={16} />
                {key.available}
              </span>
            ))}
          </p>
        ) : null}
      </div>
    </>
  );
}

function MoneyCard({ model }: { model: DashModel }) {
  if (!model.money) {
    return (
      <div className="mff-empty">
        <FarmIcon name="payments" size={52} />
        <p>{COPY.moneyEmpty}</p>
      </div>
    );
  }
  return (
    <Link href={withPreview("/app/section/money/")} className="no-underline">
      <div className="mff-bar-row"><span>{COPY.spent}</span><span>{model.money.spent}</span></div>
      <div className="mff-bar-row"><span>{COPY.sales}</span><span>{model.money.sales}</span></div>
      <div className="mff-rule" />
      <div className="mff-bar-row mff-net"><span>{COPY.net}</span><span>{model.money.net}</span></div>
    </Link>
  );
}

function SuppliesCard({ model }: { model: DashModel }) {
  if (model.suppliesEmpty || !model.supplies) {
    return (
      <div className="mff-empty">
        <FarmIcon name="sack" size={52} />
        <p>{COPY.suppliesEmpty}</p>
      </div>
    );
  }
  return (
    <ul className="mff-plain">
      <li><Link href={withPreview("/app/section/supplies/")}>{model.supplies.low}</Link></li>
      <li><Link href={withPreview("/app/section/supplies/")}>{model.supplies.shopping}</Link></li>
    </ul>
  );
}

function KeysCard() {
  const keys = useQuery({ queryKey: ["keys"], queryFn: loadKeys });
  const rows = (keys.data?.rows ?? []).filter((row) => textOf(row, ["status"], "active") === "active");
  if (keys.data?.error) return <p className="mff-hint">{keys.data.error}</p>;
  if (rows.length === 0) return <EmptyCard icon="access" text="Nobody has access right now." />;
  return (
    <ul className="mff-plain">
      {rows.map((row) => (
        <li key={String(row.id)}>
          <Link href={withPreview("/app/section/access/")} className="no-underline">
            {keyKindLabel(textOf(row, ["preset", "seat_kind"], "key"))} key
          </Link>
          {row.end_at ? <div className="mff-hint">until {textOf(row, ["end_at"])}</div> : null}
        </li>
      ))}
    </ul>
  );
}

function HarvestCard() {
  const harvest = useQuery({ queryKey: ["harvest"], queryFn: loadHarvest });
  const rows = harvest.data?.rows ?? [];
  if (harvest.data?.error) return <p className="mff-hint">{harvest.data.error}</p>;
  if (rows.length === 0) return <EmptyCard icon="basket" text="No harvest this week." />;
  return (
    <ul className="mff-plain">
      {rows.slice(0, 8).map((row) => {
        const joined = Array.isArray(row.harvest_items) ? row.harvest_items[0] : row.harvest_items;
        const name = joined && typeof joined === "object" && "name" in joined ? String((joined as { name?: string }).name ?? "Harvest") : "Harvest";
        return (
          <li key={String(row.id)}>
            <Link href={withPreview("/app/section/harvest/")} className="no-underline">
              {name}
            </Link>
            <div className="mff-hint">{textOf(row, ["quantity"])}</div>
          </li>
        );
      })}
    </ul>
  );
}

function BreedingCard() {
  const breedings = useQuery({ queryKey: ["breedings"], queryFn: loadBreedings });
  const rows = breedingCardRows(breedings.data?.rows ?? [], new Date());
  if (breedings.data?.error) return <p className="mff-hint">{breedings.data.error}</p>;
  if (rows.length === 0) return <EmptyCard icon="stork" text="No females bred right now." />;
  return (
    <ul className="mff-plain">
      {rows.slice(0, 8).map((row) => (
        <li key={row.id}>
          <Link href={withPreview("/app/section/stork/")} className="no-underline">
            {row.name}
          </Link>
          <div className="mff-hint">{row.line}</div>
        </li>
      ))}
    </ul>
  );
}

function AccountCard({ model }: { model: DashModel }) {
  return (
    <>
      {model.storageLabel ? (
        <>
          <div className="mff-bar-row">
            <span>{storageLine(model.storageLabel.split(" of ")[0] ?? "", model.storageLabel.split(" of ")[1] ?? "")}</span>
          </div>
          <div className="mff-bar" aria-hidden="true">
            <span style={{ width: `${model.storageFraction * 100}%` }} />
          </div>
        </>
      ) : (
        <p className="mff-hint">Storage</p>
      )}
      <p>
        <Link href={withPreview("/app/account/")}>{COPY.wallet}</Link>
        <Link href={withPreview("/app/section/store/?topic=tokens")}>{model.wallet == null ? COPY.tokensUnknown : model.wallet}</Link>
      </p>
      <p className="mff-card-link">
        <Link href={withPreview("/app/section/store/?topic=slots")}>{COPY.store}</Link>
      </p>
    </>
  );
}
