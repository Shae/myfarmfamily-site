import { DAY_MS, dayAt, dayIndexOf, dayStart, addYears } from "./breeding-dates";

export const ZOOM_YEAR = -1;
export const ZOOM_MONTH = 0;
export const ZOOM_WEEK = 1;
export const ZOOM_DAY = 2;
export const MONTH_VISIBLE_DAYS = 30;
export const WEEK_VISIBLE_DAYS = 7;
export const YEAR_VISIBLE_DAYS = 365;
export const DAY_VISIBLE_HOURS = 24;
export const DAY_DP = 24;
export const DEFAULT_ROW_DP = 14;
export const DEFAULT_GAP_DP = 4;
export const MIN_HIT_DP = 24;
export const LABEL_GAP_DP = 4;
export const READABLE_ROW_DP = 22;

export const PREF_ZOOM_YEAR = "YEAR";
export const PREF_ZOOM_MONTH = "MONTH";
export const PREF_ZOOM_WEEK = "WEEK";
export const PREF_ZOOM_DAY = "DAY";

export const LAYER_HARVEST = 0;
export const LAYER_EVENT = 1;
export const LAYER_CARE = 2;
export const LAYER_HISTORY = 3;

export const LABEL_BAND_MONTH = 0;
export const LABEL_BAND_TICK = 1;

/** Top strip that holds the centred date. The ruler starts below it. */
export const RULER_LABEL_H = 22;
export const RULER_TICK_TOP = 36;
export const CENTER_BAND_TOP = 1;
export const CENTER_BAND_HEIGHT = 20;
export const CENTER_BAND_PAD_X = 8;
export const CENTER_BAND_FONT = 12.5;

export type ScreenBox = { left: number; right: number; top: number; bottom: number };

export function rulerLabelTop(band: number): number {
  return band === LABEL_BAND_MONTH ? RULER_LABEL_H : RULER_TICK_TOP;
}

/** The date pill over the ruler (TimelineView `.tl-center`). */
export function centerBandBox(viewWidth: number, textWidth: number): ScreenBox {
  const span = Math.max(0, textWidth) + CENTER_BAND_PAD_X * 2;
  const left = (viewWidth - span) / 2;
  return { left, right: left + span, top: CENTER_BAND_TOP, bottom: CENTER_BAND_TOP + CENTER_BAND_HEIGHT };
}

/** A placed ruler label, in the same screen space as {@link centerBandBox}. */
export function rulerLabelBox(screenX: number, textWidth: number, band: number, fontSize: number): ScreenBox {
  const top = rulerLabelTop(band);
  const height = Math.max(0, fontSize);
  return { left: screenX, right: screenX + Math.max(0, textWidth), top, bottom: top + height };
}

