"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { DAY_MS, dayAt, dayIndexOf, dayStart } from "@/lib/breeding-dates";
import {
  hitBar,
  layoutBar,
  lineX,
  MIN_HIT_DP,
  rangeEnd as defaultRangeEnd,
  rangeStart as defaultRangeStart,
  READABLE_ROW_DP,
  rulerLabels,
  slotCount,
  slotOf,
  stepZoom,
  timelineContentWidth,
  timelineDayPx,
  xForTime,
  ZOOM_DAY,
  ZOOM_MONTH,
  ZOOM_WEEK,
  zoomPref,
  zoomScaleLabel,
  type TimelineRow,
} from "@/lib/timeline";

const ZOOM_KEY = "mff.stork.timeline_zoom";

export function TimelineView({
  rows,
  nowMillis,
  onTap,
}: {
  rows: TimelineRow[];
  nowMillis: number;
  onTap: (row: TimelineRow) => void;
}) {
  const [zoom, setZoom] = useState(ZOOM_MONTH);
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const width = useWidth(frame);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ZOOM_KEY);
      if (saved === "WEEK") setZoom(ZOOM_WEEK);
      else if (saved === "DAY") setZoom(ZOOM_DAY);
      else setZoom(ZOOM_MONTH);
    } catch {
      /* ignore */
    }
  }, []);

  const today = dayStart(nowMillis);
  const start = defaultRangeStart(nowMillis);
  const end = defaultRangeEnd(nowMillis);
  const dayCount = Math.max(1, dayIndexOf(start, end) + 1);
  const density = 1;
  const pad = 12;
  const labelH = 22;
  const rulerH = 28;
  const rowPx = READABLE_ROW_DP;
  const gapPx = 8;
  const dayPx = timelineDayPx(width, zoom);
  const contentW = timelineContentWidth(width, zoom, dayCount, pad);
  const lines = Math.max(1, slotCount(rows));
  const contentH = labelH + rulerH + pad * 2 + lines * (rowPx + gapPx);
  const first = Math.max(0, Math.floor(0) - 1);
  const last = dayCount - 1;
  const labels = useMemo(() => rulerLabels(zoom, first, last, start, 0), [zoom, first, last, start]);
  const todayX = pad + dayIndexOf(start, today) * dayPx + dayPx / 2;

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    function onWheel(event: WheelEvent) {
      if (event.ctrlKey || Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault();
        const next = stepZoom(zoom, event.deltaY < 0, false);
        if (next !== zoom) applyZoom(next, event.clientX);
      }
    }
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [zoom, dayPx, start]);

  useEffect(() => {
    scrollToToday();
  }, [width]);

  function applyZoom(next: number, focusX?: number) {
    const node = scroller.current;
    const before = dayPx;
    const left = node?.scrollLeft ?? 0;
    const focus = focusX != null && node ? left + (focusX - node.getBoundingClientRect().left) : left + (node?.clientWidth ?? 0) / 2;
    const day = (focus - pad) / Math.max(1, before);
    setZoom(next);
    try {
      window.localStorage.setItem(ZOOM_KEY, zoomPref(next));
    } catch {
      /* ignore */
    }
    requestAnimationFrame(() => {
      const after = timelineDayPx(scroller.current?.clientWidth ?? width, next);
      scroller.current?.scrollTo({ left: Math.max(0, day * after + pad - (scroller.current.clientWidth ?? 0) / 2) });
    });
  }

  function scrollToToday() {
    const node = scroller.current;
    if (!node || width <= 0) return;
    node.scrollTo({ left: Math.max(0, todayX - node.clientWidth / 2) });
  }

  function hit(x: number, y: number): TimelineRow | null {
    const minHit = MIN_HIT_DP * density;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const bar = layoutBar(row, slotOf(row, i), start, pad, dayPx, rowPx, gapPx, labelH, rulerH, density);
      if (row.strip && row.stamps.length) {
        for (let s = 0; s < row.stamps.length; s++) {
          const cx = xForTime(row.stamps[s], start, pad, dayPx);
          const dx = x - cx;
          const dy = y - bar.cy;
          if (dx * dx + dy * dy <= Math.max(bar.radius, minHit / 2) ** 2) {
            const copy = { ...row, hitFrom: row.stamps[s] - DAY_MS / 2, hitTo: row.stamps[s] + DAY_MS / 2 };
            return copy;
          }
        }
        continue;
      }
      if (hitBar(bar, x, y, density, minHit)) return row;
    }
    return null;
  }

  return (
    <div className="tl" ref={frame}>
      <div className="tl-toolbar" role="toolbar" aria-label="Timeline zoom">
        <button type="button" className={zoom === ZOOM_MONTH ? "is-on" : ""} aria-label="Month" title="Month" onClick={() => applyZoom(ZOOM_MONTH)}>
          <FarmIcon name="cal_zoom_month" size={24} />
        </button>
        <button type="button" className={zoom === ZOOM_WEEK ? "is-on" : ""} aria-label="Week" title="Week" onClick={() => applyZoom(ZOOM_WEEK)}>
          <FarmIcon name="cal_zoom_week" size={24} />
        </button>
        <button type="button" className={zoom === ZOOM_DAY ? "is-on" : ""} aria-label="Day" title="Day" onClick={() => applyZoom(ZOOM_DAY)}>
          <FarmIcon name="cal_zoom_day" size={24} />
        </button>
        <button type="button" className="tl-today-btn" aria-label="Today" title="Today" onClick={scrollToToday}>
          <FarmIcon name="cal_today" size={24} />
        </button>
        <span className="tl-scale" aria-hidden="true">
          {zoomScaleLabel(zoom)}
        </span>
      </div>
      <div
        ref={scroller}
        className="tl-scroll"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, left: scroller.current?.scrollLeft ?? 0 };
          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const node = scroller.current;
          if (node) node.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div
          className="tl-surface"
          style={{ width: contentW, height: contentH }}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            const row = hit(x, y);
            if (row) onTap(row);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            const target = event.target as HTMLElement;
            const index = Number(target.dataset.row ?? -1);
            if (index >= 0 && rows[index]) onTap(rows[index]);
          }}
        >
          {labels.map((label) => (
            <span
              key={label.key}
              className={`tl-ruler ${label.band === 0 ? "is-bold" : ""}`}
              style={{ left: lineX(label, pad, dayPx) }}
            >
              {label.text}
            </span>
          ))}
          <span className="tl-today" style={{ left: todayX, height: contentH }} />
          {rows.map((row, index) => {
            const bar = layoutBar(row, slotOf(row, index), start, pad, dayPx, rowPx, gapPx, labelH, rulerH, density);
            if (row.strip) {
              return (
                <div key={`strip-${index}`} className="tl-strip" style={{ top: bar.top, height: bar.bottom - bar.top }}>
                  {row.stamps.map((stamp, i) => (
                    <span
                      key={`${stamp}-${i}`}
                      className={`tl-mark tl-bar--${row.stripColors[i] || "event"}`}
                      style={{ left: xForTime(stamp, start, pad, dayPx) }}
                      title={row.stripKinds[i]}
                    >
                      <FarmIcon name={row.stripIcons[i] || row.icon} size={14} />
                    </span>
                  ))}
                </div>
              );
            }
            if (row.point) {
              return (
                <button
                  key={`pt-${index}`}
                  type="button"
                  className={`tl-point tl-bar--${row.color}`}
                  data-row={index}
                  style={{ left: bar.cx, top: bar.cy }}
                  onClick={(event) => {
                    event.stopPropagation();
                    onTap(row);
                  }}
                >
                  <FarmIcon name={row.icon} size={16} />
                  <span className="tl-pill">{row.name}</span>
                </button>
              );
            }
            return (
              <button
                key={`bar-${index}`}
                type="button"
                className={`tl-bar tl-bar--${row.color}`}
                data-row={index}
                style={{ left: bar.left, width: Math.max(8, bar.right - bar.left), top: bar.top, height: bar.bottom - bar.top }}
                onClick={(event) => {
                  event.stopPropagation();
                  onTap(row);
                }}
              >
                <FarmIcon name={row.icon} size={14} />
                <span className="tl-pill">{row.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Measures the timeline frame. That frame is sized by the card (width 100%, min-width 0).
 * It must not be the scrolling surface: the surface width is derived from this number,
 * so measuring it feeds the width back into itself.
 */
function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const read = () => setWidth(node.clientWidth);
    const ro = new ResizeObserver(read);
    ro.observe(node);
    read();
    return () => ro.disconnect();
  }, [ref]);
  return width;
}
