import { addDays, DAY_MS, dayStart, nzDate, startMillis } from "./breeding-dates";
import { breedingActive, gestation, ultrasoundWindows, type AnimalLike, type BreedingLike, type PregCheckLike } from "./stork-watch";

export const BAND_LEAD_DAYS = 3;
export const BAND_TAIL_DAYS = 10;

export type StorkBand = {
  start: number;
  end: number;
  bred: number;
  dueStart: number;
  dueEnd: number;
  today: number;
  ultrasound: [number, number][];
  events: number[];
  checks: number[];
  bredLabel: string;
  dueLabel: string;
};

export function spanDays(band: StorkBand): number {
  return Math.max(1, (band.end - band.start) / DAY_MS);
}

export function dayOf(band: StorkBand, millis: number): number {
  return (dayStart(millis) - band.start) / DAY_MS + (millis - dayStart(millis)) / DAY_MS;
}

export function millisAt(band: StorkBand, day: number): number {
  return dayStart(band.start + Math.floor(day) * DAY_MS + DAY_MS / 2);
}

export function buildStorkBand(
  hub: BreedingLike,
  female: AnimalLike | null | undefined,
  checks: PregCheckLike[] | null | undefined,
  events: { startMillis: number }[] | null | undefined,
  now: number,
): StorkBand | null {
  const bredIso = nzDate(hub.bred_start);
  if (!bredIso) return null;
  const bred = startMillis(bredIso);
  const today = dayStart(now);
  const total = gestation(hub);
  let ds = nzDate(hub.due_start);
  let de = nzDate(hub.due_end);
  if (!ds && total > 0) ds = addDays(bredIso, total);
  if (!de) de = ds;
  if (!ds) {
    ds = addDays(bredIso, 1);
    de = ds;
  }
  const dueStart = startMillis(ds);
  const dueEnd = Math.max(dueStart, startMillis(de));
  const start = bred - BAND_LEAD_DAYS * DAY_MS;
  const last = Math.max(dueEnd, today);
  const end = dayStart(last) + (BAND_TAIL_DAYS + 1) * DAY_MS;
  const ultrasound: [number, number][] = [];
  if (breedingActive(hub)) {
    for (const window of ultrasoundWindows(female)) {
      ultrasound.push([startMillis(addDays(bredIso, window.from)), startMillis(addDays(bredIso, window.to))]);
    }
  }
  const eventDots: number[] = [];
  if (events) {
    for (const event of events) {
      if (event && event.startMillis > 0) eventDots.push(event.startMillis);
    }
  }
  const checkDots: number[] = [];
  if (checks) {
    for (const check of checks) {
      const at = check ? startMillis(check.checked_on) : 0;
      if (at > 0) checkDots.push(at);
    }
  }
  return {
    start,
    end,
    bred,
    dueStart,
    dueEnd,
    today,
    ultrasound,
    events: eventDots,
    checks: checkDots,
    bredLabel: "",
    dueLabel: "",
  };
}
