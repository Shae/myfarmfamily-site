"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck } from "@/components/CircleCheck";
import { FarmIcon } from "@/components/FarmIcon";
import { Sheet } from "@/components/Sheet";
import { FieldLabel, SelectField } from "@/components/SelectField";
import { QueryState } from "@/components/QueryState";
import { COPY, storageLine } from "@/lib/dashboard-copy";
import { buildDashboard, dialCenterText, emptyStallFaces, visibleDashboardCards, type DashboardCardId, type DashLayout, type DashModel } from "@/lib/dashboard";
import { colorAt, parseCssColor, swatches } from "@/lib/bed-tint";
import { defaultKey } from "@/lib/action-icons";
import { defaultGroup, earlyLogQuestion, groupOffers, groupStorageKey, headerText, keptGroup, medicationRow, orderedTodos, paintSheet, rollActions, sheetSearchable, todoDetail, todoHref, todoRowKey, UNDO_MS, type SheetGroupBy, type SheetLine, type TodayTodo } from "@/lib/dashboard-today";
import { checkTodo, undoTodo, type TodoWrite } from "@/lib/today-writes";
import { loadDashInput } from "@/lib/dashboard-load";
import { dialAddLabel, kidSessionRestricted, showDialAdd, showLogMany } from "@/lib/dial-sheet";
import { loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { breedingCardRows, loadBreedings, loadHarvest, loadKeys, textOf } from "@/lib/farm-records";
import { keyKindLabel } from "@/lib/keys";
import { harvestThisWeek, type HarvestEntry } from "@/lib/harvest-list";
import { defaultLayout, layoutJson, moveCard, stackCards, toggleHidden } from "@/lib/layout";
import { useAreaRows } from "@/components/FarmSections";
import { readPreview, withPreview } from "@/lib/preview";
import { saveDashboardLayout } from "@/lib/prefs";
import { KeyBanner, KeyPicker } from "@/components/KeyPicker";
import {
  allowsAddPet,
  allowsAddPlace,
  applySelection,
  byContract,
  endedCopy,
  ownerStorageKey,
  pickStorageKey,
  scopeDashInput,
  selectorVisible,
} from "@/lib/key-session";
import { setActingKey } from "@/lib/supabase";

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
  const [mineOnly, setMineOnly] = useState(false);
  const [online, setOnline] = useState(true);
  const [contractId, setContractId] = useState("");
  const [endedNote, setEndedNote] = useState("");
  const mine = board.data?.keyMine;
  const signedIn = board.data?.userId ?? me.data ?? "";
  const mineStamp = mine ? `${mine.me.userId}:${mine.keys.map((key) => key.contractId).join(",")}` : "";
  useEffect(() => {
    if (!mine || !signedIn) return;
    const last = window.localStorage.getItem(pickStorageKey(signedIn)) ?? "";
    const owner = window.localStorage.getItem(ownerStorageKey(signedIn)) ?? "";
    const result = applySelection(mine, last, owner);
    setContractId(result.contractId);
    setActingKey(result.contractId);
    if (result.ended) {
      window.localStorage.setItem(pickStorageKey(signedIn), "");
      window.localStorage.setItem(ownerStorageKey(signedIn), "");
      setEndedNote(endedCopy(result.endedOwner));
    }
  }, [mine, mineStamp, signedIn]);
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
  const scoped = board.data ? scopeDashInput(board.data, contractId) : undefined;
  const model = scoped ? buildDashboard({ ...scoped, mineOnly, userId: me.data ?? signedIn }) : undefined;
  const selectedKey = mine ? byContract(mine, contractId) : null;
  const showPicker = Boolean(mine && selectorVisible(mine, signedIn, board.data?.kidKeyId));
  function chooseKey(next: string) {
    const option = mine ? byContract(mine, next) : null;
    if (!option) return;
    setContractId(option.contractId);
    setActingKey(option.contractId);
    if (signedIn) {
      window.localStorage.setItem(pickStorageKey(signedIn), option.contractId);
      window.localStorage.setItem(ownerStorageKey(signedIn), option.contractId ? option.ownerName : "");
    }
  }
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
        <div className="mff-appbar-row">
        <h1>Dashboard</h1>
        {showPicker && mine ? <KeyPicker mine={mine} contractId={contractId} onSelect={chooseKey} /> : null}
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
          <button type="button" className="mff-edit" onClick={() => { setLayout(current); setEditing(true); }}>
            Edit
          </button>
        )}
        </div>
        {selectedKey ? <KeyBanner option={selectedKey} /> : null}
      </header>
      {endedNote ? <p className="mff-hint">{endedNote}</p> : null}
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
      <QueryState query={board} label="the dashboard" />
      {model ? (
        <DashColumns cards={cards} render={(id) => (
            <Card
              key={id}
              id={id}
              title={id === "random_fact" && model.factLocked ? "Fact of the day" : titleFor(id, model.zooTitle, model.gardenTitle)}
              editing={editing}
              hidden={current.hidden.includes(id)}
              onToggle={() => setLayout(toggleHidden(current, id))}
              onMove={(direction) => setLayout(moveCard(current, id, direction))}
              canAdd={id === "stalls" ? allowsAddPet(selectedKey) : id === "locations" ? allowsAddPlace(selectedKey) : true}
              mineOnly={id === "today" ? mineOnly : undefined}
              onMineOnly={id === "today" ? rememberMine : undefined}
            >
              {id === "today" ? <TodayCard model={model} /> : null}
              {id === "today_logs" ? <LogsCard model={model} /> : null}
              {id === "random_fact" ? <FactCard fact={model.fact} glyph={model.factGlyph} locked={model.factLocked} /> : null}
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
        )} />
      ) : null}
    </div>
  );
}

