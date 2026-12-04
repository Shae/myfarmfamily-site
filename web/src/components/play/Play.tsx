"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FEATURES, type Feature } from "@/lib/marketing";
import { PUBLIC_THEMES } from "@/lib/public-themes";
import { themeCssVars, type ThemeTokens } from "@/lib/theme";

function reduceMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function applyPublicTheme(theme: ThemeTokens) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(themeCssVars(theme))) {
    root.style.setProperty(name, value);
  }
  root.dataset.look = theme.id;
}

export function Reveal({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion()) return;
    el.classList.add("will-reveal");
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        el.classList.add("is-in");
        watcher.disconnect();
      },
      { threshold: 0.16 },
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function Tilt({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  function move(event: React.PointerEvent) {
    const el = ref.current;
    if (!el || reduceMotion()) return;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    el.style.transform = `rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
  }
  return (
    <div
      ref={ref}
      className={`tilt-card ${className}`}
      onPointerMove={move}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "";
      }}
    >
      {children}
    </div>
  );
}

const PIECES = [
  { kind: "dog", label: "Dog", hint: "The morning pill" },
  { kind: "chickens", label: "Chickens", hint: "The eggs" },
  { kind: "tomato", label: "Tomato bed", hint: "The one you waited on" },
  { kind: "houseplant", label: "Houseplant", hint: "The sill" },
] as const;

type Kind = (typeof PIECES)[number]["kind"];

function lightsFor(kinds: Kind[]) {
  return {
    Animals: kinds.some((kind) => kind === "dog" || kind === "chickens"),
    Garden: kinds.some((kind) => kind === "tomato" || kind === "houseplant"),
    Harvest: kinds.some((kind) => kind === "chickens" || kind === "tomato"),
  };
}

export function FarmScene() {
  const yard = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<{ id: number; kind: Kind; x: number; y: number }[]>([]);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const nextId = useRef(1);

  function add(kind: Kind) {
    setPlaced((current) => {
      if (current.some((piece) => piece.kind === kind)) return current;
      const spot = current.length;
      return [...current, { id: nextId.current++, kind, x: 18 + (spot % 2) * 42, y: 22 + Math.floor(spot / 2) * 36 }];
    });
  }

  function onYardPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const target = (event.target as HTMLElement).closest("[data-piece]") as HTMLElement | null;
    if (!target || !yard.current) return;
    const id = Number(target.dataset.piece);
    const piece = placed.find((item) => item.id === id);
    if (!piece) return;
    const box = yard.current.getBoundingClientRect();
    drag.current = { id, dx: event.clientX - box.left - (piece.x / 100) * box.width, dy: event.clientY - box.top - (piece.y / 100) * box.height };
    target.setPointerCapture(event.pointerId);
  }

  function onYardPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current || !yard.current) return;
    const box = yard.current.getBoundingClientRect();
    const x = Math.min(84, Math.max(6, ((event.clientX - box.left - drag.current.dx) / box.width) * 100));
    const y = Math.min(78, Math.max(8, ((event.clientY - box.top - drag.current.dy) / box.height) * 100));
    const id = drag.current.id;
    setPlaced((current) => current.map((piece) => (piece.id === id ? { ...piece, x, y } : piece)));
  }

  function onYardPointerUp() {
    drag.current = null;
  }

  const lights = lightsFor(placed.map((piece) => piece.kind));

  return (
    <div className="farm-scene" data-play="farm">
      <div className="piece-tray" role="group" aria-label="Add someone to the family">
        {PIECES.map((piece) => {
          const on = placed.some((item) => item.kind === piece.kind);
          return (
            <button key={piece.kind} type="button" aria-pressed={on} onClick={() => (on ? setPlaced((current) => current.filter((item) => item.kind !== piece.kind)) : add(piece.kind))}>
              <PieceArt kind={piece.kind} />
              <span>{on ? `Remove ${piece.label.toLowerCase()}` : `Add ${piece.label.toLowerCase()}`}</span>
            </button>
          );
        })}
      </div>
      <div
        ref={yard}
        className="farm-yard"
        onPointerDown={onYardPointerDown}
        onPointerMove={onYardPointerMove}
        onPointerUp={onYardPointerUp}
        onPointerCancel={onYardPointerUp}
      >
        <p className="yard-label">{placed.length === 0 ? "The place is quiet. Add who lives here." : "Drag them where they belong."}</p>
        {placed.map((piece) => (
          <button
            key={piece.id}
            type="button"
            className="yard-piece"
            data-piece={piece.id}
            style={{ left: `${piece.x}%`, top: `${piece.y}%` }}
            aria-label={`${PIECES.find((item) => item.kind === piece.kind)?.label}. Drag to move, or use the button above to remove.`}
          >
            <PieceArt kind={piece.kind} />
          </button>
        ))}
      </div>
      <ul className="farm-lights">
        {(
          [
            ["Animals", "/features/animals/"],
            ["Garden", "/features/garden/"],
            ["Harvest", "/features/harvest/"],
          ] as const
        ).map(([label, href]) => (
          <li key={label} className={lights[label] ? "lit" : ""}>
            <Link href={href}>{label}</Link>
            <span>{lights[label] ? "Lights up" : "Waiting"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PieceArt({ kind }: { kind: Kind }) {
  if (kind === "dog") {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="34" cy="40" rx="16" ry="12" fill="currentColor" />
        <circle cx="46" cy="28" r="9" fill="currentColor" />
        <circle cx="50" cy="26" r="1.4" fill="var(--mff-card)" />
        <path d="M18 36c-8 2-10 10-6 12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "chickens") {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <ellipse cx="30" cy="40" rx="14" ry="10" fill="currentColor" />
        <circle cx="42" cy="34" r="7" fill="currentColor" />
        <path d="M48 34h6" stroke="var(--mff-accent)" strokeWidth="2" />
        <path d="M24 28c2-8 8-8 8 0" fill="var(--mff-accent)" />
      </svg>
    );
  }
  if (kind === "tomato") {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="14" y="40" width="36" height="10" rx="2" fill="currentColor" opacity="0.45" />
        <circle cx="26" cy="32" r="8" fill="var(--mff-danger)" />
        <circle cx="38" cy="30" r="7" fill="var(--mff-danger)" />
        <path d="M30 22c4-6 10-4 8 2" fill="var(--mff-fab)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 46c8 0 10-8 10-14 0-8-6-12-10-16-4 4-10 8-10 16 0 6 2 14 10 14z" fill="var(--mff-fab)" />
      <rect x="29" y="44" width="6" height="10" rx="1" fill="currentColor" />
    </svg>
  );
}

export function ThemeBar() {
  const [current, setCurrent] = useState("jungle");
  return (
    <div className="theme-bar" data-play="themes">
      <p className="m-0 font-bold">Try a real look</p>
      <div className="theme-row" role="listbox" aria-label="App color sets">
        {PUBLIC_THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            role="option"
            aria-label={`${theme.title} look`}
            aria-selected={current === theme.id}
            className={current === theme.id ? "on" : ""}
            onClick={() => {
              applyPublicTheme(theme);
              setCurrent(theme.id);
            }}
          >
            <span className="swatch" aria-hidden="true">
              <i style={{ background: theme.bar }} />
              <i style={{ background: theme.page }} />
              <i style={{ background: theme.accent }} />
            </span>
            {theme.title}
          </button>
        ))}
      </div>
    </div>
  );
}

const CARE = [
  { id: "hay", label: "6am hay for the goats" },
  { id: "pill", label: "The dog's pill" },
  { id: "water", label: "Water the tomatoes before the heat" },
];

export function CareRingDemo() {
  const [done, setDone] = useState<string[]>([]);
  const fraction = done.length / CARE.length;
  const dash = 2 * Math.PI * 26;
  function toggle(id: string) {
    setDone((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }
  return (
    <div className="play-demo" data-play="care">
      <div className="mff-rings" aria-hidden="true">
        <div className="mff-ring">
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
            <text x="32" y="32" textAnchor="middle" dominantBaseline="central" fill="var(--mff-ink)" fontSize="12" fontWeight="700">
              {done.length}/{CARE.length}
            </text>
          </svg>
          <span>Care</span>
        </div>
      </div>
      <ul className="play-checks">
        {CARE.map((task) => (
          <li key={task.id}>
            <label>
              <input type="checkbox" checked={done.includes(task.id)} onChange={() => toggle(task.id)} />
              {task.label}
            </label>
          </li>
        ))}
      </ul>
      <p className="play-note">A try-it of Today's progress. Checking a task fills the ring. Nothing is saved.</p>
    </div>
  );
}

export function PlantSheetDemo() {
  const [days, setDays] = useState(70);
  const [sun, setSun] = useState("Full sun");
  const weeks = Math.max(1, Math.ceil(days / 7));
  return (
    <div className="play-demo" data-play="garden">
      <p className="m-0 font-bold">An info sheet</p>
      <div className="sun-row" role="group" aria-label="Sun">
        {["Full sun", "Part sun", "Shade"].map((option) => (
          <button key={option} type="button" aria-pressed={sun === option} className={sun === option ? "on" : ""} onClick={() => setSun(option)}>
            {option}
          </button>
        ))}
      </div>
      <label className="scrub">
        Days to harvest: {days}
        <input type="range" min={30} max={120} value={days} onChange={(event) => setDays(Number(event.target.value))} />
      </label>
      <p className="play-note">
        {sun}. About {weeks} weeks if you planted this morning. Variety is your note. This is the sheet, not a claim about a library plant.
      </p>
    </div>
  );
}

export function StorkDemo() {
  const [gestation, setGestation] = useState(150);
  const [left, setLeft] = useState(18);
  const [checked, setChecked] = useState(true);
  const dueSoon = left > 0 && left <= gestation * 0.1;
  const status = left <= 0 ? "Due" : dueSoon ? "Due soon" : checked ? "Expecting" : "Possible";
  return (
    <div className="play-demo" data-play="stork">
      <p className="stork-status">{status}</p>
      <label className="scrub">
        Usual gestation: {gestation} days
        <input
          type="range"
          min={30}
          max={340}
          value={gestation}
          onChange={(event) => {
            const next = Number(event.target.value);
            setGestation(next);
            setLeft((current) => Math.min(current, next));
          }}
        />
      </label>
      <label className="scrub">
        Days left in the window: {left}
        <input type="range" min={0} max={gestation} value={left} onChange={(event) => setLeft(Number(event.target.value))} />
      </label>
      <label className="play-checks">
        <input type="checkbox" checked={checked} onChange={() => setChecked((value) => !value)} />A check said pregnant
      </label>
      <p className="play-note">
        Possible means bred and not checked yet. Expecting means a check said pregnant. Due soon is the last tenth. Not medical advice. You set the numbers here. The app uses her type or a vet date.
      </p>
    </div>
  );
}

export function DoseDemo() {
  const [weight, setWeight] = useState("40");
  const [unit, setUnit] = useState<"lb" | "kg">("lb");
  const [perKg, setPerKg] = useState("5");
  const [perMl, setPerMl] = useState("50");
  const w = Number(weight);
  const mg = Number(perKg);
  const strength = Number(perMl);
  const kg = unit === "kg" ? w : w / 2.2046226218;
  const ready = w > 0 && mg > 0 && strength > 0;
  const ml = ready ? (kg * mg) / strength : 0;
  return (
    <div className="play-demo" data-play="dose">
      <div className="dose-grid">
        <label>
          Weight
          <input inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} />
        </label>
        <label>
          Unit
          <select value={unit} onChange={(event) => setUnit(event.target.value as "lb" | "kg")}>
            <option value="lb">lb</option>
            <option value="kg">kg</option>
          </select>
        </label>
        <label>
          mg per kg
          <input inputMode="decimal" value={perKg} onChange={(event) => setPerKg(event.target.value)} />
        </label>
        <label>
          mg per mL
          <input inputMode="decimal" value={perMl} onChange={(event) => setPerMl(event.target.value)} />
        </label>
      </div>
      <p>
        {ready
          ? `${kg.toFixed(2)} kg × ${mg} mg/kg = ${(kg * mg).toFixed(1)} mg. ÷ ${strength} mg/mL = ${ml.toFixed(2)} mL.`
          : "Enter a weight and both strengths to see the arithmetic."}
      </p>
      <p className="play-note">The math, shown, so you can check it. Always follow the dose your vet gives you. Nothing here is a prescription, and nothing is saved.</p>
    </div>
  );
}

const FACTS = [
  "Sample card. The real fact is picked for the kinds you keep.",
  "Another sample. Tap the card in the app to read more, or to ask for a new one.",
  "One more sample of the card. It is a free gift in the Store. This website does not write your history.",
];

export function FactDeck() {
  const [index, setIndex] = useState(0);
  return (
    <div className="play-demo" data-play="fact">
      <p className="fact-card">{FACTS[index]}</p>
      <button type="button" className="btn" onClick={() => setIndex((value) => (value + 1) % FACTS.length)}>
        Another sample
      </button>
    </div>
  );
}

export function HarvestTally() {
  const [eggs, setEggs] = useState(12);
  return (
    <div className="play-demo" data-play="harvest">
      <p className="m-0 font-bold">Eggs this week</p>
      <p className="tally">{eggs}</p>
      <button type="button" className="btn" onClick={() => setEggs((value) => value + 12)}>
        Log another dozen
      </button>
      <p className="play-note">A try-it of a harvest log. It stays on this page.</p>
    </div>
  );
}

export function SitterKey() {
  const [open, setOpen] = useState(false);
  return (
    <div className="play-demo" data-play="sitter">
      <button type="button" className="btn" aria-pressed={open} onClick={() => setOpen((value) => !value)}>
        {open ? "Close the sitter key" : "Hand the dog to a sitter"}
      </button>
      {open ? (
        <p className="fact-card">
          Sitter key · the dog, the pill, the vet's note. It ends on its own. This is a picture of that key, not a real seat.
        </p>
      ) : (
        <p className="play-note">A timed key for the records they need. No three-page note.</p>
      )}
    </div>
  );
}

export function SupplyChecks() {
  const items = ["Layer pellets", "Goat mineral", "Tomato feed"];
  const [bought, setBought] = useState<string[]>([]);
  return (
    <div className="play-demo" data-play="supplies">
      <ul className="play-checks">
        {items.map((item) => (
          <li key={item}>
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
      <p className="play-note">Check them off at the store. A try-it of the shopping list. Nothing is saved.</p>
    </div>
  );
}

export function FeatureRail() {
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);

  function scrollBy(direction: number) {
    scroller.current?.scrollBy({ left: direction * 280, behavior: reduceMotion() ? "auto" : "smooth" });
  }

  return (
    <div className="rail-wrap" data-play="rail">
      <div className="rail-controls">
        <button type="button" onClick={() => scrollBy(-1)} aria-label="Previous features">
          Previous
        </button>
        <button type="button" onClick={() => scrollBy(1)} aria-label="Next features">
          Next
        </button>
      </div>
      <div
        ref={scroller}
        className="feature-rail"
        tabIndex={0}
        aria-label="The pieces already in the family"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") scrollBy(1);
          if (event.key === "ArrowLeft") scrollBy(-1);
        }}
        onPointerDown={(event) => {
          if (!scroller.current) return;
          drag.current = { x: event.clientX, left: scroller.current.scrollLeft };
          scroller.current.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current || !scroller.current) return;
          scroller.current.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        {FEATURES.map((feature) => (
          <Tilt key={feature.slug}>
            <article className="card rail-card">
              <h3 className="serif mt-0 text-2xl">
                <Link href={`/features/${feature.slug}/`}>{feature.title}</Link>
              </h3>
              <p>{feature.forYou}</p>
            </article>
          </Tilt>
        ))}
      </div>
    </div>
  );
}

export function FeatureDemo({ feature }: { feature: Feature }) {
  if (feature.slug === "animals") return <CareRingDemo />;
  if (feature.slug === "garden") return <PlantSheetDemo />;
  if (feature.slug === "harvest") return <HarvestTally />;
  if (feature.slug === "breeding") return <StorkDemo />;
  if (feature.slug === "customize") return <ThemeBar />;
  if (feature.slug === "family") return <SitterKey />;
  if (feature.slug === "supplies") return <SupplyChecks />;
  return null;
}
