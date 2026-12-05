import assert from "node:assert/strict";
import test from "node:test";
import { buildRrule, parseRrule } from "./rrule";
import { itemMatchesDisplay, readDisplayFilter, writeDisplayFilter } from "./calendar";
import type { AgendaItem } from "./schedule";

test("display filter defaults on and stores off as 0", () => {
  const store = new Map<string, string>();
  const memory = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  assert.deepEqual(readDisplayFilter(memory), { events: true, care: true, meds: true, harvest: true });
  writeDisplayFilter(memory, { events: true, care: false, meds: true, harvest: false });
  assert.equal(store.get("calendar.showCare"), "0");
  assert.deepEqual(readDisplayFilter(memory), { events: true, care: false, meds: true, harvest: false });
});

test("display filter keeps breeding-like events under Events and splits care kinds", () => {
  const event: AgendaItem = { id: "e", at: new Date(), title: "Vet", detail: "", color: "", source: "event", petId: null, planId: null, kind: "Appointment", allDay: true };
  const med: AgendaItem = { ...event, id: "m", source: "care", kind: "medication" };
  const harvest: AgendaItem = { ...event, id: "h", source: "care", kind: "harvest" };
  const care: AgendaItem = { ...event, id: "c", source: "care", kind: "feed" };
  const filter = { events: false, care: true, meds: false, harvest: true };
  assert.equal(itemMatchesDisplay(event, filter), false);
  assert.equal(itemMatchesDisplay(med, filter), false);
  assert.equal(itemMatchesDisplay(harvest, filter), true);
  assert.equal(itemMatchesDisplay(care, filter), true);
});

test("rrule build round-trips daily weekly until", () => {
  const weekly = buildRrule({ repeat: "weekly", interval: 1, weekdays: 1 | 4, until: new Date(Date.UTC(2026, 5, 1, 23, 59, 59)) });
  assert.match(weekly, /FREQ=WEEKLY/);
  assert.match(weekly, /BYDAY=MO,WE/);
  const parsed = parseRrule(weekly);
  assert.equal(parsed.repeat, "weekly");
  assert.equal(buildRrule({ repeat: "none" }), "");
});