function useTwoColumns(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1100px)");
    const apply = () => setWide(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return wide;
}

function DashColumns({ cards, render }: { cards: DashboardCardId[]; render: (id: DashboardCardId) => ReactNode }) {
  const wide = useTwoColumns();
  const columns = wide ? stackCards(cards) : [cards];
  return (
    <div className="mff-dash-grid">
      {columns.map((column, index) => (
        <div className="mff-dash-col" key={column[0] ?? index}>
          {column.map(render)}
        </div>
      ))}
    </div>
  );
}

const ADD: Partial<Record<DashboardCardId, { href: string; label: string }>> = {
  stalls: { href: "/app/animals/", label: "Add an animal" },
  garden: { href: "/app/section/plants/", label: "Add a plant" },
  locations: { href: "/app/section/places/", label: "Add a Place" },
  supplies_summary: { href: "/app/section/supplies/", label: "Add supply" },
};

function EmptyCard({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="mff-empty">
      <FarmIcon name={icon} size={52} />
      <p>{text}</p>
    </div>
  );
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
  canAdd = true,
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
  canAdd?: boolean;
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
        {id === "harvest" ? <span className="mff-window">This week</span> : null}
        {canAdd && ADD[id] ? (
          <Link href={withPreview(ADD[id].href)} className="mff-add" aria-label={ADD[id].label}>
            <FarmIcon name="add" size={24} />
          </Link>
        ) : null}
        {id === "account" ? (
          <span className="mff-add" aria-hidden="true">
            <FarmIcon name="badge" size={22} />
          </span>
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

const GROUP_LABEL: Record<SheetGroupBy, string> = {
  none: "No grouping",
  status: "Status",
  time: "Time",
  area: "Area",
  kind: "Kind",
};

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
  const offered = groupOffers(rows);
  const offerKey = offered.join(",");
  const [groupBy, setGroupBy] = useState<SheetGroupBy>(defaultGroup(dial.key));
  const [doneOpen, setDoneOpen] = useState(false);
  const [roll, setRoll] = useState<SheetLine | null>(null);
  const [snack, setSnack] = useState<{ text: string; undo: () => void } | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const saved = window.localStorage.getItem(groupStorageKey(dial.key));
    setGroupBy(keptGroup(saved, offerKey.split(",") as SheetGroupBy[], defaultGroup(dial.key)));
  }, [dial.key, offerKey]);
  useEffect(() => {
    if (!snack) return;
    const timer = window.setTimeout(() => setSnack(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [snack]);
  const ordered = orderedTodos(rows, dial.key as "care" | "meds" | "events" | "garden");
  const showSearch = sheetSearchable(ordered.length);
  const visible = (showSearch ? ordered.filter((todo) => `${todo.name} ${todo.petName} ${todo.location}`.toLowerCase().includes(needle)) : ordered)
    .filter((todo) => !hidden.has(todoRowKey(todo)));
  const coming = visible.filter((todo) => todo.status === "coming_up");
  const current = visible.filter((todo) => todo.status !== "coming_up");
  const lines = paintSheet(current, groupBy, new Date(), doneOpen);
  const groupOptions = offered.map((mode) => ({ value: mode, label: GROUP_LABEL[mode] }));
  function hideRows(list: TodayTodo[], text: string, undoWrites: () => Promise<void>) {
    setHidden((current) => {
      const next = new Set(current);
      for (const todo of list) next.add(todoRowKey(todo));
      return next;
    });
    setSnack({
      text,
      undo: () => {
        setHidden((current) => {
          const next = new Set(current);
          for (const todo of list) next.delete(todoRowKey(todo));
          return next;
        });
        setSnack(null);
        void undoWrites();
      },
    });
  }
  const openRoll = roll && roll.type === "roll" ? roll : null;
  return (
    <>
    <Sheet title={dial.label} labelledBy="dial-sheet-title" listenEscape={!openRoll} onClose={onClose}>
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
      {dial.total > 0 ? <p className="mff-progress">{dial.done} of {dial.total} done today</p> : null}
      {showSearch ? (
        <label className="mff-field">
          <FieldLabel>Search</FieldLabel>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, pet or area" className="mff-search" />
        </label>
      ) : null}
      <SelectField
        label="Group by"
        value={groupBy}
        options={groupOptions}
        onChange={(next) => {
          const mode = next as SheetGroupBy;
          setGroupBy(mode);
          window.localStorage.setItem(groupStorageKey(dial.key), mode);
        }}
      />
      {visible.length === 0 ? <EmptyCard icon="check" text="All caught up" /> : (
        <ul className="mff-plain">
          {lines.map((line) => (
            <SheetLineView key={lineKey(line)} line={line} onToggleDone={() => setDoneOpen((open) => !open)} onOpenRoll={setRoll} onLogged={hideRows} />
          ))}
          {coming.length > 0 ? <li className="mff-todo-head">{headerText("Coming up", coming.length, false, false)}</li> : null}
          {coming.map((todo) => (
            <TodoRow key={todoRowKey(todo)} todo={todo} onLogged={hideRows} />
          ))}
        </ul>
      )}
      {snack ? (
        <div className="mff-snack" role="status">
          <span>{snack.text}</span>
          <button type="button" onClick={snack.undo}>Undo</button>
        </div>
      ) : null}
    </Sheet>
    {openRoll ? (
      <RollSheet
        title={openRoll.title}
        rows={openRoll.rows.filter((todo) => !hidden.has(todoRowKey(todo)) && !todo.done && todo.status !== "done" && todo.status !== "skipped")}
        onClose={() => setRoll(null)}
        onLogged={hideRows}
      />
    ) : null}
    </>
  );
}

function lineKey(line: SheetLine): string {
  if (line.type === "header") return `h:${line.key}`;
  if (line.type === "roll") return `r:${line.key}`;
  return todoRowKey(line.todo);
}

function SheetLineView({
  line,
  onToggleDone,
  onOpenRoll,
  onLogged,
}: {
  line: SheetLine;
  onToggleDone: () => void;
  onOpenRoll: (line: SheetLine) => void;
  onLogged: (rows: TodayTodo[], text: string, undoWrites: () => Promise<void>) => void;
}) {
  if (line.type === "header") {
    return (
      <li>
        {line.foldable ? (
          <button type="button" className="mff-todo-head" onClick={onToggleDone}>{line.text}</button>
        ) : (
          <div className="mff-todo-head">{line.text}</div>
        )}
      </li>
    );
  }
  if (line.type === "roll") {
    return (
      <li>
        <button type="button" className="mff-todo" onClick={() => onOpenRoll(line)}>
          <span className="mff-todo-icon"><FarmIcon name={defaultKey(line.rows[0]?.kind ?? "clipboard")} size={28} /></span>
          <span className="mff-todo-copy">
            <span className="mff-todo-title">{line.title}</span>
            <span className={line.overdue ? "mff-todo-meta is-late" : "mff-todo-meta"}>{line.sub}</span>
          </span>
        </button>
      </li>
    );
  }
  return <TodoRow todo={line.todo} onLogged={onLogged} />;
}

function RollSheet({
  title,
  rows,
  onClose,
  onLogged,
}: {
  title: string;
  rows: TodayTodo[];
  onClose: () => void;
  onLogged: (rows: TodayTodo[], text: string, undoWrites: () => Promise<void>) => void;
}) {
  const pending = rows.filter((todo) => todo.canLog && todo.nav !== "event" && todo.nav !== "new_planting");
  const actions = rollActions(pending.length);
  async function writeAll(action: "given" | "skipped") {
    const writes: TodoWrite[] = [];
    for (const todo of pending) {
      const result = await checkTodo(todo, action, Boolean(readPreview()));
      if (!result.ok) return;
      writes.push(result);
    }
    onLogged(pending, action === "skipped" ? actions.skipped : "Logged", async () => {
      for (let index = 0; index < pending.length; index += 1) {
        await undoTodo(pending[index]!, writes[index] ?? null, Boolean(readPreview()));
      }
    });
  }
  return (
    <Sheet title={title} labelledBy="roll-sheet-title" front onClose={onClose}>
      <div className="mff-sheet-head">
        <h2 id="roll-sheet-title" tabIndex={0}>{title}</h2>
      </div>
      {rows.length === 0 ? <EmptyCard icon="check" text="All caught up" /> : (
        <ul className="mff-plain">
          {rows.map((todo) => (
            <TodoRow key={todoRowKey(todo)} todo={todo} petTitle onLogged={onLogged} />
          ))}
        </ul>
      )}
      {pending.length > 0 ? (
        <div className="mff-roll-foot">
          <button type="button" className="mff-btn" onClick={() => void writeAll("given")}>{actions.logAll}</button>
          <button type="button" className="mff-quiet" onClick={() => void writeAll("skipped")}>{actions.skipAll}</button>
        </div>
      ) : null}
    </Sheet>
  );
}

function TodoRow({ todo, petTitle = false, onLogged }: { todo: TodayTodo; petTitle?: boolean; onLogged: (rows: TodayTodo[], text: string, undoWrites: () => Promise<void>) => void }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<string | null>(null);
  const done = todo.done;
  async function mark(confirmed = false) {
    if (busy) return;
    if (!confirmed) {
      const question = earlyLogQuestion(todo, new Date());
      if (question) {
        setAsk(question);
        return;
      }
    }
    setBusy(true);
    const result = await checkTodo(todo, "given", Boolean(readPreview()));
    setBusy(false);
    setNote(result.ok ? "" : result.message);
    if (result.ok) {
      onLogged([todo], "Logged", async () => {
        await undoTodo(todo, result, Boolean(readPreview()));
        await client.invalidateQueries({ queryKey: ["dashboard"] });
      });
      await client.invalidateQueries({ queryKey: ["dashboard"] });
    }
  }
  const canCheck = todo.canLog && !done && todo.nav !== "event" && todo.nav !== "new_planting";
  const href = petTitle ? null : todoHref(todo);
  const title = petTitle ? (todo.petName || todo.name) : todo.name;
  const meta = petTitle ? [todo.name, todoDetail({ ...todo, petName: "", location: "" })].filter(Boolean).join(" · ") : todoDetail(todo);
  const late = todo.status === "overdue";
  const who = (todo.assigneeName ?? "").trim();
  return (
    <li className="mff-todo">
      <span className="mff-todo-icon"><FarmIcon name={defaultKey(todo.kind)} size={28} /></span>
      <div className="mff-todo-copy">
        {href ? (
          <Link href={withPreview(href)} prefetch={/\/app\/animals\/[^/?]+/.test(href) ? false : undefined} className="mff-todo-title">{title}</Link>
        ) : (
          <span className="mff-todo-title">{title}</span>
        )}
        {meta ? <div className={late ? "mff-todo-meta is-late" : "mff-todo-meta"}>{meta}</div> : null}
        {note ? <div className="mff-todo-meta">{note}</div> : null}
        {ask ? (
          <Sheet title="Log it again?" onClose={() => setAsk(null)}>
            <h2>Log it again?</h2>
            <p>{ask}</p>
            <p className="flex gap-3">
              <button type="button" className="mff-btn" onClick={() => { setAsk(null); void mark(true); }}>Log it again</button>
              <button type="button" className="mff-more" onClick={() => setAsk(null)}>Not now</button>
            </p>
          </Sheet>
        ) : null}
      </div>
      {who ? <span className="mff-avatar" aria-label={who}>{who.charAt(0)}</span> : null}
      {canCheck ? (
        medicationRow(todo) ? (
          <button type="button" className="mff-given" onClick={() => void mark()}>Given</button>
        ) : (
          <CircleCheck done={false} warn={late} label={`Log ${title}`} onClick={() => void mark()} />
        )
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
        <text x="32" y="32" textAnchor="middle" dominantBaseline="central" fill="var(--mff-ink)" fontSize="16" fontWeight="700">
          {dialCenterText(done, total)}
        </text>
      </svg>
      <span>{label}</span>
    </button>
  );
}

function LogLine({ log }: { log: DashModel["logs"][number] }) {
  const title = log.petId ? (
    <Link href={withPreview(`/app/animals/${log.petId}/`)} prefetch={false} className="mff-todo-title">{log.title}</Link>
  ) : (
    <span className="mff-todo-title">{log.title}</span>
  );
  return (
    <li className="mff-log-row">
      <span className="mff-todo-icon"><FarmIcon name={log.icon} size={28} /></span>
      <span className="mff-todo-copy">
        {title}
        {log.detail ? <div className="mff-todo-meta">{log.detail}</div> : null}
      </span>
    </li>
  );
}

function LogsCard({ model }: { model: DashModel }) {
  const [open, setOpen] = useState(false);
  if (model.logs.length === 0) {
    return (
      <div className="mff-empty">
        <FarmIcon name="clipboard" size={52} />
        <p>{COPY.logsEmpty}</p>
      </div>
    );
  }
  return (
    <>
      <ul className="mff-plain">
        {model.logs.slice(0, 5).map((log) => <LogLine key={log.id} log={log} />)}
      </ul>
      <p className="mff-card-link">
        <button type="button" className="mff-see-all" onClick={() => setOpen(true)}>
          See all ({model.logs.length})
        </button>
      </p>
      {open ? (
        <Sheet title={COPY.todayLogs} onClose={() => setOpen(false)}>
          <h2>{COPY.todayLogs}</h2>
          <ul className="mff-plain">
            {model.logs.map((log) => <LogLine key={log.id} log={log} />)}
          </ul>
        </Sheet>
      ) : null}
    </>
  );
}

function FactCard({ fact, glyph, locked }: { fact: string | null; glyph: string | null; locked: boolean }) {
  if (locked) {
    return (
      <div className="mff-fact-row">
        <span className="mff-free">Free</span>
        <Link className="mff-see-all" href={withPreview("/app/section/store/")}>Get it</Link>
      </div>
    );
  }
  if (!fact) {
    return (
      <div className="mff-fact-row">
        <span className="mff-todo-icon"><FarmIcon name="fact" size={28} /></span>
        <p className="mff-fact-text">No fact for today.</p>
      </div>
    );
  }
  return (
    <div className="mff-fact-row">
      <span className="mff-todo-icon mff-fact-bulb"><FarmIcon name={glyph || "fact"} size={24} /></span>
      <p className="mff-fact-text">{fact}</p>
    </div>
  );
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
      <div className="mff-alert">
        <FarmIcon name="check" size={24} />
        <span className="mff-alert-text">{COPY.alertsEmpty}</span>
      </div>
    );
  }
  return (
    <Capped
      moreLabel="See all"
      items={alerts}
      render={(alert) => (
        <li key={alert.text} className="mff-alert">
          <FarmIcon name={alert.icon} size={24} />
          <span className="mff-alert-text">{alert.text}</span>
          {alert.count > 1 ? <span className="mff-badge">{alert.count}</span> : null}
        </li>
      )}
    />
  );
}

function StallsCard({ model }: { model: DashModel }) {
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
        <span>{cap == null ? `${model.stallsUsed} stalls` : `${model.stallsUsed} of ${cap} stalls`}</span>
      </div>
      <div className="mff-bar" aria-hidden="true">
        <span style={{ width: `${fraction * 100}%` }} />
      </div>
      <ZooCells model={model} />
      {cap != null && model.stallsUsed >= cap ? (
        <p className="mff-card-link">
          <Link className="mff-see-all" href={withPreview("/app/section/store/?topic=slots")}>{COPY.getMore}</Link>
        </p>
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
        <span>{model.gardenTracked} of {cap} types</span>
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
  const areas = useAreaRows();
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
      <ul className="mff-place-list">
        {model.places.map((place) => {
          const count = (areas.data ?? []).filter((area) => area.location_id === place.id).length;
          return (
            <li key={place.id} className="mff-place-row">
              <span className="mff-place-tile"><FarmIcon name="home" size={22} /></span>
              <span className="mff-place-copy">
                <Link href={withPreview(`/app/section/places/?id=${place.id}`)} className="mff-place-name">{place.name}</Link>
                <span className="mff-place-areas">{count} {COPY.areas}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mff-place-foot">
        <Link href={withPreview("/app/section/places/")} className="mff-see-all">{COPY.areas}</Link>
        {model.openKeys.some((key) => key.available > 0) ? (
          <p className="mff-keys">
            <span>{COPY.available}</span>
            {model.openKeys.filter((key) => key.available > 0).map((key) => (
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
      <li className="mff-supply">
        <FarmIcon name="sack" size={22} />
        <Link href={withPreview("/app/section/supplies/")} className="mff-danger">{model.supplies.low}</Link>
      </li>
      <li className="mff-supply">
        <FarmIcon name="clipboard" size={22} />
        <Link href={withPreview("/app/section/supplies/")}>{model.supplies.shopping}</Link>
      </li>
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
  const cells = harvestThisWeek(harvestEntries(harvest.data?.rows ?? []), new Date());
  if (harvest.data?.error) return <p className="mff-hint">{harvest.data.error}</p>;
  return (
    <>
      {cells.length === 0 ? <EmptyCard icon="basket" text="No harvest this week." /> : (
        <ul className="mff-harvest">
          {cells.map((cell) => (
            <li key={cell.name} className="mff-harvest-tile" aria-label={`${cell.name} ${cell.total}`}>
              <FarmIcon name="basket" size={24} />
              <span className="mff-harvest-total">{cell.total}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mff-card-link">
        <Link className="mff-see-all" href={withPreview("/app/section/harvest/")}>Log</Link>
      </p>
    </>
  );
}

function harvestEntries(rows: Record<string, unknown>[]): HarvestEntry[] {
  return rows.map((row) => {
    const joined = Array.isArray(row.harvest_items) ? row.harvest_items[0] : row.harvest_items;
    const item = joined && typeof joined === "object" ? (joined as { name?: string; unit?: string }) : {};
    const qty = Number(row.quantity);
    return {
      id: String(row.id ?? ""),
      name: item.name || "Harvest",
      quantity: Number.isFinite(qty) ? qty : null,
      unit: String(row.original_unit ?? item.unit ?? ""),
      source: "",
      at: String(row.happened_at ?? row.created_at ?? ""),
    };
  });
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
      ) : null}
      <p className="mff-wallet">
        {model.wallet == null ? (
          <span>{COPY.wallet}{COPY.tokensUnknown}</span>
        ) : (
          <Link href={withPreview("/app/section/store/?topic=tokens")}>
            {COPY.wallet}
            <FarmIcon name="token" size={18} />
            {model.wallet}
          </Link>
        )}
      </p>
      <p className="mff-card-link">
        <Link className="mff-see-all" href={withPreview("/app/section/store/?topic=slots")}>{COPY.store}</Link>
      </p>
    </>
  );
}
