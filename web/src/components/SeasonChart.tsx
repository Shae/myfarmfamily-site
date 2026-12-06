"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { dayCount, dayIndex, months, type CalendarSpan } from "@/lib/calendar-span";
import { parseIso, shortDate, todayIso } from "@/lib/season-dates";
import { countLabel, visibleRows, type PlanBand, type PlantGroup } from "@/lib/season-plan";
import { bandClass } from "@/lib/season-view";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const LONG_PRESS_MS = 400;

export function SeasonChart({
  span,
  groups,
  frost,
  windows,
  collapsed,
  today,
  drag,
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
  onToggle: (typeId: string) => void;
  onOpen: (plantingId: string) => void;
  onShift?: (plantingId: string, days: number) => void;
  onWindow?: (start: string) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<{ id: string; days: number } | null>(null);
  const days = Math.max(1, dayCount(span));
  const now = parseIso(today) || todayIso();
  const todayPct = (dayIndex(span, now) / days) * 100;
  const marks = months(span);

  return (
    <div className="mff-season-chart">
      <div className="mff-season-months" aria-hidden="true">
        {marks.map((mark, index) => (
          <span
            key={`${mark.year}-${mark.month}-${index}`}
            style={{ left: `${(mark.startIndex / days) * 100}%`, width: `${((mark.endIndex - mark.startIndex) / days) * 100}%` }}
          >
            {MONTHS[mark.month - 1]}
            {mark.month === 1 ? ` ${String(mark.year).slice(2)}` : ""}
          </span>
        ))}
      </div>
      <div ref={track} className="mff-season-track">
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
            return (
              <li key={group.plantTypeId || group.plantName}>
                <button type="button" className="mff-season-head" aria-expanded={open} onClick={() => onToggle(group.plantTypeId)}>
                  <strong>{group.plantName}</strong>
                  <span className="text-sm text-muted">{countLabel(group.plantings.length)}</span>
                </button>
                <div className={open ? "mff-season-body is-open" : "mff-season-body"}>
                  <div className="mff-season-body-inner">
                    {rows.map((row) => (
                      <PlantingBar
                        key={row.plantingId + row.seriesIndex}
                        label={row.variety || row.bedName || row.plantName}
                        description={row.contentDescription}
                        bands={row.bands}
                        span={span}
                        days={days}
                        shiftDays={live?.id === row.plantingId ? live.days : 0}
                        drag={drag}
                        track={track}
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
  );
}

function PlantingBar({
  label,
  description,
  bands,
  span,
  days,
  shiftDays,
  drag,
  track,
  onOpen,
  onLive,
  onShift,
}: {
  label: string;
  description: string;
  bands: PlanBand[];
  span: CalendarSpan;
  days: number;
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
    const width = track.current?.clientWidth ?? 0;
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
    const n = Math.round(dx / dayPx());
    onLive(n);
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
      <div className="mff-season-label text-sm">{label}</div>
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
        {bands.map((band, index) => (
          <span key={`${band.kind}-${index}`} className={`mff-season-fill ${bandClass(band.kind)}`} style={pct(span, band, days)} />
        ))}
      </div>
    </div>
  );
}

function pct(span: CalendarSpan, band: PlanBand, days: number): { left: string; width: string } {
  const start = dayIndex(span, band.start);
  const end = Math.max(start + 1, dayIndex(span, band.end) + 1);
  return { left: `${(start / days) * 100}%`, width: `${((end - start) / days) * 100}%` };
}
