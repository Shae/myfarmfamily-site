"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FarmIcon } from "@/components/FarmIcon";
import { placeSelectMenu, selectMenuSize } from "@/lib/select-menu";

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
  const [box, setBox] = useState({ top: 0, left: 0, width: 0, maxHeight: 320, placement: "below" as "below" | "above" });
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = Math.max(0, options.findIndex((option) => option.value === value));
  const current = options.find((option) => option.value === value) ?? options[0];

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
      setBox({ top: next.top, left: rect.left, width: rect.width, maxHeight: next.maxHeight, placement: next.placement });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    const field = button.current?.getBoundingClientRect();
    const menuNode = menu.current;
    if (!field || !menuNode) return;
    const optionWidths = [...menuNode.querySelectorAll<HTMLElement>('[role="option"]')].map((option) => option.scrollWidth);
    const sized = selectMenuSize({
      fieldLeft: field.left,
      fieldWidth: field.width,
      optionWidths,
      viewportWidth: window.innerWidth,
    });
    setBox((current) => (current.left === sized.left && current.width === sized.width ? current : { ...current, left: sized.left, width: sized.width }));
  }, [open, options, box.top, box.maxHeight]);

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
                  {option.label}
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
