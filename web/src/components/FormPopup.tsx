"use client";

import type { ReactNode } from "react";
import { Sheet } from "@/components/Sheet";

/** Add and edit forms. Sheet is the one centered popup at 768px and up. */
export function FormPopup({
  title,
  onClose,
  front = false,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  front?: boolean;
  /** Long cost and sale forms use the 720px sheet. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <Sheet title={title} onClose={onClose} front={front} wide={wide}>
      <div className="mff-sheet-head">
        <h2 className="mff-sheet-title">{title}</h2>
        <button type="button" className="mff-sheet-icon" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="mff-sheet-body">{children}</div>
    </Sheet>
  );
}
