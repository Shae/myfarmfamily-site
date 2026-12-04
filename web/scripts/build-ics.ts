import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { calendarToIcs, eventToIcs, type IcsEvent } from "../src/lib/ics";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const events = JSON.parse(readFileSync(resolve(root, "content/events.json"), "utf8")) as IcsEvent[];
const ics = calendarToIcs(events);
const dest = resolve(root, "public/events/calendar.ics");
mkdirSync(dirname(dest), { recursive: true });
writeFileSync(dest, ics);
for (const event of events) {
  const file = resolve(root, "public/events", `${event.id}.ics`);
  writeFileSync(file, eventToIcs(event));
}
console.log(`wrote ${dest} and ${events.length} event files`);
