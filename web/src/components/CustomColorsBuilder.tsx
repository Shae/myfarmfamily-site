"use client";

import { useMemo, useState } from "react";
import { ColorPickerPopup } from "@/components/ColorPickerPopup";
import { FormPopup } from "@/components/FormPopup";
import { TextField } from "@/components/TextField";
import { rememberColor } from "@/lib/recent-colors";
import {
  clipName,
  hardToRead,
  nextDefaultName,
  SEED_STEPS,
  seedAt,
  tokensFromSeeds,
  withSeed,
  type ThemeSeeds,
} from "@/lib/theme/seeds";

export function CustomColorsBuilder({
  editId,
  editName,
  start,
  names,
  onClose,
  onSave,
}: {
  editId: string | null;
  editName: string;
  start: ThemeSeeds;
  names: string[];
  onClose: () => void;
  onSave: (input: { name: string; existingId: string | null; seeds: ThemeSeeds }) => Promise<{ ok: true } | { ok: false; message: string }>;
}) {
  const [seeds, setSeeds] = useState(start);
  const [step, setStep] = useState(0);
  const [picker, setPicker] = useState(false);
  const [naming, setNaming] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [name, setName] = useState(editId ? editName : nextDefaultName(names));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = useMemo(() => JSON.stringify(seeds) !== JSON.stringify(start), [seeds, start]);
  const tokens = tokensFromSeeds("preview", name || "Custom", seeds);
  const current = SEED_STEPS[step];
  const saveReady = Boolean(editId) || dirty;

  function leave() {
    if (dirty) {
      setDiscard(true);
      return;
    }
    onClose();
  }

  function setColor(hex: string) {
    setSeeds(withSeed(seeds, step, hex));
  }

  async function commit(existingId: string | null) {
    const clipped = clipName(name);
    if (!clipped) {
      setMessage("Name");
      return;
    }
    setBusy(true);
    setMessage("");
    const result = await onSave({ name: clipped, existingId, seeds });
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setNaming(false);
    onClose();
  }

  return (
    <div data-screen="settings">
      <p>
        <button type="button" className="btn quiet" onClick={leave}>
          Back to Settings
        </button>
      </p>
      <div className="flex items-start justify-between gap-3">
        <h1 className="mt-0 text-3xl font-bold">Custom colors</h1>
        {saveReady ? (
          <button type="button" className="btn" style={{ color: "var(--mff-fab-icon)" }} onClick={() => setNaming(true)}>
            Save
          </button>
        ) : null}
      </div>
      <p className="text-sm text-muted">
        Step {step + 1} of 6 · {current.name}
      </p>
      <p>{current.hint}</p>
      {hardToRead(seeds) ? <p style={{ color: "var(--mff-warn)" }}>Hard to read in sun</p> : null}

      <article className="card mt-3">
        <button type="button" className="flex w-full items-center gap-3 bg-transparent p-0 text-left" onClick={() => setPicker(true)}>
          <span className="inline-block h-10 w-10 rounded" style={{ background: seedAt(seeds, step), border: "1px solid var(--mff-stroke)" }} />
          <span>
            <strong className="block">{current.name}</strong>
            <span className="text-sm text-muted">{seedAt(seeds, step)}</span>
          </span>
        </button>
        <p className="mb-0 mt-3">
          <button
            type="button"
            className="btn quiet"
            onClick={() => setSeeds(withSeed(seeds, step, seedAt(start, step)))}
          >
            Reset
          </button>
        </p>
      </article>

      <Sampler tokens={tokens} />

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn quiet"
          onClick={() => {
            rememberColor(seedAt(seeds, step));
            if (step === 0) leave();
            else setStep(step - 1);
          }}
        >
          {step === 0 ? "Cancel" : "Back"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            rememberColor(seedAt(seeds, step));
            if (step >= 5) setNaming(true);
            else setStep(step + 1);
          }}
        >
          {step >= 5 ? "Save" : "Next"}
        </button>
      </div>
      {message ? <p className="text-sm text-muted">{message}</p> : null}

      {picker ? <ColorPickerPopup start={seedAt(seeds, step)} onPick={setColor} onClose={() => setPicker(false)} /> : null}

      {naming ? (
        <FormPopup title="Name this look" onClose={() => setNaming(false)} front>
          <TextField label="Name" value={name} onChange={(value) => setName(clipName(value))} />
          <p className="text-sm text-muted">{clipName(name).length}/24</p>
          <button type="button" className="btn mt-2" disabled={busy} onClick={() => void commit(editId)}>
            {editId ? `Update ${editName}` : "Save"}
          </button>
          {editId ? (
            <button type="button" className="btn quiet" disabled={busy} onClick={() => void commit(null)}>
              Save as new
            </button>
          ) : null}
          <button type="button" className="btn quiet" onClick={() => setNaming(false)}>
            Cancel
          </button>
          {message ? <p>{message}</p> : null}
        </FormPopup>
      ) : null}

      {discard ? (
        <FormPopup title="Discard these colors?" onClose={() => setDiscard(false)} front>
          <p>Leave without saving this look?</p>
          <button type="button" className="btn danger" onClick={onClose}>
            Discard
          </button>
          <button type="button" className="btn quiet" onClick={() => setDiscard(false)}>
            Keep editing
          </button>
        </FormPopup>
      ) : null}
    </div>
  );
}

function Sampler({
  tokens,
}: {
  tokens: {
    page: string;
    card: string;
    ink: string;
    hint: string;
    bar: string;
    onBar: string;
    fab: string;
    fabIcon: string;
    accent: string;
    track: string;
    warn: string;
  };
}) {
  const [on, setOn] = useState(true);
  return (
    <div className="mt-4 overflow-hidden rounded-2xl" style={{ background: tokens.page }}>
      <div className="px-4 py-3" style={{ background: tokens.bar, color: tokens.onBar }}>
        Top bar
      </div>
      <div className="p-4">
        <article className="rounded-2xl p-4" style={{ background: tokens.card, color: tokens.ink, boxShadow: "var(--mff-elev-2)" }}>
          <strong className="block">Card title</strong>
          <p className="mb-1">Body text on a card.</p>
          <p className="mb-3 text-sm" style={{ color: tokens.hint }}>
            Hint text
          </p>
          <button type="button" className="btn" style={{ background: tokens.fab, color: tokens.fabIcon }}>
            Primary
          </button>
          <button type="button" className="mt-3 flex items-center gap-2 bg-transparent p-0" onClick={() => setOn(!on)}>
            <span
              className="relative inline-block h-7 w-12 rounded-full"
              style={{ background: on ? tokens.accent : tokens.track }}
              aria-hidden="true"
            >
              <span
                className="absolute top-1 h-5 w-5 rounded-full"
                style={{
                  background: tokens.fabIcon,
                  left: on ? "1.5rem" : "0.25rem",
                }}
              />
            </span>
            <span>Accent switch</span>
          </button>
          <div className="mt-3 h-2 overflow-hidden rounded-full" style={{ background: tokens.track }} aria-hidden="true">
            <div className="h-full w-2/3" style={{ background: tokens.accent }} />
          </div>
          <p className="mb-0 mt-3 text-sm" style={{ color: tokens.warn }}>
            Warning stays this color
          </p>
        </article>
      </div>
    </div>
  );
}
