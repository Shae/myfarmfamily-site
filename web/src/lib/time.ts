export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 Sunday … 6 Saturday */
  weekday: number;
};

const WEEKDAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  let hour = Number(bag.hour);
  if (hour === 24) hour = 0;
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour,
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: WEEKDAY[bag.weekday] ?? 0,
  };
}

export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const asTz = zonedParts(guess, timeZone);
  const asUtc = zonedParts(guess, "UTC");
  const tzMillis = Date.UTC(asTz.year, asTz.month - 1, asTz.day, asTz.hour, asTz.minute, asTz.second);
  const utcMillis = Date.UTC(asUtc.year, asUtc.month - 1, asUtc.day, asUtc.hour, asUtc.minute, asUtc.second);
  let result = new Date(guess.getTime() - (tzMillis - utcMillis));
  const check = zonedParts(result, timeZone);
  if (check.year !== year || check.month !== month || check.day !== day || check.hour !== hour || check.minute !== minute) {
    const got = Date.UTC(check.year, check.month - 1, check.day, check.hour, check.minute);
    const want = Date.UTC(year, month - 1, day, hour, minute);
    result = new Date(result.getTime() + (want - got));
  }
  return result;
}

export function addCalendarDays(date: Date, days: number, timeZone: string): Date {
  const parts = zonedParts(date, timeZone);
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return zonedTimeToUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    parts.hour,
    parts.minute,
    timeZone,
  );
}

export function addCalendarMonths(date: Date, months: number, timeZone: string, seedDay: number): Date {
  const parts = zonedParts(date, timeZone);
  const index = parts.month - 1 + months;
  const cursor = new Date(Date.UTC(parts.year, index, 1));
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth() + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return zonedTimeToUtc(year, month, Math.min(seedDay, last), parts.hour, parts.minute, timeZone);
}

export function dayNumber(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}
