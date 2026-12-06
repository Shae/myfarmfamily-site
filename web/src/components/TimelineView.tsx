"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { dayIndexOf, dayStart } from "@/lib/breeding-dates";
import {
  CENTER_BAND_FONT,
  CENTER_BAND_HEIGHT,
  CENTER_BAND_PAD_X,
  CENTER_BAND_TOP,
  centerLabel,
  centerMillis,
  clusterCount,
  clusterIndexes,
  clusterMinGapPx,
  countBadgeText,
  hitBar,
  ICON_M,
  iconScale,
  iconSizeLabel,
  iconSizeLetter,
  layoutBar,
  MIN_HIT_DP,
  nextIconSize,
  normalizeIconSize,
  rangeEnd as defaultRangeEnd,
  rangeStart as defaultRangeStart,
  READABLE_ROW_DP,
  RULER_LABEL_H,
  rulerLabelTop,
  rulerLabels,
  slotCount,
  slotOf,
  stepZoom,
  stripIconPx,
  timelineContentWidth,
  timelineDayPx,
  timelineWheelIntent,
  visibleDayBounds,
  visibleRulerLabels,
  xForTime,
  ZOOM_DAY,
  ZOOM_MONTH,
  ZOOM_WEEK,
  ZOOM_YEAR,
  zoomFromPref,
  zoomPref,
  type TimelineRow,
} from "@/lib/timeline";

