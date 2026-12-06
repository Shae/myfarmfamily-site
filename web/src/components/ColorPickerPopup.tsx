"use client";

import { useMemo, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { TextField } from "@/components/TextField";
import { hexToHsv, hsvToHex, recentColors, rememberColor } from "@/lib/recent-colors";
import { CUSTOM_COLOR_PRESETS, parseSeedColor, seedHex } from "@/lib/theme/seeds";

export function ColorPickerPopup({
  start,
  onPick,
  onClose,
}: {
  start: string;
  onPick: (hex: string) => void;
  onClose: () => void;
}) {
  const initial = seedHex(parseSeedColor(start) ?? 0x4a90d9);
  const hsv0 = hexToHsv(initial);
  const [h, setH] = useState(hsv0.h);
  const [s, setS] = useState(hsv0.s);
  const [v, setV] = useState(hsv0.v);
  const [typed, setTyped] = useState(initial);
  const recents = useMemo(() => recentColors(), []);
  const hex = hsvToHex(h, s, v);

  function applyHex(next: string) {
    const value = parseSeedColor(next);
    if (value == null) return;
    const hsv = hexToHsv(seedHex(value));
    setH(hsv.h);
    setS(hsv.s);
    setV(hsv.v);
    setTyped(seedHex(value));
  }

  return (
    <FormPopup title="Pick a color" onClose={onClose} front>
      <div className="mb-3 h-12 w-full rounded-lg" style={{ background: hex }} aria-hidden="true" />
      <HueSlider label="Hue" min={0} max={360} value={Math.round(h)} onChange={(value) => { setH(value); setTyped(hsvToHex(value, s, v)); }} />
      <HueSlider label="Saturation" min={0} max={100} value={Math.round(s * 100)} onChange={(value) => { setS(value / 100); setTyped(hsvToHex(h, value / 100, v)); }} />
      <HueSlider label="Brightness" min={0} max={100} value={Math.round(v * 100)} onChange={(value) => { setV(value / 100); setTyped(hsvToHex(h, s, value / 100)); }} />
      <TextField
        label="Hex"
        value={typed}
        onChange={(value) => {
          setTyped(value);
          applyHex(value);
        }}
      />
      <p className="mb-1 mt-3 text-sm text-muted">Presets</p>
      <SwatchRow colors={[...CUSTOM_COLOR_PRESETS]} onPick={applyHex} />
      {recents.length > 0 ? (
        <>
          <p className="mb-1 mt-3 text-sm text-muted">Recent</p>
          <SwatchRow colors={recents} onPick={applyHex} />
        </>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn quiet" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            rememberColor(hex);
            onPick(hex);
            onClose();
          }}
        >
          OK
        </button>
      </div>
    </FormPopup>
  );
}

function HueSlider({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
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

function SwatchRow({ colors, onPick }: { colors: string[]; onPick: (hex: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={color}
          className="h-8 w-8 rounded"
          style={{ background: color, border: "1px solid var(--mff-stroke)" }}
          onClick={() => onPick(color)}
        />
      ))}
    </div>
  );
}
