"use client";

import { useEffect, type ReactNode } from "react";

/** One slide-up. From 768px wide it is a centered popup. */
export function Sheet({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="mff-sheet-backdrop" role="presentation" onClick={onClose}>
      <div
        className={wide ? "mff-sheet mff-sheet-wide" : "mff-sheet"}
        role="dialog"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