const ZOOM_KEY = "mff.stork.timeline_zoom";
const ICON_KEY = "mff.stork.timeline_icon_size";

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
  const [size, setSize] = useState(ICON_M);
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const width = useWidth(frame);
  const scale = iconScale(size);

  useEffect(() => {
    try {
      setZoom(zoomFromPref(window.localStorage.getItem(ZOOM_KEY)));
      setSize(normalizeIconSize(window.localStorage.getItem(ICON_KEY)));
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
  const labelH = RULER_LABEL_H;
  const rulerH = 36;
  const rowPx = READABLE_ROW_DP * scale;
  const gapPx = 8;
  const dayPx = timelineDayPx(width, zoom);
  const contentW = timelineContentWidth(width, zoom, dayCount, pad);
  const lines = Math.max(1, slotCount(rows));
  const contentH = labelH + rulerH + pad * 2 + lines * (rowPx + gapPx);
  const [offsetX, setOffsetX] = useState(0);
  const viewW = Math.max(1, width);
  const bounds = visibleDayBounds(offsetX, viewW, pad, dayPx, dayCount);
  const hour24 = useHour24();
  const labels = useMemo(() => rulerLabels(zoom, bounds.first, bounds.last, start, 0, hour24), [zoom, bounds.first, bounds.last, start, hour24]);
  const todayX = pad + dayIndexOf(start, today) * dayPx + dayPx / 2;
  const letter = iconSizeLetter(size);
  const center = centerLabel(zoom, centerMillis(offsetX, viewW, pad, dayPx, start, dayCount), { hour24, firstDayOfWeek: 0 });
  const shownLabels = useMemo(() => {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    const measure = (text: string, size: number) => {
      if (!canvas) return text.length * size * 0.55;
      canvas.font = `${size}px sans-serif`;
      return canvas.measureText(text).width;
    };
    return visibleRulerLabels(labels, {
      zoom,
      pad,
      dayPx,
      density,
      offsetX,
      viewWidth: viewW,
      measure,
      baseSize: CENTER_BAND_FONT,
      minSize: 10.5,
      hour24,
    });
  }, [labels, zoom, dayPx, offsetX, viewW, hour24]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    function onScroll() {
      setOffsetX(scroller.current?.scrollLeft ?? 0);
    }
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => node.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    function onWheel(event: WheelEvent) {
      const intent = timelineWheelIntent(event);
      if (intent === "zoom") {
        event.preventDefault();
        const next = stepZoom(zoom, event.deltaY < 0, true);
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

  function cycleSize() {
    const next = nextIconSize(size);
    setSize(next);
    try {
      window.localStorage.setItem(ICON_KEY, next);
    } catch {
      /* ignore */
    }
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
      if ((row.strip || row.point) && row.stamps.length) {
        const iconSize = stripIconPx(size, density);
        const xs = row.stamps.map((stamp) => xForTime(stamp, start, pad, dayPx));
        const reach = Math.max(iconSize, minHit) / 2;
        for (const group of clusterIndexes(xs, clusterMinGapPx(iconSize))) {
          if (Math.abs(x - xs[group[0]]) <= reach && Math.abs(y - bar.cy) <= reach) {
            return {
              ...row,
              hitFrom: row.stamps[group[0]],
              hitTo: row.stamps[group[1]] + 1,
            };
          }
        }
        if (row.strip) continue;
      }
      if (hitBar(bar, x, y, density, minHit)) return row;
    }
    return null;
  }

  return (
    <div className="tl" ref={frame}>
      <div className="tl-toolbar" role="toolbar" aria-label="Timeline zoom">
        <button type="button" className={zoom === ZOOM_YEAR ? "is-on" : ""} aria-label="Year" title="Year" onClick={() => applyZoom(ZOOM_YEAR)}>
          <FarmIcon name="cal_zoom_year" size={24} />
        </button>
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
        <button type="button" className="tl-icon-size" aria-label={iconSizeLabel(size)} title={iconSizeLabel(size)} onClick={cycleSize}>
          {letter}
        </button>
      </div>
      <div className="tl-scroll-wrap">
      <p
        className="tl-center"
        style={{ top: CENTER_BAND_TOP, lineHeight: `${CENTER_BAND_HEIGHT}px`, padding: `0 ${CENTER_BAND_PAD_X}px`, fontSize: CENTER_BAND_FONT }}
      >
        {center}
      </p>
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
          {shownLabels.map((label) => (
            <span
              key={label.key}
              className={`tl-ruler ${label.band === 0 ? "is-bold" : ""}`}
              style={{ left: label.x, top: rulerLabelTop(label.band), fontSize: label.size }}
            >
              {label.text}
            </span>
          ))}
          <span className="tl-today" style={{ left: todayX, top: labelH, height: contentH - labelH }} />
          {rows.map((row, index) => {
            const bar = layoutBar(row, slotOf(row, index), start, pad, dayPx, rowPx, gapPx, labelH, rulerH, density);
            if (row.strip) {
              const iconSize = stripIconPx(size, density);
              const xs = row.stamps.map((stamp) => xForTime(stamp, start, pad, dayPx));
              const groups = clusterIndexes(xs, clusterMinGapPx(iconSize));
              return (
                <div key={`strip-${index}`} className="tl-strip" style={{ top: bar.top, height: bar.bottom - bar.top }}>
                  {groups.map((group) => {
                    const a = group[0];
                    const n = clusterCount(group);
                    return (
                      <span
                        key={`${row.stamps[a]}-${a}`}
                        className={`tl-mark tl-bar--${row.stripColors[a] || "event"}`}
                        style={{ left: xs[a], width: iconSize, height: iconSize }}
                        title={n > 1 ? `${n} logs` : row.stripKinds[a]}
                      >
                        <FarmIcon name={row.stripIcons[a] || row.icon} size={Math.round(iconSize)} />
                        {n > 1 ? <span className="tl-badge">{countBadgeText(n)}</span> : null}
                      </span>
                    );
                  })}
                </div>
              );
            }
            if (row.point) {
              const iconSize = Math.min(16 * scale, Math.max(8, bar.radius * 1.6));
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
                  <FarmIcon name={row.icon} size={Math.round(iconSize)} />
                  <span className="tl-pill">{row.name}</span>
                </button>
              );
            }
            const barIcon = Math.min(16 * scale, Math.max(8, rowPx * 0.8));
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
                <FarmIcon name={row.icon} size={Math.round(barIcon)} />
                <span className="tl-pill">{row.name}</span>
              </button>
            );
          })}
        </div>
      </div>
      </div>
    </div>
  );
}

function useHour24(): boolean {
  const [hour24, setHour24] = useState(false);
  useEffect(() => {
    try {
      const part = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).formatToParts(new Date(2026, 0, 1, 13)).find((item) => item.type === "dayPeriod");
      setHour24(!part);
    } catch {
      setHour24(false);
    }
  }, []);
  return hour24;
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
