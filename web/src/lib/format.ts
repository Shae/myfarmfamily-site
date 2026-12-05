const CARE_FACT_LABELS: Record<string, string> = {
  breedOrVariety: "Breed or variety",
  climateOrBiome: "Climate",
  gestationOrIncubation: "Gestation or incubation",
  diet: "Diet",
  housing: "Housing",
  temperament: "Temperament",
  lifespan: "Lifespan",
  size: "Size",
  weight: "Weight",
  caution: "Caution",
  kind: "Kind",
  context: "Context",
};

const CARE_FACT_KEYS = Object.keys(CARE_FACT_LABELS);

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  const digits = value >= 10 || index === 0 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[index]}`;
}

export function titleCaseToken(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatWhen(iso: string | null | undefined, timeZone?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || undefined,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDay(iso: string | null | undefined, timeZone?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso.includes("T") ? iso : `${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || undefined,
    dateStyle: "medium",
  }).format(date);
}

export function clockLabel(hour: number | null, minute: number | null): string {
  if (hour == null || hour < 0) return "Any time";
  const date = new Date(Date.UTC(2026, 0, 1, hour, minute ?? 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function profileFieldEntries(
  fields: Record<string, unknown> | null | undefined,
): Array<{ label: string; value: string }> {
  if (!fields) return [];
  const out: Array<{ label: string; value: string }> = [];
  for (const [key, raw] of Object.entries(fields)) {
    if (raw == null || raw === "" || typeof raw === "object") continue;
    out.push({ label: titleCaseToken(key), value: String(raw) });
  }
  return out;
}

export function careFactEntries(
  facts: Record<string, unknown> | null | undefined,
): Array<{ label: string; value: string }> {
  if (!facts) return [];
  const out: Array<{ label: string; value: string }> = [];
  for (const key of CARE_FACT_KEYS) {
    const raw = facts[key];
    if (typeof raw !== "string" || raw.trim() === "") continue;
    out.push({ label: CARE_FACT_LABELS[key], value: raw.trim() });
  }
  return out;
}

/** Web display name. The catalog id and the app string stay "Cloud". */
export function displayTierName(name: string | null | undefined): string {
  const token = (name ?? "").trim();
  if (token === "Cloud") return "Cloud Backed Account";
  return token;
}

export function planTitle(planId: string | null | undefined, title?: string | null): string {
  const named = title && title.trim() ? title.trim() : !planId ? "Free" : titleCaseToken(planId);
  return displayTierName(named);
}
