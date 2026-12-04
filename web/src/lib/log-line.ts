/** Care log row text from CareLogAdapter.statusLabel and meta. */

export function careLogTitle(kind: string, title: string): string {
  const name = title.trim();
  if (name && name.toLowerCase() !== kind.trim().toLowerCase()) return name;
  return label(kind || name || "Care");
}

export function careLogStatus(kind: string, action: string, at: string): string {
  const act = action.trim().toLowerCase();
  if (isMed(kind)) {
    if (act === "skipped") return "Skipped";
    if (act === "missed") return "Missed";
    const time = clock(at);
    return time ? `Given ${time}` : "Given";
  }
  if (act === "skipped") return "Skip";
  if (act === "missed") return "Missed";
  if (act === "given") return "Done";
  return "Unknown";
}

export function careLogMeta(action: string, at: string): string {
  const stamp = when(at);
  const act = action.trim().toLowerCase();
  if (stamp && (act === "given" || act === "skipped")) return `Completed ${stamp}`;
  if (stamp) return `Entered ${stamp}`;
  return "Unknown";
}

export function careLogDetail(parts: { pet?: string; kind: string; action: string; at: string }): string {
  return [parts.pet?.trim(), careLogStatus(parts.kind, parts.action, parts.at), careLogMeta(parts.action, parts.at)]
    .filter(Boolean)
    .join(" · ");
}

function isMed(kind: string): boolean {
  return /^(med|medication|dose|pill)$/i.test(kind.trim());
}

function label(kind: string): string {
  return kind
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function clock(iso: string): string {
  const date = parsed(iso);
  if (!date) return "";
  return date.toLocaleTimeString(undefined, { timeStyle: "short" });
}

function when(iso: string): string {
  const date = parsed(iso);
  if (!date) return "";
  return `${date.toLocaleDateString(undefined, { dateStyle: "medium" })} · ${date.toLocaleTimeString(undefined, { timeStyle: "short" })}`;
}

function parsed(iso: string): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}
