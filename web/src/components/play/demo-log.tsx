"use client";

export type DemoEntry = { id: string; title: string; time: string };

export function demoTime(): string {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function toggleEntry(current: DemoEntry[], id: string, title: string): DemoEntry[] {
  if (current.some((row) => row.id === id)) return current.filter((row) => row.id !== id);
  return [{ id, title, time: demoTime() }, ...current];
}

export function DemoLogList({ entries, onRemove }: { entries: DemoEntry[]; onRemove: (id: string) => void }) {
  if (entries.length === 0) return null;
  return (
    <ul className="mff-plain">
      {entries.map((row) => (
        <li key={row.id} className="app-log">
          <span className="app-log-title">{row.title}</span>
          <span className="mff-hint">{row.time}</span>
          <button type="button" className="chip" onClick={() => onRemove(row.id)}>
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}

export const DEMO_NOTE =
  "This is an example, not a setting. Tick a circle and a practice log appears with the time. Tick it again, or remove the log, to undo. Nothing here is saved.";
