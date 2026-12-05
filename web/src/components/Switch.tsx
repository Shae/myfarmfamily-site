"use client";

/** SwitchMaterial row. The track, fill, and thumb use theme tokens. */
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="mff-switch-row">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={checked ? "mff-switch on" : "mff-switch"}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

/** Range control with a theme track, fill, and thumb. */
export function ThemeSlider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const span = Math.max(1, max - min);
  const fill = ((value - min) / span) * 100;
  return (
    <label className="mt-2 block">
      <span className="mff-field-label">{label}</span>
      <input
        type="range"
        className="mff-slider"
        min={min}
        max={max}
        value={value}
        style={{ ["--mff-slider" as string]: `${fill}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
