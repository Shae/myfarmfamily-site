"use client";

import { useEffect, useRef, useState } from "react";
import { SelectField } from "@/components/SelectField";
import { PUBLIC_THEMES } from "@/lib/public-themes";

const FREE_LOOKS = new Set([
  "jungle",
  "clean_forest",
  "clean_barn",
  "clean_lake",
  "clean_plum",
  "clean_slate",
  "clean_navy",
  "clean_moss",
  "dark",
  "metal",
]);
import { themeCssVars, type ThemeTokens } from "@/lib/theme";
import { persistVisitorTheme, readVisitorThemeId } from "@/lib/visitor-theme";

function reduceMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function applyPublicTheme(theme: ThemeTokens) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(themeCssVars(theme))) {
    root.style.setProperty(name, value);
  }
  root.dataset.look = theme.id;
  persistVisitorTheme(theme.id);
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

const FACTS = [
  "A sample card. In the app, each fact is chosen for the animals you keep.",
  "Tap the card in the app to read more, or to draw a new one.",
  "It's a free gift in the Store. Every fact shows where it came from.",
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
          <SelectField
            label="Unit"
            value={unit}
            onChange={(value) => setUnit(value === "kg" ? "kg" : "lb")}
            options={[
              { value: "lb", label: "lb" },
              { value: "kg", label: "kg" },
            ]}
          />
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
          : "Enter a weight and the label rate to see the math."}
      </p>
      <p className="play-note">Every step of the math is shown, so you can check it against your vet&apos;s instructions. This is a practice run, so nothing is saved.</p>
    </div>
  );
}

export function ThemeBar() {
  const [current, setCurrent] = useState("jungle");
  useEffect(() => {
    const saved = readVisitorThemeId();
    if (saved) setCurrent(saved);
  }, []);
  return (
    <div className="theme-bar" data-play="themes">
      <p className="m-0 font-bold">Try a look</p>
      <div className="theme-row" role="listbox" aria-label="App color sets">
        {PUBLIC_THEMES.filter((theme) => FREE_LOOKS.has(theme.id)).map((theme) => (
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
