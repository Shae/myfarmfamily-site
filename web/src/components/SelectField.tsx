"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { FarmIcon } from "@/components/FarmIcon";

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
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = Math.max(0, options.findIndex((option) => option.value === value));
  const current = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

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
        {open ? (
          <div id={listId} className="mff-select-menu" role="listbox" aria-label={label}>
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
          </div>
        ) : null}
      </div>
    </div>
  );
}
