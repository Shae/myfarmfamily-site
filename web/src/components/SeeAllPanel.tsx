"use client";

import { useMemo, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import {
  availableGroupModes,
  BY_NONE,
  DEFAULT_LABELS,
  filterEntries,
  groupModeLabel,
  groupRows,
  readGroupPref,
  searchable,
  writeGroupPref,
  type ListEntry,
  type ListLabels,
} from "@/lib/list-groups";

export function SeeAllPanel({
  title,
  empty,
  entries,
  listKey,
  groupBy,
  addLabel,
  onAdd,
  skipAll,
  skipAllLabel = "Skip all for today",
  doneLabel,
  onClose,
}: {
  title: string;
  empty: string;
  entries: ListEntry[];
  listKey: string;
  groupBy: number;
  addLabel?: string;
  onAdd?: () => void;
  skipAll?: () => void;
  skipAllLabel?: string;
  doneLabel?: string;
  onClose: () => void;
}) {
  const labels: ListLabels = { ...DEFAULT_LABELS, done: doneLabel || DEFAULT_LABELS.done };
  const groupChips = groupBy !== BY_NONE;
  const [query, setQuery] = useState("");
  const [doneOpen, setDoneOpen] = useState(false);
  const [by, setBy] = useState(() => readGroupPref(listKey, groupBy));
  const modes = availableGroupModes(entries, groupChips);
  const showSearch = searchable(entries.length);
  const activeBy = modes.includes(by) ? by : groupBy;
  const rows = useMemo(
    () => groupRows(entries, groupChips ? activeBy : BY_NONE, showSearch ? query : "", doneOpen, labels, Date.now()),
    [entries, groupChips, activeBy, showSearch, query, doneOpen, labels.done],
  );
  const none = rows.length === 0;
  const searching = showSearch && query.trim().length > 0;

  return (
    <FormPopup title={title} front onClose={onClose}>
      {showSearch ? (
        <TextField label="Search" value={query} onChange={setQuery} />
      ) : null}
      {modes.length > 1 ? (
        <SelectField
          label="Group by"
          value={String(activeBy)}
          options={modes.map((mode) => ({ value: String(mode), label: groupModeLabel(mode) }))}
          onChange={(value) => {
            const next = Number(value);
            setBy(next);
            writeGroupPref(listKey, next);
          }}
        />
      ) : null}
      {none ? <p className="text-sm text-muted">{searching ? "Nothing matches." : empty}</p> : null}
      <div className="see-all-list">
        {rows.map((row) =>
          row.type === "header" ? (
            <button
              key={`h-${row.key}`}
              type="button"
              className="see-all-group"
              disabled={!row.foldable}
              onClick={() => row.foldable && setDoneOpen((open) => !open)}
            >
              {row.label} ({row.count})
            </button>
          ) : (
            <button
              key={row.entry.id}
              type="button"
              className={`stork-list-row${row.entry.overdue ? " is-overdue" : ""}`}
              onClick={() => {
                onClose();
                row.entry.onOpen?.();
              }}
            >
              <strong>{row.entry.title}</strong>
              {row.entry.sub ? <span className="block text-sm text-muted">{row.entry.sub}</span> : null}
            </button>
          ),
        )}
      </div>
      {onAdd ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            onClose();
            onAdd();
          }}
        >
          {addLabel || "Add"}
        </button>
      ) : null}
      {skipAll ? (
        <button type="button" className="btn alt" onClick={skipAll}>
          {skipAllLabel}
        </button>
      ) : null}
    </FormPopup>
  );
}

export function matchesSeeAllSearch(entries: ListEntry[], query: string): ListEntry[] {
  return filterEntries(entries, query);
}
