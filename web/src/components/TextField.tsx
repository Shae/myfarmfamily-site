"use client";

import { useId } from "react";
import { FieldLabel } from "@/components/SelectField";

/** Same border, radius, height, and focus ring as SelectField. The label sits above the field. */
export function TextField({
  label,
  value,
  onChange,
  type = "text",
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel" | "number" | "date" | "datetime-local";
  multiline?: boolean;
}) {
  const id = useId();
  return (
    <div className="mff-field">
      <label className="mff-field-label" htmlFor={id}>
        <FieldLabel>{label}</FieldLabel>
      </label>
      {multiline ? (
        <textarea id={id} className="mff-text" value={value} rows={3} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input id={id} className="mff-text" type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </div>
  );
}
