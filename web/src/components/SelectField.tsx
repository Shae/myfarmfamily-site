"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FarmIcon } from "@/components/FarmIcon";
import { placeSelectMenu, selectMenuSize } from "@/lib/select-menu";

/** Option padding, the check slot, and the menu padding, so a label is measured outside the clipped menu. */
const OPTION_CHROME = 56;

function measureOptionWidths(labels: string[], font: string): number[] {
  const probe = document.createElement("div");
  probe.style.position = "fixed";
  probe.style.left = "0";
  probe.style.top = "0";
  probe.style.visibility = "hidden";
  probe.style.whiteSpace = "nowrap";
  probe.style.font = font;
  for (const label of labels) {
    const row = document.createElement("span");
    row.style.display = "inline-block";
    row.textContent = label;
    probe.appendChild(row);
  }
  document.body.appendChild(probe);
  const widths = [...probe.children].map((node) => Math.ceil(node.getBoundingClientRect().width) + OPTION_CHROME);
  probe.remove();
  return widths;
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="mff-field-label">{children}</span>;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [box, setBox] = useState({ top: 0, left: 0, width: 0, maxHeight: 320, placement: "below" as "below" | "above", capped: false });
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = Math.max(0, options.findIndex((option) => option.value === value));
  const current = options.find((option) => option.value === value) ?? options[0];
  const optionKey = options.map((option) => `${option.value}\u0000${option.label}`).join("\n");

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (root.current?.contains(target) || menu.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      const next = placeSelectMenu({
        fieldTop: rect.top,
        fieldBottom: rect.bottom,
        viewportHeight: window.innerHeight,
        itemCount: options.length,
      });
      const font = getComputedStyle(button.current!).font;
      const sized = selectMenuSize({
        fieldLeft: rect.left,
        fieldWidth: rect.width,
        optionWidths: measureOptionWidths(options.map((option) => option.label), font),
        viewportWidth: window.innerWidth,
      });
      setBox({
        top: next.top,
        left: sized.left,
        width: sized.width,
        maxHeight: next.maxHeight,
        placement: next.placement,
        capped: sized.capped,
      });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, optionKey]);

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
  }

  function onKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!open) {
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
        event.preventDefault();
        setCursor(selected);
        setOpen(true);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((index) => Math.min(options.length - 1, index + 1));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((index) => Math.max(0, index - 1));
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(cursor);
    }
  }

  return (
    <div className="mff-field" ref={root}>
      <FieldLabel>{label}</FieldLabel>
      <div className="mff-select">
        <button
          ref={button}
          type="button"
          className="mff-select-btn"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => {
            setCursor(selected);
            setOpen((value) => !value);
          }}
          onKeyDown={onKey}
        >
          <span>{current?.label ?? ""}</span>
          <FarmIcon name="chevron" size={18} />
        </button>
        {open && typeof document !== "undefined"
          ? createPortal(
            <div
              ref={menu}
              id={listId}
              className="mff-select-menu is-portaled"
              role="listbox"
              aria-label={label}
              data-placement={box.placement}
              style={{ position: "fixed", top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight, overflowX: "hidden", overflowY: "auto", zIndex: 80 }}
            >
              {options.map((option, index) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={index === cursor ? "mff-select-option is-active" : "mff-select-option"}
                  onMouseEnter={() => setCursor(index)}
                  onClick={() => choose(index)}
                >
                  <span className="mff-select-check">{option.value === value ? <FarmIcon name="check" size={16} /> : null}</span>
                  <span className="mff-select-label" title={box.capped ? option.label : undefined}>{option.label}</span>
                </button>
              ))}
            </div>,
            document.body,
          )
          : null}
      </div>
    </div>
  );
}
