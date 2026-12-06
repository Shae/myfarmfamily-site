"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { FarmIcon, hasActionIcon } from "@/components/FarmIcon";
import { dayCount, dayIndex, monthLabelStyle, monthName, months, ofYears, visibleDays, type CalendarSpan, type CalSize, type CalView } from "@/lib/calendar-span";
import { plantIconKey } from "@/lib/plant-icons";
import { parseIso, shortDate, todayIso } from "@/lib/season-dates";
import { countLabel, visibleRows, type PlanBand, type PlantGroup } from "@/lib/season-plan";
import { bandClass, stepIcon } from "@/lib/season-view";

const LONG_PRESS_MS = 400;

const ICON_PX: Record<CalSize, number> = { s: 12, m: 16, l: 20 };
const PLANT_PX: Record<CalSize, number> = { s: 18, m: 24, l: 28 };

export function SeasonChart({
  span,
  groups,
  frost,
  windows,
  collapsed,
  today,
  drag,
  view,
  size = "m",
  anchor,
  onToggle,
  onOpen,
  onShift,
  onWindow,
}: {
  span: CalendarSpan;
  groups: PlantGroup[];
  frost: PlanBand[];
  windows?: PlanBand[];
  collapsed: Set<string>;
  today?: string;
  drag?: boolean;
  view?: CalView;
  size?: CalSize;
  anchor?: string;
  onToggle: (typeId: string) => void;
  onOpen: (plantingId: string) => void;
  onShift?: (plantingId: string, days: number) => void;
  onWindow?: (start: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const zoom = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState(0);
  const [wide, setWide] = useState(true);
  const [live, setLive] = useState<{ id: string; days: number } | null>(null);
  const days = Math.max(1, dayCount(span));
  const now = parseIso(today) || todayIso();
  const todayPct = (dayIndex(span, now) / days) * 100;
  const marks = months(span);
  const focus = anchor || now;
  const yearLength = dayCount(ofYears(Number((parseIso(focus) || span.start).slice(0, 4)), 1));
  const visible = view ? Math.max(1, visibleDays(view, yearLength)) : days;
  const scale = days / visible;
  const iconPx = ICON_PX[size];
  const plantPx = PLANT_PX[size];

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setBox(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const query = window.matchMedia("(min-width: 768px)");
    const onWide = () => setWide(query.matches);
    onWide();
    query.addEventListener("change", onWide);
    return () => {
      ro.disconnect();
      query.removeEventListener("change", onWide);
    };
  }, []);

  useEffect(() => {
    const outer = scroller.current;
    const inner = zoom.current;
    if (!outer || !inner || !view) return;
    const start = dayIndex(span, focus);
    const left = (start / days) * inner.scrollWidth;
    const max = Math.max(0, inner.scrollWidth - outer.clientWidth);
    outer.scrollLeft = Math.max(0, Math.min(max, left));
  }, [view, focus, span, days, box]);

  return (
    <div ref={scroller} className={`mff-season-scroller mff-season-size-${size}`}>
      <div ref={zoom} className={view ? "mff-season-zoom" : "mff-season-zoom is-full"} style={view ? { width: `${scale * 100}%` } : undefined}>
        <div className="mff-season-months" aria-hidden="true">
          {marks.map((mark, index) => {
            const width = ((mark.endIndex - mark.startIndex) / days) * box * (view ? scale : 1);
            const style = monthLabelStyle(view ?? "year", wide, width, mark.month);
            const name = monthName(mark.month, style);
            return (
              <span
                key={`${mark.year}-${mark.month}-${index}`}
                style={{ left: `${(mark.startIndex / days) * 100}%`, width: `${((mark.endIndex - mark.startIndex) / days) * 100}%` }}
              >
                {name}
                {mark.month === 1 && style !== "narrow" ? ` ${mark.year}` : ""}
              </span>
            );
          })}
        </div>
        <div className="mff-season-track">
          {frost.map((band, index) => (
            <span key={`frost-${index}`} className={`mff-season-fill ${bandClass("frost")}`} style={pct(span, band, days)} />
          ))}
          {(windows ?? []).map((band, index) => (
            <button
              key={`win-${index}`}
              type="button"
              className="mff-season-fill mff-band-window"
              style={pct(span, band, days)}
              aria-label={`Start on ${shortDate(band.start)}`}
              onClick={() => onWindow?.(band.start)}
            />
          ))}
          <span className="mff-season-today" style={{ left: `${todayPct}%` }} />
        </div>
        {groups.length === 0 ? null : (
          <ul className="mff-season-groups">
            {groups.map((group) => {
              const open = !collapsed.has(group.plantTypeId);
              const rows = visibleRows(group, collapsed);
              const icon = plantIconKey(group.iconKey, hasActionIcon);
              return (
                <li key={group.plantTypeId || group.plantName}>
                  <button type="button" className="mff-season-head" aria-expanded={open} onClick={() => onToggle(group.plantTypeId)}>
                    <FarmIcon name={icon} size={plantPx} />
                    <strong>{group.plantName}</strong>
                    <span className="text-sm text-muted">{countLabel(group.plantings.length)}</span>
                  </button>
                  <div className={open ? "mff-season-body is-open" : "mff-season-body"}>
                    <div className="mff-season-body-inner">
                      {rows.map((row) => (
                        <PlantingBar
                          key={row.plantingId + row.seriesIndex}
                          label={row.variety || row.bedName || row.plantName}
                          icon={icon}
                          plantPx={plantPx}
                          iconPx={iconPx}
                          description={row.contentDescription}
                          bands={row.bands}
                          span={span}
                          days={days}
                          trackPx={box * (view ? scale : 1)}
                          shiftDays={live?.id === row.plantingId ? live.days : 0}
                          drag={drag}
                          track={zoom}
                          onOpen={() => onOpen(row.plantingId)}
                          onLive={(n) => setLive(n === 0 ? null : { id: row.plantingId, days: n })}
                          onShift={(n) => {
                            setLive(null);
                            if (n && onShift) onShift(row.plantingId, n);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function PlantingBar({
  label,
  icon,
  plantPx,
  iconPx,
  description,
  bands,
  span,
  days,
  trackPx,
  shiftDays,
  drag,
  track,
  onOpen,
  onLive,
  onShift,
}: {
  label: string;
  icon: string;
  plantPx: number;
  iconPx: number;
  description: string;
  bands: PlanBand[];
  span: CalendarSpan;
  days: number;
  trackPx: number;
  shiftDays: number;
  drag?: boolean;
  track: RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onLive: (days: number) => void;
  onShift: (days: number) => void;
}) {
  const hold = useRef<number | null>(null);
  const startX = useRef(0);
  const dragging = useRef(false);
  const pointer = useRef<number | null>(null);

  useEffect(() => () => {
    if (hold.current) window.clearTimeout(hold.current);
  }, []);

  function dayPx(): number {
    const width = track.current?.clientWidth ?? trackPx;
    return width > 0 ? width / days : 8;
  }

  function onDown(event: PointerEvent<HTMLDivElement>) {
    pointer.current = event.pointerId;
    startX.current = event.clientX;
    dragging.current = false;
    if (!drag) return;
    if (event.pointerType === "touch") {
      const target = event.currentTarget;
      hold.current = window.setTimeout(() => {
        dragging.current = true;
        target.setPointerCapture(event.pointerId);
      }, LONG_PRESS_MS);
    }
  }

  function onMove(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== event.pointerId) return;
    if (!drag) return;
    const dx = event.clientX - startX.current;
    if (!dragging.current) {
      if (event.pointerType === "touch") return;
      if (Math.abs(dx) < 6) return;
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    onLive(Math.round(dx / dayPx()));
  }

  function onUp(event: PointerEvent<HTMLDivElement>) {
    if (hold.current) {
      window.clearTimeout(hold.current);
      hold.current = null;
    }
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    if (dragging.current) {
      const n = Math.round((event.clientX - startX.current) / dayPx());
      dragging.current = false;
      onLive(0);
      if (n) onShift(n);
      return;
    }
    onOpen();
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  }

  const shiftPx = shiftDays * dayPx();
  return (
    <div className="mff-season-row">
      <div className="mff-season-label text-sm">
        <FarmIcon name={icon} size={plantPx} />
        <span>{label}</span>
      </div>
      <div
        className="mff-season-bar"
        role="button"
        tabIndex={0}
        aria-label={description}
        style={{ transform: shiftPx ? `translateX(${shiftPx}px)` : undefined }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        {bands.map((band, index) => {
          const start = dayIndex(span, band.start);
          const end = Math.max(start + 1, dayIndex(span, band.end) + 1);
          const width = ((end - start) / days) * trackPx;
          const glyph = stepIcon(band.kind);
          return (
            <span key={`${band.kind}-${index}`} className={`mff-season-fill ${bandClass(band.kind)}`} style={pct(span, band, days)}>
              {glyph && width >= iconPx + 4 ? <span className="mff-season-step"><FarmIcon name={glyph} size={iconPx} /></span> : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function pct(span: CalendarSpan, band: PlanBand, days: number): { left: string; width: string } {
  const start = dayIndex(span, band.start);
  const end = Math.max(start + 1, dayIndex(span, band.end) + 1);
  return { left: `${(start / days) * 100}%`, width: `${((end - start) / days) * 100}%` };
}