export function screenBoxesOverlap(a: ScreenBox, b: ScreenBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export const COLOR_PREGNANCY = "pregnancy";
export const COLOR_DUE = "due";
export const COLOR_OTHER_DUE = "other-due";
export const COLOR_HEAT = "heat";
export const COLOR_RETURN = "return";
export const COLOR_ULTRASOUND = "ultrasound";
export const COLOR_EVENT = "event";
export const COLOR_MARK = "mark";

export type TimelineColor = typeof COLOR_PREGNANCY | typeof COLOR_DUE | typeof COLOR_OTHER_DUE | typeof COLOR_HEAT | typeof COLOR_RETURN | typeof COLOR_ULTRASOUND | typeof COLOR_EVENT | typeof COLOR_MARK;

export type TimelineRow = {
  planId: string;
  animalId: string;
  itemId: string;
  name: string;
  icon: string;
  windowStart: number;
  windowEnd: number;
  color: TimelineColor;
  layer: number;
  point: boolean;
  lane: boolean;
  strip: boolean;
  stamps: number[];
  stripIcons: string[];
  stripKinds: string[];
  stripColors: TimelineColor[];
  hitFrom: number;
  hitTo: number;
  slot: number;
};

export function emptyRow(): TimelineRow {
  return {
    planId: "",
    animalId: "",
    itemId: "",
    name: "",
    icon: "",
    windowStart: 0,
    windowEnd: 0,
    color: COLOR_EVENT,
    layer: LAYER_HARVEST,
    point: false,
    lane: false,
    strip: false,
    stamps: [],
    stripIcons: [],
    stripKinds: [],
    stripColors: [],
    hitFrom: 0,
    hitTo: 0,
    slot: -1,
  };
}

export function slotOf(row: TimelineRow, index: number): number {
  return row.slot >= 0 ? row.slot : index;
}

export function slotCount(rows: TimelineRow[]): number {
  let max = -1;
  for (let i = 0; i < rows.length; i++) max = Math.max(max, slotOf(rows[i], i));
  return max + 1;
}

export function pack(rows: TimelineRow[], gapMs: number): number {
  const lines: [number, number][][] = [];
  const gap = Math.max(0, gapMs);
  for (const row of rows) {
    if (!row) continue;
    if (row.lane || row.strip) {
      row.slot = lines.length;
      lines.push([[Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]]);
      continue;
    }
    const span = packSpan(row, gap);
    let at = -1;
    for (let i = 0; i < lines.length && at < 0; i++) {
      let free = true;
      for (const used of lines[i]) {
        if (span[0] < used[1] && used[0] < span[1]) {
          free = false;
          break;
        }
      }
      if (free) at = i;
    }
    if (at < 0) {
      at = lines.length;
      lines.push([]);
    }
    lines[at].push(span);
    row.slot = at;
  }
  return lines.length;
}

function packSpan(row: TimelineRow, gap: number): [number, number] {
  let from = row.windowStart;
  let to: number;
  if (row.point) {
    to = from + 1;
  } else {
    const a = dayStart(Math.min(row.windowStart, row.windowEnd));
    const b = dayStart(Math.max(row.windowStart, row.windowEnd));
    from = a;
    to = b + DAY_MS;
  }
  return [from - gap, to + gap];
}

export type RulerLabel = {
  dayIndex: number;
  hour: number;
  text: string;
  shortText: string;
  key: string;
  band: number;
  weekStart: boolean;
  pinnedLeft: boolean;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** HarvestTimelineView.drawStrip clusters when centers are closer than this times the icon. */
export const CLUSTER_ICON_GAP = 1.15;

export function clampZoom(zoom: number): number {
  if (zoom < ZOOM_YEAR || zoom > ZOOM_DAY) return ZOOM_MONTH;
  return zoom;
}

export function zoomFromPref(raw: string | null | undefined): number {
  if (raw === PREF_ZOOM_YEAR) return ZOOM_YEAR;
  if (raw === PREF_ZOOM_WEEK) return ZOOM_WEEK;
  if (raw === PREF_ZOOM_DAY) return ZOOM_DAY;
  return ZOOM_MONTH;
}

export function zoomPref(zoom: number): string {
  if (zoom === ZOOM_YEAR) return PREF_ZOOM_YEAR;
  if (zoom === ZOOM_WEEK) return PREF_ZOOM_WEEK;
  if (zoom === ZOOM_DAY) return PREF_ZOOM_DAY;
  return PREF_ZOOM_MONTH;
}

export function zoomScaleLabel(zoom: number): string {
  if (zoom === ZOOM_YEAR) return "Y";
  if (zoom === ZOOM_WEEK) return "W";
  if (zoom === ZOOM_DAY) return "D";
  return "M";
}

/** Icon size S / M / L. Rows and icons scale; text never does. */
export const ICON_S = "s";
export const ICON_M = "m";
export const ICON_L = "l";

export function normalizeIconSize(raw: string | null | undefined): string {
  if (raw === ICON_S || raw === ICON_L) return raw;
  return ICON_M;
}

export function iconScale(size: string | null | undefined): number {
  switch (normalizeIconSize(size)) {
    case ICON_S:
      return 1;
    case ICON_L:
      return 1.8;
    default:
      return 1.4;
  }
}

/** S → M → L → S. */
export function nextIconSize(size: string | null | undefined): string {
  switch (normalizeIconSize(size)) {
    case ICON_S:
      return ICON_M;
    case ICON_M:
      return ICON_L;
    default:
      return ICON_S;
  }
}

export function iconSizeLetter(size: string | null | undefined): string {
  return normalizeIconSize(size).toUpperCase();
}

export function iconSizeLabel(size: string | null | undefined): string {
  return `Icon size ${iconSizeLetter(size)}. Tap to change.`;
}

export function stepZoom(zoom: number, inward: boolean, year = false): number {
  if (inward) return Math.min(ZOOM_DAY, zoom + 1);
  return Math.max(year ? ZOOM_YEAR : ZOOM_MONTH, zoom - 1);
}

export function visibleDays(zoom: number): number {
  const z = clampZoom(zoom);
  if (z === ZOOM_YEAR) return YEAR_VISIBLE_DAYS;
  if (z === ZOOM_WEEK) return WEEK_VISIBLE_DAYS;
  if (z === ZOOM_DAY) return 1;
  return MONTH_VISIBLE_DAYS;
}

/** Pixels per day from the card width. A zero card uses the fallback day size. */
export function timelineDayPx(containerWidth: number, zoom: number): number {
  const width = Number.isFinite(containerWidth) ? Math.max(0, containerWidth) : 0;
  return width > 0 ? width / visibleDays(zoom) : DAY_DP;
}

/** Surface width when the measured width stays the card. */
export function timelineContentWidth(containerWidth: number, zoom: number, dayCount: number, pad = 12): number {
  const days = Math.max(1, dayCount);
  return pad * 2 + days * timelineDayPx(containerWidth, zoom);
}

/**
 * The blow-up: each step feeds the surface width back in as the next measure.
 * The view must keep passing the card width, which this function does not.
 */
export function timelineFeedbackWidth(containerWidth: number, zoom: number, dayCount: number, steps: number): number {
  let width = Number.isFinite(containerWidth) ? Math.max(0, containerWidth) : 0;
  const n = Math.max(0, Math.floor(steps));
  for (let i = 0; i < n; i++) width = timelineContentWidth(width, zoom, dayCount);
  return width;
}

export function rangeStart(nowMillis: number): number {
  return addYears(dayStart(nowMillis), -1);
}

export function rangeEnd(nowMillis: number): number {
  return addYears(dayStart(nowMillis), 1);
}

export function xForDay(dayMillis: number, start: number, pad: number, dayPx: number): number {
  return pad + dayIndexOf(start, dayStart(dayMillis)) * dayPx;
}

export function xForTime(millis: number, start: number, pad: number, dayPx: number): number {
  const index = dayIndexOf(start, millis);
  const midnight = dayAt(start, index);
  const frac = (millis - midnight) / DAY_MS;
  return pad + (index + frac) * dayPx;
}

export type Bar = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
  radius: number;
  point: boolean;
};

export function layoutBar(
  row: TimelineRow,
  index: number,
  start: number,
  pad: number,
  dayPx: number,
  rowPx: number,
  gapPx: number,
  labelH: number,
  rulerH: number,
  density: number,
): Bar {
  const y = labelH + rulerH + pad + index * (rowPx + gapPx);
  const bar: Bar = {
    left: 0,
    right: 0,
    top: y,
    bottom: y + rowPx,
    cx: 0,
    cy: y + rowPx / 2,
    radius: rowPx / 2,
    point: row.point && !row.lane,
  };
  if (row.lane) {
    bar.left = pad;
    bar.right = pad + 800 * dayPx;
    bar.cx = bar.left;
  } else if (row.point) {
    const x = xForTime(row.windowStart, start, pad, dayPx);
    bar.left = x;
    bar.right = x;
    bar.cx = x;
  } else {
    const left = xForDay(row.windowStart, start, pad, dayPx);
    let right = xForDay(row.windowEnd, start, pad, dayPx) + dayPx;
    if (right < left + 4 * density) right = left + 4 * density;
    bar.left = left;
    bar.right = right;
    bar.cx = left + dayPx / 2;
  }
  return bar;
}

export function hitBar(bar: Bar, x: number, y: number, density: number, minHitPx: number): boolean {
  const hit = Math.max(bar.bottom - bar.top, minHitPx);
  if (bar.point) {
    const r = Math.max(bar.radius, minHitPx / 2);
    const dx = x - bar.cx;
    const dy = y - bar.cy;
    return dx * dx + dy * dy <= r * r;
  }
  const pad = 8 * density;
  const center = (bar.top + bar.bottom) / 2;
  return x >= bar.left - pad && x <= bar.right + pad && Math.abs(y - center) <= hit / 2;
}

export function rulerLabels(
  zoom: number,
  firstDay: number,
  lastDay: number,
  start: number,
  firstDayOfWeek = 0,
  hour24 = false,
): RulerLabel[] {
  const out: RulerLabel[] = [];
  const z = clampZoom(zoom);
  const begin = Math.max(0, firstDay);
  if (lastDay < begin) return out;
  const seen = new Set<string>();
  for (let i = begin; i <= lastDay; i++) {
    const day = new Date(dayAt(start, i));
    const monthStart = day.getDate() === 1;
    const weekStart = day.getDay() === firstDayOfWeek;
    if (z === ZOOM_YEAR || z === ZOOM_MONTH) {
      // HarvestTimeline.rulerLabels 870–888: month and year zooms label the month
      // name only. A window that opens mid-month still names that month (pinnedLeft).
      const partial = i === begin && !monthStart;
      if (!monthStart && !partial) continue;
      const key = `m:${day.getFullYear()}-${day.getMonth()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const name = MONTHS[day.getMonth()];
      out.push({ dayIndex: i, hour: 0, text: name, shortText: name, key, band: LABEL_BAND_MONTH, weekStart: false, pinnedLeft: partial });
    } else if (z === ZOOM_WEEK) {
      const key = `d:${day.getFullYear()}-${dayIndexOf(new Date(day.getFullYear(), 0, 1).getTime(), day.getTime())}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const longText = `${WEEKDAYS[day.getDay()]} ${day.getDate()}`;
      out.push({
        dayIndex: i,
        hour: 0,
        text: longText,
        shortText: String(day.getDate()),
        key,
        band: LABEL_BAND_TICK,
        weekStart,
        pinnedLeft: false,
      });
    } else {
      const dk = `d:${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
      if (!seen.has(dk)) {
        seen.add(dk);
        const midnight = `${WEEKDAYS[day.getDay()]}, ${MONTHS[day.getMonth()]} ${day.getDate()}`;
        out.push({
          dayIndex: i,
          hour: 0,
          text: midnight,
          shortText: midnight,
          key: dk,
          band: LABEL_BAND_MONTH,
          weekStart: false,
          pinnedLeft: false,
        });
      }
      for (let hour = 0; hour < DAY_VISIBLE_HOURS; hour += 3) {
        const hk = `${dk}-h${hour}`;
        if (seen.has(hk)) continue;
        seen.add(hk);
        const hourText = formatHour(hour, hour24);
        out.push({
          dayIndex: i,
          hour,
          text: hourText,
          shortText: hourText,
          key: hk,
          band: LABEL_BAND_TICK,
          weekStart: false,
          pinnedLeft: false,
        });
      }
    }
  }
  return out;
}

export function lineX(label: RulerLabel, pad: number, dayPx: number): number {
  return pad + (label.dayIndex + label.hour / DAY_VISIBLE_HOURS) * dayPx;
}

export function labelX(line: number, density: number): number {
  return line + LABEL_GAP_DP * Math.max(0, density);
}

/**
 * Days the ruler should label. HarvestTimelineView.firstVisibleDay / lastVisibleDay:
 * one day of padding so a label on the edge is not clipped as you scroll.
 */
export function visibleDayBounds(offsetX: number, viewWidth: number, pad: number, dayPx: number, dayCount: number): { first: number; last: number } {
  const lastDay = Math.max(0, dayCount - 1);
  if (!(dayPx > 0)) return { first: 0, last: lastDay };
  const first = Math.max(0, Math.floor((offsetX - pad) / dayPx) - 1);
  const last = Math.min(lastDay, Math.ceil((offsetX + Math.max(0, viewWidth) - pad) / dayPx) + 1);
  return { first, last };
}

/** "Fri, Nov 20" — HarvestTimelineView dayCenterFormat ("EEE, MMM d"). */
export function dayDateBand(millis: number): string {
  const day = new Date(millis);
  return `${WEEKDAYS[day.getDay()]}, ${MONTHS[day.getMonth()]} ${day.getDate()}`;
}

/** HarvestTimelineView hour12Format ("h a") / hour24Format ("HH"). */
export function formatHour(hour: number, hour24 = false): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (hour24) return String(h).padStart(2, "0");
  const h12 = h % 12 || 12;
  return `${h12} ${h < 12 ? "AM" : "PM"}`;
}

function hourLabel(millis: number, hour24: boolean): string {
  return formatHour(new Date(millis).getHours(), hour24);
}

/**
 * The date kept over the ruler. HarvestTimelineView.centerLabel:
 * day zoom is "Fri, Nov 20 · 3 PM", week is "Week of Nov 15", month/year is "November 2026".
 */
export function centerLabel(zoom: number, millis: number, opts?: { hour24?: boolean; firstDayOfWeek?: number }): string {
  const z = clampZoom(zoom);
  const day = new Date(millis);
  if (z === ZOOM_WEEK) {
    const first = opts?.firstDayOfWeek ?? 0;
    let delta = day.getDay() - first;
    if (delta < 0) delta += 7;
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate() - delta);
    return `Week of ${MONTHS[start.getMonth()]} ${start.getDate()}`;
  }
  if (z === ZOOM_DAY) return `${dayDateBand(millis)} · ${hourLabel(millis, Boolean(opts?.hour24))}`;
  return `${MONTHS_FULL[day.getMonth()]} ${day.getFullYear()}`;
}

/** Millis under the middle of the viewport. HarvestTimelineView.centerMillis. */
export function centerMillis(offsetX: number, viewWidth: number, pad: number, dayPx: number, rangeStartMs: number, dayCount: number): number {
  if (!(dayPx > 0) || !(viewWidth > 0)) return rangeStartMs;
  const index = (offsetX + viewWidth / 2 - pad) / dayPx;
  const day = Math.floor(index);
  const frac = index - day;
  let ms = dayAt(rangeStartMs, day) + frac * DAY_MS;
  const min = rangeStartMs;
  const max = dayAt(rangeStartMs, Math.max(0, dayCount)) - 1;
  if (ms < min) return min;
  if (ms > max) return max;
  return ms;
}

/** Icon on the shared Logs row. HarvestTimelineView.stripIconSize. */
export function stripIconPx(size: string | null | undefined, density = 1): number {
  const scale = iconScale(size);
  const rowPx = READABLE_ROW_DP * scale * Math.max(0, density);
  const d = Math.max(0, density);
  return Math.min(14 * scale * d, Math.max(8 * d, rowPx * 0.7));
}

/** Gap at which two stamp icons count as one. HarvestTimelineView.drawStrip (`iconSize * 1.15`). */
export function clusterMinGapPx(iconPx: number): number {
  return iconPx * CLUSTER_ICON_GAP;
}

export function labelVisible(textLeft: number, textWidth: number, viewWidth: number, fade: number): boolean {
  if (textWidth <= 0 || viewWidth <= 0) return false;
  const inset = Math.max(0, fade);
  return textLeft >= inset && textLeft + textWidth <= viewWidth - inset;
}

/** ctrl/⌘ (including a trackpad pinch, which arrives as wheel + ctrlKey) zooms. A plain vertical wheel pages. Horizontal pans. */
export type WheelIntent = "zoom" | "pan" | "page";

export function timelineWheelIntent(event: { ctrlKey?: boolean; metaKey?: boolean; deltaX?: number; deltaY?: number }): WheelIntent {
  if (event.ctrlKey || event.metaKey) return "zoom";
  const dx = event.deltaX ?? 0;
  const dy = event.deltaY ?? 0;
  if (Math.abs(dx) > Math.abs(dy)) return "pan";
  return "page";
}

export type VisibleRulerLabel = {
  key: string;
  text: string;
  x: number;
  band: number;
  size: number;
};

type PlacedLabel = {
  key: string;
  text: string;
  x: number;
  screenX: number;
  width: number;
  band: number;
  size: number;
  pinned: boolean;
};

/**
 * Which ruler labels fit on screen, matching HarvestTimelineView.drawRulerLabels.
 * A month name whose line is off the left, or a partial month (pinnedLeft),
 * slides into the left fade (drawRulerLabels 691–697). A month start whose 1st
 * is already on screen stays on that 1st. The pin is dropped when it would sit
 * over that 1st: overlap is the text boxes, so a name to the left of a pin is
 * still drawn (a monotonic lastRight dropped "Oct" after "Sep" was parked on
 * the fade). Day zoom then adds the in-between hours (drawHourlyExtras).
 */
export function visibleRulerLabels(
  labels: RulerLabel[],
  args: {
    zoom: number;
    pad: number;
    dayPx: number;
    density: number;
    offsetX: number;
    viewWidth: number;
    measure: (text: string, size: number) => number;
    baseSize: number;
    minSize: number;
    hour24?: boolean;
  },
): VisibleRulerLabel[] {
  const fade = args.viewWidth * 0.22;
  const gap = LABEL_GAP_DP * args.density;
  const slot = args.zoom === ZOOM_DAY ? args.dayPx / DAY_VISIBLE_HOURS : args.dayPx;

  function boxesOverlap(left: number, right: number, otherLeft: number, otherRight: number): boolean {
    return left < otherRight + gap && right > otherLeft - gap;
  }

  function layout(label: RulerLabel): PlacedLabel | null {
    if (args.zoom === ZOOM_DAY && label.band === LABEL_BAND_MONTH) return null;
    if (args.zoom === ZOOM_YEAR && label.pinnedLeft) return null;
    const line = lineX(label, args.pad, args.dayPx);
    const onLine = line + gap;
    let x = labelX(line, args.density);
    let pinned = false;
    // HarvestTimelineView.drawRulerLabels 691–697. A partial month, and a
    // month name whose line is off the left, slides into the left fade.
    // A 1st that is already on screen stays on that line, including when the
    // line sits inside the 22% fade.
    const monthName = args.zoom === ZOOM_MONTH && label.band === LABEL_BAND_MONTH;
    if (label.pinnedLeft || monthName) {
      const screenLine = line - args.offsetX;
      const onScreenStart = monthName && !label.pinnedLeft && screenLine >= 0;
      if (!onScreenStart && (label.pinnedLeft || screenLine < fade + gap)) {
        x = args.offsetX + fade + gap;
        pinned = true;
      }
    }
    let text = label.text;
    let size = args.baseSize;
    let width = args.measure(text, size);
    const avail = slot - gap * 2;
    if (width > avail && width > 0) {
      const shrunk = args.baseSize * (avail / width);
      if (shrunk >= args.minSize) {
        size = shrunk;
        width = args.measure(text, size);
      } else if (label.shortText !== text) {
        text = label.shortText;
        width = args.measure(text, size);
      }
    }
    let screenX = x - args.offsetX;
    if (screenX + width > line - args.offsetX + slot - gap && label.shortText !== text) {
      text = label.shortText;
      width = args.measure(text, size);
    }
    // HarvestTimelineView.drawRulerLabels 719–722: a label that landed on the
    // line itself steps just to the right of it.
    if (screenX <= line - args.offsetX + 0.5) {
      x = onLine;
      screenX = x - args.offsetX;
      pinned = false;
    }
    const band = label.band === LABEL_BAND_MONTH ? 0 : 1;
    return { key: label.key, text, x, screenX, width, band, size, pinned };
  }

  const monthStarts = labels
    .filter((label) => args.zoom === ZOOM_MONTH && label.band === LABEL_BAND_MONTH && !label.pinnedLeft)
    .map((label) => layout(label))
    .filter((placed): placed is PlacedLabel => placed != null && placed.screenX >= 0 && placed.screenX + placed.width <= args.viewWidth);

  const placed: { left: number; right: number }[][] = [[], []];
  const out: VisibleRulerLabel[] = [];
  for (const label of labels) {
    const laid = layout(label);
    if (!laid) continue;
    let { x, screenX, width } = laid;
    // The fade pin is for a month start that is still off the left. Once the
    // next 1st is on screen, keep that 1st and do not park the previous name
    // over its days (Sep over Oct 7 while Oct 1 is visible).
    if (
      laid.pinned &&
      monthStarts.some(
        (start) =>
          start.key !== laid.key &&
          (start.screenX < screenX || boxesOverlap(screenX, screenX + width, start.screenX, start.screenX + start.width)),
      )
    ) {
      const line = lineX(label, args.pad, args.dayPx);
      x = line + gap;
      screenX = x - args.offsetX;
    }
    if (screenX < 0 || screenX + width > args.viewWidth) continue;
    const band = laid.band;
    if (placed[band].some((box) => boxesOverlap(screenX, screenX + width, box.left, box.right))) continue;
    out.push({ key: laid.key, text: laid.text, x, band: laid.band, size: laid.size });
    placed[band].push({ left: screenX, right: screenX + width });
  }
  // HarvestTimelineView.drawRulerLabels 742–744 and drawHourlyExtras 763–786.
  // The hours that are not multiples of 3 fill gaps at day zoom when "00"
  // fits in one hour and the label itself fits in its hour. lastRight is the
  // right edge of the tick label already drawn to the left (lines 781–786).
  // The first pass would leave that edge on the rightmost 3-hour label and
  // hide every gap, so the edge used here is the left neighbor.
  if (args.zoom === ZOOM_DAY && slot >= args.measure("00", args.baseSize) + gap * 2) {
    const hourPx = slot;
    const days = [...new Set(labels.map((label) => label.dayIndex))].sort((a, b) => a - b);
    const occupied = placed[1];
    for (const dayIndex of days) {
      for (let hour = 1; hour < DAY_VISIBLE_HOURS; hour++) {
        if (hour % 3 === 0) continue;
        const text = formatHour(hour, Boolean(args.hour24));
        const width = args.measure(text, args.baseSize);
        if (!(width > 0) || width > hourPx - gap * 2) continue;
        const line = args.pad + (dayIndex + hour / DAY_VISIBLE_HOURS) * args.dayPx;
        const x = labelX(line, args.density);
        const screenX = x - args.offsetX;
        if (!labelVisible(screenX, width, args.viewWidth, fade)) continue;
        let lastRight = Number.NEGATIVE_INFINITY;
        for (const box of occupied) {
          if (box.left <= screenX) lastRight = Math.max(lastRight, box.right);
        }
        if (screenX < lastRight + gap) continue;
        if (occupied.some((box) => boxesOverlap(screenX, screenX + width, box.left, box.right))) continue;
        out.push({ key: `extra:${dayIndex}:${hour}`, text, x, band: 1, size: args.baseSize });
        occupied.push({ left: screenX, right: screenX + width });
      }
    }
  }
  return out;
}

/**
 * Groups of stamp indexes whose icons would overlap at {@code minGapPx} apart.
 * Each group is [start, end] inclusive. {@code xs} must be ascending.
 * Distance is from the *first* stamp in the group, matching HarvestTimeline.
 */
export function clusterIndexes(xs: number[], minGapPx: number): [number, number][] {
  const out: [number, number][] = [];
  let start = 0;
  for (let i = 1; i <= xs.length; i++) {
    if (i === xs.length || xs[i] - xs[start] >= minGapPx) {
      if (start < xs.length) out.push([start, i - 1]);
      start = i;
    }
  }
  return out;
}

export function clusterCount(group: [number, number]): number {
  return group[1] - group[0] + 1;
}

export function countBadgeText(count: number): string {
  return count > 99 ? "99+" : String(count);
}
