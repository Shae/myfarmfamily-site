"use client";

import { useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { COPY } from "@/lib/dashboard-copy";
import { ringCenterText } from "@/lib/dashboard";
import type { Feature } from "@/lib/marketing";
import { ThemeBar } from "@/components/play/Play";

type Task = { id: string; icon: string; title: string; meta: string; ring: "care" | "meds" };
type Log = { id: string; icon: string; title: string; action: "Given" | "Skipped"; time: string };

const TASKS: Task[] = [
  { id: "hay", icon: "food_bowl", title: "Morning hay", meta: "Goats · 6:00 AM", ring: "care" },
  { id: "pill", icon: "pill", title: "Daily pill", meta: "Dog · 6:15 AM", ring: "meds" },
  { id: "water", icon: "water_bowl", title: "Water", meta: "Any time today", ring: "care" },
];

function clock(): string {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function Ring({ label, done, total }: { label: string; done: number; total: number }) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const dash = 2 * Math.PI * 26;
  return (
    <div className="mff-ring" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="64" height="64">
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
          {ringCenterText(done, total)}
        </text>
      </svg>
      <span>{label}</span>
    </div>
  );
}

export function TodayDemo() {
  const [open, setOpen] = useState<Task[]>(TASKS);
  const [logs, setLogs] = useState<Log[]>([]);
  const careDone = logs.filter((log) => TASKS.find((task) => task.id === log.id)?.ring === "care").length;
  const medsDone = logs.filter((log) => TASKS.find((task) => task.id === log.id)?.ring === "meds").length;

  function log(task: Task, action: Log["action"]) {
    setOpen((current) => current.filter((item) => item.id !== task.id));
    setLogs((current) => [{ id: task.id, icon: task.icon, title: task.title, action, time: clock() }, ...current]);
  }

  return (
    <div className="mff-dash" data-play="today">
      <header className="mff-appbar">
        <h1>Dashboard</h1>
      </header>
      <div className="mff-dash-grid">
        <section className="mff-card" aria-labelledby="demo-today">
          <div className="mff-card-title">
            <h2 id="demo-today">{COPY.today}</h2>
          </div>
          <div className="mff-card-body">
            <div className="mff-rings">
              <Ring label={COPY.ringCare} done={careDone} total={2} />
              <Ring label={COPY.ringMeds} done={medsDone} total={1} />
              <Ring label={COPY.ringEvents} done={0} total={1} />
            </div>
            <ul className="mff-plain">
              {open.length === 0 ? <li>No care scheduled today.</li> : null}
              {open.map((task) => (
                <li key={task.id} className="app-todo">
                  <FarmIcon name={task.icon} size={28} />
                  <div>
                    <strong>{task.title}</strong>
                    <div className="mff-hint">{task.meta}</div>
                  </div>
                  <button type="button" className="app-given" onClick={() => log(task, "Given")}>
                    Given
                  </button>
                  <button type="button" className="app-given" onClick={() => log(task, "Skipped")}>
                    Skip
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="mff-card" aria-labelledby="demo-logs">
          <div className="mff-card-title">
            <h2 id="demo-logs">{COPY.todayLogs}</h2>
          </div>
          <div className="mff-card-body">
            {logs.length === 0 ? (
              <div className="mff-empty">
                <FarmIcon name="quill" size={52} />
                <p>{COPY.logsEmpty}</p>
              </div>
            ) : (
              <ul className="mff-plain">
                {logs.map((row) => (
                  <li key={row.id} className="app-log">
                    <FarmIcon name="check" size={20} />
                    <FarmIcon name={row.icon} size={20} />
                    <span className="app-log-title">{row.title}</span>
                    <span className="app-log-action">{row.action}</span>
                    <span className="mff-hint">{row.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
      <p className="play-note">A try-it of Today. Given and Skip write a row here. Nothing is saved.</p>
    </div>
  );
}

export function GardenDemo() {
  const [watered, setWatered] = useState(false);
  return (
    <div className="mff-dash" data-play="garden">
      <section className="mff-card">
        <div className="mff-card-title">
          <h2>{COPY.garden}</h2>
        </div>
        <div className="mff-card-body">
          <div className="app-plant">
            <FarmIcon name="seedling" size={48} />
            <div>
              <strong>Tomato</strong>
              <div className="mff-hint">In the ground · Full sun</div>
            </div>
          </div>
          <div className="app-plant">
            <FarmIcon name="seedling" size={48} />
            <div>
              <strong>Houseplant</strong>
              <div className="mff-hint">On the sill</div>
            </div>
          </div>
          <button type="button" className="app-given" disabled={watered} onClick={() => setWatered(true)}>
            {watered ? "Watered" : "Log watering"}
          </button>
          {watered ? (
            <div className="app-log">
              <FarmIcon name="check" size={20} />
              <FarmIcon name="water_bowl" size={20} />
              <span className="app-log-title">Water</span>
              <span className="app-log-action">Given</span>
              <span className="mff-hint">{clock()}</span>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

const HARVEST = [
  { id: "eggs", name: "Eggs", unit: "this week" },
  { id: "milk", name: "Milk", unit: "gal" },
];

export function HarvestDemo() {
  const [counts, setCounts] = useState({ eggs: 12, milk: 0 });
  return (
    <div className="mff-dash" data-play="harvest">
      <div className="app-harvest">
        {HARVEST.map((cell) => (
          <button
            key={cell.id}
            type="button"
            className="mff-card app-harvest-cell"
            onClick={() => setCounts((current) => ({ ...current, [cell.id]: current[cell.id as "eggs" | "milk"] + (cell.id === "eggs" ? 12 : 1) }))}
          >
            <FarmIcon name="basket" size={28} />
            <strong>{cell.name}</strong>
            <span className="mff-hint">
              {counts[cell.id as "eggs" | "milk"]} {cell.unit}
            </span>
          </button>
        ))}
      </div>
      <p className="play-note">Tap a harvest cell to log more. It stays on this page.</p>
    </div>
  );
}

export function StorkDemo() {
  const [checks, setChecks] = useState<string[]>([]);
  return (
    <div className="mff-dash" data-play="stork">
      <section className="mff-card">
        <div className="mff-card-title">
          <FarmIcon name="clipboard" size={22} />
          <h2>Stork Watch</h2>
        </div>
        <div className="mff-card-body">
          <div className="app-plant">
            <FarmIcon name="dog" size={48} />
            <div>
              <strong>Daisy · Expecting</strong>
              <div className="mff-hint">A check said pregnant · due window open</div>
            </div>
          </div>
          {["Ultrasound", "Palpation", "Seen"].map((check) => (
            <button
              key={check}
              type="button"
              className="app-given"
              disabled={checks.includes(check)}
              onClick={() => setChecks((current) => [check, ...current])}
            >
              {checks.includes(check) ? `${check} logged` : `Log ${check.toLowerCase()}`}
            </button>
          ))}
          {checks.map((check) => (
            <div key={check} className="app-log">
              <FarmIcon name="check" size={20} />
              <FarmIcon name="clipboard" size={20} />
              <span className="app-log-title">{check}</span>
              <span className="app-log-action">Logged</span>
            </div>
          ))}
          <p className="play-note">Possible, Expecting, Due soon, Delivered. Not medical advice.</p>
        </div>
      </section>
    </div>
  );
}

export function TransferDemo() {
  const [sent, setSent] = useState(false);
  return (
    <div className="mff-dash" data-play="transfer">
      <section className="mff-card">
        <div className="app-plant">
          <FarmIcon name="dog" size={48} />
          <div>
            <strong>Daisy</strong>
            <div className="mff-hint">Logs, notes, medications, and health records</div>
          </div>
        </div>
        <button type="button" className="app-given" onClick={() => setSent(true)}>
          {sent ? "Accepted in Messages" : "Send to the new family"}
        </button>
      </section>
    </div>
  );
}

const CARD_ORDER = ["Today's progress", "Today's Logs", "My Garden", "Places and Access"];

export function LayoutDemo() {
  const [order, setOrder] = useState(CARD_ORDER);
  function move(index: number, direction: -1 | 1) {
    const next = index + direction;
    if (next < 0 || next >= order.length) return;
    const copy = [...order];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    setOrder(copy);
  }
  return (
    <div className="mff-dash">
      <ThemeBar />
      <section className="mff-card">
        <div className="mff-card-title">
          <h2>Edit dashboard</h2>
        </div>
        <ul className="mff-plain">
          {order.map((title, index) => (
            <li key={title} className="app-todo">
              <span>{title}</span>
              <button type="button" className="app-given" aria-label={`Move ${title} up`} onClick={() => move(index, -1)}>
                Up
              </button>
              <button type="button" className="app-given" aria-label={`Move ${title} down`} onClick={() => move(index, 1)}>
                Down
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function FeatureDemo({ feature }: { feature: Feature }) {
  if (feature.slug === "animals") return <TodayDemo />;
  if (feature.slug === "garden") return <GardenDemo />;
  if (feature.slug === "harvest") return <HarvestDemo />;
  if (feature.slug === "breeding") return <StorkDemo />;
  if (feature.slug === "transfers" || feature.slug === "messages") return <TransferDemo />;
  if (feature.slug === "customize") return <LayoutDemo />;
  if (feature.slug === "family" || feature.slug === "places") return <PlacesDemo />;
  if (feature.slug === "supplies") return <SuppliesDemo />;
  if (feature.slug === "money") return <MoneyDemo />;
  if (feature.slug === "cloud") return <CloudDemo />;
  if (feature.slug === "gallery") return <GalleryDemo />;
  return null;
}

function PlacesDemo() {
  return (
    <div className="mff-dash">
      <section className="mff-card">
        <div className="mff-card-title">
          <h2>{COPY.locations}</h2>
        </div>
        <ul className="mff-places">
          <li>
            <FarmIcon name="home" size={22} />
            <span>Home</span>
          </li>
          <li>
            <FarmIcon name="barn" size={22} />
            <span>Barn · 2 Areas</span>
          </li>
        </ul>
        <div className="mff-seat-row">
          <span className="mff-areas">{COPY.areas}</span>
          <p className="mff-keys">
            <span>{COPY.available}</span>
            <span className="mff-key">
              <FarmIcon name="sitter" size={16} />2
            </span>
            <span className="mff-key">
              <FarmIcon name="vet" size={16} />1
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}

function SuppliesDemo() {
  const items = ["Layer pellets", "Goat mineral"];
  const [bought, setBought] = useState<string[]>([]);
  return (
    <div className="mff-dash" data-play="supplies">
      <section className="mff-card">
        <div className="mff-card-title">
          <h2>{COPY.supplies}</h2>
        </div>
        <ul className="mff-plain">
          {items.map((item) => (
            <li key={item} className="app-todo">
              <FarmIcon name="sack" size={28} />
              <label>
                <input
                  type="checkbox"
                  checked={bought.includes(item)}
                  onChange={() => setBought((current) => (current.includes(item) ? current.filter((name) => name !== item) : [...current, item]))}
                />
                <span className={bought.includes(item) ? "bought" : ""}>{item}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function MoneyDemo() {
  return (
    <div className="mff-dash">
      <section className="mff-card">
        <div className="mff-card-title">
          <FarmIcon name="payments" size={22} />
          <h2>{COPY.money}</h2>
        </div>
        <div className="mff-card-body">
          <div className="mff-bar-row">
            <span>{COPY.spent}</span>
            <span>$12.00</span>
          </div>
          <div className="mff-bar-row">
            <span>{COPY.sales}</span>
            <span>$18.00</span>
          </div>
          <div className="mff-bar-row">
            <span>{COPY.net}</span>
            <span>$6.00</span>
          </div>
        </div>
      </section>
    </div>
  );
}

function CloudDemo() {
  return (
    <div className="mff-dash">
      <section className="mff-card">
        <div className="mff-card-title">
          <FarmIcon name="cloud" size={22} />
          <h2>{COPY.account}</h2>
        </div>
        <div className="mff-card-body">
          <p>Cloud</p>
          <p className="mff-hint">Free keeps about 60 days and one thumbnail. The website opens Cloud or higher.</p>
        </div>
      </section>
    </div>
  );
}

function GalleryDemo() {
  return (
    <div className="mff-dash">
      <section className="mff-card">
        <div className="mff-empty">
          <FarmIcon name="gallery" size={52} />
          <p>No gallery photos yet.</p>
        </div>
      </section>
    </div>
  );
}
