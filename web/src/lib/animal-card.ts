import { clockLabel } from "./format";
import { todayRings, type RingPlan } from "./today-board";
import type { CarePlanRow, PetRow } from "./types";

export type CardLog = {
  petId: string | null;
  planId: string | null;
  at: string;
  action: string;
};

export type Carer = { id: string; name: string };

/** One animal row, the same facts the phone list keeps on each cell. */
export type AnimalCardModel = {
  id: string;
  name: string;
  species: string;
  place: string;
  deceased: boolean;
  epet: boolean;
  photoPath: string | null;
  dialDone: number;
  dialTotal: number;
  nextCare: string;
  carers: Carer[];
  /** Today's care kinds, the icons on the animal list row. TodayMark in the app. */
  marks: string[];
};

export function animalCards(input: {
  pets: PetRow[];
  plans: CarePlanRow[];
  logs: CardLog[];
  places: { id: string; name: string }[];
  carers: Carer[];
  now: Date;
  timeZone: string;
}): AnimalCardModel[] {
  const names = new Map(input.carers.map((person) => [person.id, person.name]));
  const placeName = new Map(input.places.map((place) => [place.id, place.name]));
  return input.pets.map((pet) => {
    const mine = input.plans.filter((plan) => plan.pet_id === pet.id);
    const rings = todayRings(
      mine.map((plan) => toRing(plan, !pet.archived && !pet.deceased)),
      input.logs
        .filter((log) => log.planId)
        .map((log) => ({
          planId: log.planId || "",
          at: new Date(log.at),
          action: log.action,
        })),
      input.now,
      input.timeZone,
    );
    const dialDone = rings.care.done + rings.meds.done;
    const dialTotal = rings.care.total + rings.meds.total;
    const carers = carersFor(mine, names);
    return {
      id: pet.id,
      name: pet.name,
      species: speciesLine(pet),
      place: pet.location_id ? placeName.get(pet.location_id) || "" : "",
      deceased: Boolean(pet.deceased),
      epet: Boolean(pet.is_epet),
      photoPath: pet.photo_thumb_path,
      dialDone,
      dialTotal,
      nextCare: nextCare(mine, dialTotal),
      carers,
      marks: dialTotal > 0 ? todayMarks(mine) : [],
    };
  });
}

/** AnimalAdapter shows the place, or the group count plus type when the row is a group. */
export function animalListLine(card: Pick<AnimalCardModel, "species" | "place">): string {
  if (card.species.includes("head")) return [card.species, card.place].filter(Boolean).join(" · ");
  return card.place || card.species;
}

function todayMarks(plans: CarePlanRow[]): string[] {
  const kinds: string[] = [];
  for (const plan of plans) {
    const kind = plan.kind.trim().toLowerCase();
    if (!kind || kind === "harvest" || kinds.includes(kind)) continue;
    kinds.push(kind);
    if (kinds.length >= 6) break;
  }
  return kinds;
}

function speciesLine(pet: PetRow): string {
  const kind = (pet.common_name || pet.kind || pet.type || "").trim();
  const breed = (pet.breed || "").trim();
  const parts = [breed, kind].filter((part, index, all) => part && all.indexOf(part) === index);
  if (pet.head_count && pet.head_count > 1) parts.push(`${pet.head_count} head`);
  return parts.join(" · ") || "Animal";
}

function nextCare(plans: CarePlanRow[], dialTotal: number): string {
  const open = plans.filter((plan) => plan.kind.trim().toLowerCase() !== "harvest");
  const timed = open
    .filter((plan) => plan.hour != null && plan.hour >= 0)
    .sort((a, b) => (a.hour ?? 0) - (b.hour ?? 0) || (a.minute ?? 0) - (b.minute ?? 0));
  const pick = timed[0] ?? open[0];
  if (!pick || (dialTotal === 0 && timed.length === 0)) return "No care scheduled today";
  const title = pick.title || pick.kind || "Care";
  const when = clockLabel(pick.hour, pick.minute);
  return when === "Any time" ? title : `${title} · ${when}`;
}

function carersFor(plans: CarePlanRow[], names: Map<string, string>): Carer[] {
  const out: Carer[] = [];
  const seen = new Set<string>();
  for (const plan of plans) {
    const id = (plan.assignee_id ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name: names.get(id) || "Caregiver" });
    if (out.length >= 4) break;
  }
  return out;
}

function toRing(plan: CarePlanRow, petActive: boolean): RingPlan {
  const seed = plan.first_due || plan.window_start || plan.created_at;
  return {
    id: plan.id,
    kind: plan.kind,
    hour: plan.hour,
    repeat: plan.repeat || "daily",
    interval: plan.repeat_interval || 1,
    weekdays: plan.weekdays || 0,
    until: plan.until_at ? new Date(plan.until_at) : null,
    start: new Date(seed),
    timesPerPeriod: plan.times_per_period || 1,
    petActive,
    ifMissed: plan.if_missed === "skip" ? "skip" : "still",
  };
}
