import { DAY_BITS } from "./recurrence";

const BYDAY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

export type ParsedRrule = {
  repeat: string;
  interval: number;
  weekdays: number;
  until: Date | null;
};

const EMPTY: ParsedRrule = { repeat: "none", interval: 1, weekdays: 0, until: null };

/** The Android EventRrule subset: FREQ, INTERVAL, BYDAY, UNTIL. */
export function parseRrule(raw: string | null | undefined): ParsedRrule {
  if (!raw || !raw.trim()) return { ...EMPTY };
  try {
    let freq = "";
    let interval = 1;
    let weekdays = 0;
    let until: Date | null = null;
    for (const part of raw.split(";")) {
      const eq = part.indexOf("=");
      if (eq <= 0) continue;
      const key = part.slice(0, eq).trim().toUpperCase();
      const value = part.slice(eq + 1).trim();
      if (key === "FREQ") freq = value.toUpperCase();
      else if (key === "INTERVAL") interval = Math.max(1, Number.parseInt(value, 10) || 1);
      else if (key === "BYDAY") weekdays = parseByday(value);
      else if (key === "UNTIL") until = parseUntil(value);
    }
    const repeat =
      freq === "DAILY" ? "daily" : freq === "WEEKLY" ? "weekly" : freq === "MONTHLY" ? "monthly" : freq === "YEARLY" ? "yearly" : "";
    if (!repeat) return { ...EMPTY };
    return { repeat, interval, weekdays, until };
  } catch {
    return { ...EMPTY };
  }
}

function parseByday(value: string): number {
  let mask = 0;
  for (const piece of value.split(",")) {
    let token = piece.trim().toUpperCase();
    if (token.length > 2) token = token.slice(-2);
    const index = BYDAY.indexOf(token);
    if (index >= 0) mask |= DAY_BITS[index];
  }
  return mask;
}

/** EventRrule.toRrule: FREQ, INTERVAL, BYDAY, UNTIL. Empty string is Once. */
export function buildRrule(input: { repeat: string; interval?: number; weekdays?: number; until?: Date | null }): string {
  const repeat = input.repeat.trim().toLowerCase();
  const freq = repeat === "daily" ? "DAILY" : repeat === "weekly" ? "WEEKLY" : repeat === "monthly" ? "MONTHLY" : repeat === "yearly" ? "YEARLY" : "";
  if (!freq) return "";
  const parts = [`FREQ=${freq}`];
  const interval = Math.max(1, input.interval || 1);
  if (interval > 1) parts.push(`INTERVAL=${interval}`);
  if (repeat === "weekly" && (input.weekdays ?? 0) > 0) {
    const days: string[] = [];
    for (let i = 0; i < BYDAY.length; i += 1) {
      if ((input.weekdays ?? 0) & DAY_BITS[i]) days.push(BYDAY[i]);
    }
    if (days.length) parts.push(`BYDAY=${days.join(",")}`);
  }
  if (input.until) parts.push(`UNTIL=${untilStamp(input.until)}`);
  return parts.join(";");
}

function untilStamp(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const second = String(date.getUTCSeconds()).padStart(2, "0");
  return `${year}${month}${day}T${hour}${minute}${second}Z`;
}

function parseUntil(value: string): Date | null {
  const text = value.trim();
  const match = text.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z)?$/);
  if (!match) return null;
  const [, year, month, day, hour = "00", minute = "00", second = "00"] = match;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)));
}
