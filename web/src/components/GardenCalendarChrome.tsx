"use client";

import { useEffect, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { nextCalSize, type CalSize, type CalView } from "@/lib/calendar-span";
import { stepIcon } from "@/lib/season-view";

const VIEWS: { id: CalView; label: string }[] = [
  { id: "year", label: "Year" },
  { id: "season", label: "Season" },
  { id: "month", label: "Month" },
];

const LEGEND: { kind: string; label: string; tint: string }[] = [
  { kind: "indoor", label: "Indoor start", tint: "mff-legend-indoor" },
  { kind: "transplant", label: "Transplant", tint: "mff-legend-transplant" },
  { kind: "sow", label: "Sow outdoors", tint: "mff-legend-sow" },
  { kind: "growing", label: "Growing", tint: "mff-legend-growing" },
  { kind: "harvest", label: "Harvest", tint: "mff-legend-harvest" },
  { kind: "bloom", label: "Bloom", tint: "mff-legend-bloom" },
  { kind: "frost", label: "Frost", tint: "" },
  { kind: "today", label: "Today", tint: "" },
];

/** GardenCalendarChrome.bind. Wide screens open on Year, matching CalendarLayout.normalizeView. */
export function useCalendarChrome(today: string) {
  const [view, setView] = useState<CalView>("season");
  const [size, setSize] = useState<CalSize>("m");
  const [anchor, setAnchor] = useState(today);
  useEffect(() => {
    if (window.matchMedia("(min-width: 768px)").matches) setView("year");
  }, []);
  return { view, setView, size, setSize, anchor, setAnchor };
}

export function GardenCalendarChrome({
  view,
  onView,
  size,
  onSize,
  onToday,
}: {
  view: CalView;
  onView: (view: CalView) => void;
  size: CalSize;
  onSize: (size: CalSize) => void;
  onToday: () => void;
}) {
  const letter = size.toUpperCase();
  return (
    <div className="mff-cal-chrome">
      <div className="mff-segment" role="group" aria-label="Zoom">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? "is-on" : ""}
            aria-pressed={view === item.id}
            onClick={() => onView(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <button type="button" className="btn ghost" aria-label={`Size ${letter}`} onClick={() => onSize(nextCalSize(size))}>
        {letter}
      </button>
      <button type="button" className="btn ghost" onClick={onToday}>Today</button>
      <ul className="mff-cal-legend">
        {LEGEND.map((item) => (
          <li key={item.kind}>
            {item.kind === "today" ? <i className="mff-legend-today" /> : null}
            {item.kind === "frost" ? <i className="mff-legend-swatch mff-band-frost" /> : null}
            {item.kind !== "today" && item.kind !== "frost" ? (
              <span className={item.tint}><FarmIcon name={stepIcon(item.kind)} size={16} /></span>
            ) : null}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
