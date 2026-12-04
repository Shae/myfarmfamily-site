"use client";

import { useState } from "react";
import { CircleCheck } from "@/components/CircleCheck";
import { FarmIcon } from "@/components/FarmIcon";
import { COPY } from "@/lib/dashboard-copy";
import { ringCenterText } from "@/lib/dashboard";
import type { Feature } from "@/lib/marketing";
import { ThemeBar } from "@/components/play/Play";
import { DEMO_NOTE, DemoLogList, toggleEntry, type DemoEntry } from "@/components/play/demo-log";

type Task = { id: string; icon: string; title: string; meta: string; ring: "care" | "meds" };

const TASKS: Task[] = [
  { id: "hay", icon: "food_bowl", title: "Morning hay", meta: "Goats · 6:00 AM", ring: "care" },
  { id: "pill", icon: "pill", title: "Daily pill", meta: "Dog · 6:15 AM", ring: "meds" },
  { id: "water", icon: "water_bowl", title: "Water", meta: "Any time today", ring: "care" },
];

function Ring({ label, done, total }: { label: string; done: number; total: number }) {
  const fraction = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
  const dash = 2 * Math.PI * 26;
  return (
    <div className="mff-ring" role="img" aria-label={`${label} dial`}>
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
  const [logs, setLogs] = useState<DemoEntry[]>([]);
  const careDone = logs.filter((log) => TASKS.find((task) => task.id === log.id)?.ring === "care").length;
  const medsDone = logs.filter((log) => TASKS.find((task) => task.id === log.id)?.ring === "meds").length;

  function toggle(task: Task) {
    setLogs((current) => toggleEntry(current, task.id, task.title));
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
              {TASKS.map((task) => (
                <li key={task.id} className="app-todo">
                  <FarmIcon name={task.icon} size={28} />
                  <div className="app-todo-text">
                    <strong>{task.title}</strong>
                    <div className="mff-hint">{task.meta}</div>
                  </div>
                  <CircleCheck
                    done={logs.some((row) => row.id === task.id)}
                    label={`Example: check ${task.title}`}
                    onClick={() => toggle(task)}
                  />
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
              <DemoLogList entries={logs} onRemove={(id) => setLogs((current) => current.filter((row) => row.id !== id))} />
            )}
          </div>
        </section>
      </div>
      <p className="play-note">{DEMO_NOTE}</p>
    </div>
  );
}

export function GardenDemo() {
  const [logs, setLogs] = useState<DemoEntry[]>([]);
  const watered = logs.some((row) => row.id === "water");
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
          <div className="app-todo">
            <FarmIcon name="water_bowl" size={28} />
            <div className="app-todo-text">
              <strong>Water</strong>
              <div className="mff-hint">Tomato</div>
            </div>
            <CircleCheck
              done={watered}
              label="Example: check watering"
              onClick={() => setLogs((current) => toggleEntry(current, "water", "Water · Tomato"))}
            />
          </div>
          <DemoLogList entries={logs} onRemove={(id) => setLogs((current) => current.filter((row) => row.id !== id))} />
        </div>
      </section>
      <p className="play-note">{DEMO_NOTE}</p>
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
      <p className="play-note">Tap a cell to add to the basket. It&apos;s just for fun here, so nothing is saved.</p>
    </div>
  );
}

export function StorkDemo() {
  const [logs, setLogs] = useState<DemoEntry[]>([]);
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
              <div className="mff-hint">Pregnancy check: Pregnant · due window open</div>
            </div>
          </div>
          {["Ultrasound", "Palpation", "Seen"].map((check) => (
            <div key={check} className="app-todo">
              <FarmIcon name="clipboard" size={28} />
              <div className="app-todo-text">
                <strong>{check}</strong>
              </div>
              <CircleCheck
                done={logs.some((row) => row.id === check)}
                label={`Example: check ${check}`}
                onClick={() => setLogs((current) => toggleEntry(current, check, `${check} recorded`))}
              />
            </div>
          ))}
          <DemoLogList entries={logs} onRemove={(id) => setLogs((current) => current.filter((row) => row.id !== id))} />
          <p className="play-note">{DEMO_NOTE} Possible, Expecting, Due soon, Delivered. A guide for your calendar, and your vet has the final word.</p>
        </div>
      </section>
    </div>
  );
}

export function TransferDemo() {
  const [logs, setLogs] = useState<DemoEntry[]>([]);
  return (
    <div className="mff-dash" data-play="transfer">
      <section className="mff-card">
        <div className="app-plant">
          <FarmIcon name="dog" size={48} />
          <div>
            <strong>Daisy</strong>
            <div className="mff-hint">Photos, documents, health records, logs, notes, meds, and care plans</div>
          </div>
        </div>
        <p className="mff-hint">Show a QR code, send it to a contact in the app, or email a link. They review it and tap Accept pets.</p>
        <CircleCheck
          done={logs.some((row) => row.id === "sent")}
          label="Example: mark the transfer sent"
          onClick={() => setLogs((current) => toggleEntry(current, "sent", "Example marked sent"))}
        />
        <DemoLogList entries={logs} onRemove={(id) => setLogs((current) => current.filter((row) => row.id !== id))} />
        <p className="play-note">{DEMO_NOTE}</p>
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
              <span className="app-move">
                <button type="button" className="app-given" aria-label={`Move ${title} up`} onClick={() => move(index, -1)}>
                  Up
                </button>
                <button type="button" className="app-given" aria-label={`Move ${title} down`} onClick={() => move(index, 1)}>
                  Down
                </button>
              </span>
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
  const [logs, setLogs] = useState<DemoEntry[]>([]);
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
              <span className={logs.some((row) => row.id === item) ? "bought app-todo-text" : "app-todo-text"}>{item}</span>
              <CircleCheck
                done={logs.some((row) => row.id === item)}
                label={`Example: check ${item}`}
                onClick={() => setLogs((current) => toggleEntry(current, item, `Checked off ${item}`))}
              />
            </li>
          ))}
        </ul>
        <DemoLogList entries={logs} onRemove={(id) => setLogs((current) => current.filter((row) => row.id !== id))} />
      </section>
      <p className="play-note">{DEMO_NOTE}</p>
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
          <p>Cloud Backed Account</p>
          <p className="mff-hint">Any MFF Subscription backs up your farm and opens it on the web.</p>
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
          <p>Your first photo will look lovely here.</p>
        </div>
      </section>
    </div>
  );
}
