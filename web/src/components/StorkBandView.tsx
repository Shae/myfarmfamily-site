"use client";

import { useEffect, useRef } from "react";
import { DAY_MS } from "@/lib/breeding-dates";
import { dayOf, millisAt, spanDays, type StorkBand } from "@/lib/stork-band";
import { timelineWheelIntent } from "@/lib/timeline";

function cssColor(host: HTMLElement, token: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  host.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

export function StorkBandView({
  band,
  onDayTap,
}: {
  band: StorkBand;
  onDayTap: (dayMillis: number, reachMillis: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const view = useRef({ scale: 1, startDay: 0, placed: false });
  const pointers = useRef(new Map<number, { x: number }>());
  const pinch = useRef<{ dist: number; focus: number } | null>(null);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const tap = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const node = canvas.current;
    const host = wrap.current;
    if (!node || !host) return;
    const state = view.current;

    function metrics() {
      const dpr = window.devicePixelRatio || 1;
      const width = host!.clientWidth;
      const cssH = 132;
      node!.width = Math.max(1, Math.round(width * dpr));
      node!.height = Math.max(1, Math.round(cssH * dpr));
      node!.style.width = `${width}px`;
      node!.style.height = `${cssH}px`;
      const ctx = node!.getContext("2d");
      if (!ctx) return null;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const density = cssH / 132;
      const pad = 12 * density;
      const span = spanDays(band);
      const visible = span / state.scale;
      const pxPerDay = Math.max(1, (width - pad * 2) / visible);
      return { ctx, width, height: cssH, density, pad, span, pxPerDay };
    }

    function xOf(day: number, pad: number, pxPerDay: number) {
      return pad + (day - state.startDay) * pxPerDay;
    }

    function clamp() {
      const m = metrics();
      if (!m) return;
      const max = Math.max(0, m.span - m.span / state.scale);
      state.startDay = Math.max(0, Math.min(max, state.startDay));
    }

    function zoomAround(focusX: number, factor: number) {
      const m = metrics();
      if (!m) return;
      const maxScale = Math.max(1, m.span / 10);
      const dayAtFocus = state.startDay + (focusX - m.pad) / m.pxPerDay;
      state.scale = Math.max(1, Math.min(maxScale, state.scale * factor));
      const next = metrics();
      if (!next) return;
      state.startDay = dayAtFocus - (focusX - next.pad) / next.pxPerDay;
      state.placed = true;
      clamp();
      draw();
    }

    function draw() {
      const m = metrics();
      if (!m) return;
      const { ctx, width, height, density, pad, pxPerDay } = m;
      if (!state.placed && state.scale <= 1.001) state.startDay = 0;
      const ink = cssColor(host!, "--mff-ink");
      const hint = cssColor(host!, "--mff-hint");
      const card = cssColor(host!, "--mff-card");
      const danger = cssColor(host!, "--mff-danger");
      const leaf = cssColor(host!, "--mff-leaf");
      const warn = cssColor(host!, "--mff-warn");
      const accent = cssColor(host!, "--mff-accent");
      ctx.clearRect(0, 0, width, height);
      const top = 24 * density;
      const cy = top + 38 * density;
      const thin = 10 * density;
      const thick = 30 * density;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.clip();
      ctx.strokeStyle = hint;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      const month = new Date(band.start);
      month.setDate(1);
      let lastRight = -1e9;
      ctx.font = `${12 * density}px Nunito, sans-serif`;
      ctx.fillStyle = ink;
      ctx.globalAlpha = 1;
      while (month.getTime() <= band.end) {
        const x = xOf(dayOf(band, month.getTime()), pad, pxPerDay);
        if (x > -60 && x < width + 10) {
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.moveTo(x, top - 2);
          ctx.lineTo(x, height - 4);
          ctx.stroke();
          ctx.globalAlpha = 1;
          const name = month.toLocaleString(undefined, { month: "short" });
          if (x + 3 > lastRight) {
            ctx.fillText(name, x + 3, top - 8);
            lastRight = x + 3 + ctx.measureText(name).width + 6;
          }
        }
        month.setMonth(month.getMonth() + 1);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.55;
      for (const win of band.ultrasound) {
        const l = xOf(dayOf(band, win[0]), pad, pxPerDay);
        const r = xOf(dayOf(band, win[1]) + 1, pad, pxPerDay);
        roundRect(ctx, l, cy - thick / 2 - 9 * density, r - l, 4 * density, 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const bred = xOf(dayOf(band, band.bred), pad, pxPerDay);
      const dueStart = xOf(dayOf(band, band.dueStart), pad, pxPerDay);
      const dueEnd = xOf(dayOf(band, band.dueEnd) + 1, pad, pxPerDay);
      const ramp = Math.max(6 * density, Math.min((dueStart - bred) * 0.25, 40 * density));
      const path = new Path2D();
      path.moveTo(bred, cy - thin / 2);
      path.lineTo(dueStart - ramp, cy - thin / 2);
      path.bezierCurveTo(dueStart - ramp / 2, cy - thin / 2, dueStart - ramp / 2, cy - thick / 2, dueStart, cy - thick / 2);
      path.lineTo(dueEnd - thick / 2, cy - thick / 2);
      path.quadraticCurveTo(dueEnd, cy - thick / 2, dueEnd, cy);
      path.quadraticCurveTo(dueEnd, cy + thick / 2, dueEnd - thick / 2, cy + thick / 2);
      path.lineTo(dueStart, cy + thick / 2);
      path.bezierCurveTo(dueStart - ramp / 2, cy + thick / 2, dueStart - ramp / 2, cy + thin / 2, dueStart - ramp, cy + thin / 2);
      path.lineTo(bred, cy + thin / 2);
      path.closePath();
      const todayX = xOf(dayOf(band, band.today) + 0.5, pad, pxPerDay);
      ctx.fillStyle = leaf;
      ctx.globalAlpha = 0.43;
      ctx.fill(path);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, Math.max(bred, Math.min(width, todayX)), height);
      ctx.clip();
      ctx.globalAlpha = 1;
      ctx.fillStyle = leaf;
      ctx.fill(path);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(dueStart, 0, Math.max(0, dueEnd - dueStart), height);
      ctx.clip();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = warn;
      ctx.fill(path);
      ctx.restore();
      ctx.globalAlpha = 1;
      for (const at of band.events) {
        dot(ctx, xOf(dayOf(band, at) + 0.5, pad, pxPerDay), cy, 4.5 * density, ink, true, card);
      }
      for (const at of band.checks) {
        dot(ctx, xOf(dayOf(band, at) + 0.5, pad, pxPerDay), cy, 4.5 * density, card, false, ink);
      }
      if (todayX >= 0 && todayX <= width) {
        ctx.strokeStyle = danger;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(todayX, top - 4);
        ctx.lineTo(todayX, cy + thick / 2 + 6);
        ctx.stroke();
      }
      const labelY = cy + thick / 2 + 22 * density;
      pill(ctx, band.bredLabel, Math.max(pad, bred), labelY, width, density, false, card, ink);
      const dueW = ctx.measureText(band.dueLabel).width;
      pill(ctx, band.dueLabel, (dueStart + dueEnd) / 2 - dueW / 2, labelY + 22 * density, width, density, true, card, ink);
      ctx.restore();
    }

    function onWheel(event: WheelEvent) {
      const intent = timelineWheelIntent(event);
      if (intent === "zoom") {
        event.preventDefault();
        const rect = node!.getBoundingClientRect();
        zoomAround(event.clientX - rect.left, event.deltaY < 0 ? 1.12 : 1 / 1.12);
        return;
      }
      if (intent === "pan") {
        event.preventDefault();
        const m = metrics();
        if (!m) return;
        state.startDay += event.deltaX / m.pxPerDay;
        clamp();
        draw();
      }
    }

    function onPointerDown(event: PointerEvent) {
      node!.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, { x: event.clientX });
      tap.current = { x: event.clientX, y: event.clientY };
      if (pointers.current.size === 2) {
        const pts = [...pointers.current.values()];
        pinch.current = { dist: Math.abs(pts[0].x - pts[1].x), focus: (pts[0].x + pts[1].x) / 2 };
        drag.current = null;
      } else {
        drag.current = { x: event.clientX, start: state.startDay };
      }
    }

    function onPointerMove(event: PointerEvent) {
      if (!pointers.current.has(event.pointerId)) return;
      pointers.current.set(event.pointerId, { x: event.clientX });
      if (tap.current && Math.hypot(event.clientX - tap.current.x, event.clientY - tap.current.y) > 8) tap.current = null;
      if (pointers.current.size === 2 && pinch.current) {
        const pts = [...pointers.current.values()];
        const dist = Math.abs(pts[0].x - pts[1].x);
        if (pinch.current.dist > 4) {
          const rect = node!.getBoundingClientRect();
          zoomAround(pinch.current.focus - rect.left, dist / pinch.current.dist);
        }
        pinch.current = { dist, focus: (pts[0].x + pts[1].x) / 2 };
        return;
      }
      if (drag.current && state.scale > 1.001) {
        const m = metrics();
        if (!m) return;
        state.startDay = drag.current.start - (event.clientX - drag.current.x) / m.pxPerDay;
        clamp();
        draw();
      }
    }

    function onPointerUp(event: PointerEvent) {
      pointers.current.delete(event.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
      if (pointers.current.size === 0) drag.current = null;
      if (tap.current) {
        const m = metrics();
        if (m) {
          const rect = node!.getBoundingClientRect();
          const x = tap.current.x - rect.left;
          const day = state.startDay + (x - m.pad) / m.pxPerDay;
          const reach = Math.max(1, (14 * m.density) / m.pxPerDay) * DAY_MS;
          onDayTap(millisAt(band, day), reach);
        }
        tap.current = null;
      }
    }

    const ro = new ResizeObserver(() => draw());
    ro.observe(host);
    node.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("pointerdown", onPointerDown);
    node.addEventListener("pointermove", onPointerMove);
    node.addEventListener("pointerup", onPointerUp);
    node.addEventListener("pointercancel", onPointerUp);
    draw();
    return () => {
      ro.disconnect();
      node.removeEventListener("wheel", onWheel);
      node.removeEventListener("pointerdown", onPointerDown);
      node.removeEventListener("pointermove", onPointerMove);
      node.removeEventListener("pointerup", onPointerUp);
      node.removeEventListener("pointercancel", onPointerUp);
    };
  }, [band, onDayTap]);

  return (
    <div ref={wrap} className="stork-band">
      <canvas ref={canvas} className="stork-band-canvas" aria-label="Pregnancy from breeding to birth. Pinch to zoom, drag to move, tap for details." />
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dot(ctx: CanvasRenderingContext2D, x: number, cy: number, r: number, fill: string, solid: boolean, stroke: string) {
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = solid ? fill : fill;
  ctx.fill();
  ctx.strokeStyle = solid ? stroke : stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function pill(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  baseline: number,
  w: number,
  density: number,
  bold: boolean,
  card: string,
  ink: string,
) {
  if (!value) return;
  ctx.font = `${bold ? "700" : "400"} ${bold ? 13 : 12}px Nunito, sans-serif`;
  const width = ctx.measureText(value).width;
  const padX = 6 * density;
  const left = Math.max(padX, Math.min(w - width - padX, x));
  ctx.fillStyle = card;
  ctx.globalAlpha = 0.92;
  roundRect(ctx, left - padX, baseline - 13 * density, width + padX * 2, 18 * density, 9 * density);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = ink;
  ctx.fillText(value, left, baseline);
}
