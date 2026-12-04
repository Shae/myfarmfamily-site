export type IcsEvent = {
  id: string;
  title: string;
  summary?: string;
  location?: string;
  startsAt: string;
  endsAt?: string;
  allDay?: boolean;
  url?: string;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function icsEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function stamp(date: Date): string {
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

function allDay(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return iso.replace(/-/g, "");
  return `${match[1]}${match[2]}${match[3]}`;
}

function nextDay(yyyymmdd: string): string {
  const year = Number(yyyymmdd.slice(0, 4));
  const month = Number(yyyymmdd.slice(4, 6));
  const day = Number(yyyymmdd.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
}

export function eventToIcs(event: IcsEvent): string {
  return calendarToIcs([event]);
}

export function calendarToIcs(events: IcsEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//My Farm Family//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const event of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${icsEscape(event.id)}@myfarmfamily.org`);
    const startDate = event.allDay ? new Date(`${event.startsAt.slice(0, 10)}T00:00:00Z`) : new Date(event.startsAt);
    lines.push(`DTSTAMP:${stamp(startDate)}`);
    lines.push(`SUMMARY:${icsEscape(event.title)}`);
    if (event.summary) lines.push(`DESCRIPTION:${icsEscape(event.summary)}`);
    if (event.location) lines.push(`LOCATION:${icsEscape(event.location)}`);
    if (event.url) lines.push(`URL:${icsEscape(event.url)}`);
    if (event.allDay) {
      const start = allDay(event.startsAt);
      const end = event.endsAt ? nextDay(allDay(event.endsAt)) : nextDay(start);
      lines.push(`DTSTART;VALUE=DATE:${start}`);
      lines.push(`DTEND;VALUE=DATE:${end}`);
    } else {
      const start = new Date(event.startsAt);
      const end = event.endsAt ? new Date(event.endsAt) : new Date(start.getTime() + 60 * 60 * 1000);
      lines.push(`DTSTART:${stamp(start)}`);
      lines.push(`DTEND:${stamp(end)}`);
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function googleCalendarUrl(event: IcsEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
  });
  if (event.allDay) {
    const start = allDay(event.startsAt);
    const end = event.endsAt ? nextDay(allDay(event.endsAt)) : nextDay(start);
    params.set("dates", `${start}/${end}`);
  } else {
    const start = stamp(new Date(event.startsAt));
    const end = stamp(event.endsAt ? new Date(event.endsAt) : new Date(new Date(event.startsAt).getTime() + 3600_000));
    params.set("dates", `${start}/${end}`);
  }
  if (event.summary) params.set("details", event.summary);
  if (event.location) params.set("location", event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function amazonUrl(search: string, associateTag: string): string {
  const params = new URLSearchParams({ k: search });
  const tag = associateTag.trim();
  if (tag) params.set("tag", tag);
  return `https://www.amazon.com/s?${params.toString()}`;
}
