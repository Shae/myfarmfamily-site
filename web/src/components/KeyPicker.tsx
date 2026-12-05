"use client";

import { useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { Sheet } from "@/components/Sheet";
import {
  byContract,
  isMyFarm,
  keyBanner,
  keySubline,
  keyTitle,
  optionsOf,
  selectorDescription,
  shortLabel,
  type KeyMine,
  type KeyOption,
} from "@/lib/key-session";

export function KeyPicker({
  mine,
  contractId,
  onSelect,
}: {
  mine: KeyMine;
  contractId: string;
  onSelect: (contractId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = byContract(mine, contractId) ?? mine.me;
  return (
    <>
      <button
        type="button"
        className="mff-key-selector"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={selectorDescription(selected)}
        onClick={() => setOpen(true)}
      >
        <KeyFace option={selected} size={32} />
        <span className="mff-key-selector-label">{shortLabel(selected)}</span>
        <FarmIcon name="chevron" size={16} />
      </button>
      {open ? (
        <Sheet title={selectorDescription(selected)} panelClass="mff-key-sheet" onClose={() => setOpen(false)}>
          <ul className="mff-key-list">
            {optionsOf(mine).map((option) => {
              const checked = (option.contractId || "") === (selected.contractId || "");
              return (
                <li key={option.contractId || "mine"}>
                  <button
                    type="button"
                    className="mff-key-row"
                    onClick={() => {
                      setOpen(false);
                      if (!checked) onSelect(option.contractId);
                    }}
                  >
                    <KeyFace option={option} size={32} />
                    <span className="mff-key-copy">
                      <span className={checked ? "mff-key-title is-checked" : "mff-key-title"}>{keyTitle(option)}</span>
                      {keySubline(option) ? <span className="mff-key-sub">{keySubline(option)}</span> : null}
                    </span>
                    <FarmIcon name="check" size={16} className={checked ? "mff-key-tick" : "mff-key-tick is-hidden"} />
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      ) : null}
    </>
  );
}

export function KeyBanner({ option }: { option: KeyOption }) {
  if (isMyFarm(option)) return null;
  return <p className="mff-key-banner">{keyBanner(option)}</p>;
}

function KeyFace({ option, size }: { option: KeyOption; size: number }) {
  const name = isMyFarm(option) ? option.ownerName || "My farm" : option.ownerName;
  const letter = name.trim().charAt(0).toUpperCase() || "M";
  return (
    <span className="mff-key-face" style={{ width: size, height: size }} aria-hidden="true">
      {letter}
    </span>
  );
}
