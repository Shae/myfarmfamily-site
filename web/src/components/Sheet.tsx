"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const MOTION_MS = 250;

export function Sheet({
  title,
  labelledBy,
  onClose,
  wide = false,
  listenEscape = true,
  front = false,
  panelClass = "",
  children,
}: {
  title: string;
  /** When the body already has the one heading, name the dialog from it. */
  labelledBy?: string;
  onClose: () => void;
  wide?: boolean;
  /** A sheet stacked on another one takes Escape. The sheet under it does not. */
  listenEscape?: boolean;
  front?: boolean;
  panelClass?: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const [open, setOpen] = useState(false);
  const closing = useRef(false);
  onCloseRef.current = onClose;

  useEffect(() => {
    restore.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => setOpen(true));
    panel.current?.focus();
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      restore.current?.focus();
    };
  }, []);

  function dismiss() {
    if (closing.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      onCloseRef.current();
      return;
    }
    closing.current = true;
    setOpen(false);
    window.setTimeout(() => onCloseRef.current(), MOTION_MS);
  }

  useEffect(() => {
    if (!listenEscape) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listenEscape]);

  return (
    <div className={`${open ? "mff-sheet-backdrop is-open" : "mff-sheet-backdrop"}${front ? " mff-sheet-front" : ""}`} role="presentation" onClick={dismiss}>
      <div className="mff-sheet-scrim" />
      <div
        ref={panel}
        className={`${wide ? "mff-sheet mff-sheet-wide" : "mff-sheet"}${panelClass ? ` ${panelClass}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : title}
        aria-labelledby={labelledBy}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
