import { addDays, nzDate } from "./breeding-dates";
import { readPreview } from "./preview";
import { loadSessionUserId } from "./queries";
import { readDb } from "./supabase";

export type Bag = { rows: Record<string, unknown>[]; error: string };

function bag(rows: Record<string, unknown>[], error = ""): Bag {
  return { rows, error };
}

export const PET_LOG_READING_COLUMNS =
  "id,pet_id,user_id,kind,body,happened_at,created_at,deleted_at,data";

export const CALENDAR_EVENT_COLUMNS =
  "id,user_id,summary,description,location,event_type,icon,color,all_day,starts_at,ends_at,time_zone,rrule,reminders,source,external_id,created_at,updated_at,deleted_at";

export const CALENDAR_EVENT_LINK_COLUMNS = "id,event_id,entity_type,entity_id,entity_key,created_at";

/** Care logs of kind temperature / progesterone for this pet since 3 days before the bred date. */
export async function loadBreedingReadings(petId: string, bredStart: string): Promise<Bag> {
  if (!petId) return bag([]);
  const since = addDays(nzDate(bredStart) || bredStart, -3);
  if (readPreview()) {
    return bag([
      {
        id: "r1",
        pet_id: petId,
        kind: "temperature",
        body: "Temperature: 101.5 °F",
        happened_at: `${since || "2025-09-10"}T12:00:00`,
        deleted_at: null,
      },
    ]);
  }
  let query = readDb()
    .from("pet_logs")
    .select(PET_LOG_READING_COLUMNS)
    .eq("pet_id", petId)
    .in("kind", ["temperature", "progesterone"])
    .is("deleted_at", null);
  if (since) query = query.gte("happened_at", `${since}T00:00:00`);
  const { data, error } = await query.order("happened_at", { ascending: true }).limit(200);
  if (error) return bag([], error.message || "Couldn't load readings.");
  return bag(Array.isArray(data) ? (data as unknown as Record<string, unknown>[]) : []);
}

/** Calendar events linked to this breeding. */
export async function loadBreedingEvents(breedingId: string): Promise<Bag> {
  if (!breedingId) return bag([]);
  if (readPreview()) {
    return bag([
      {
        id: "e1",
        summary: "Ultrasound: Daisy",
        all_day: true,
        starts_at: "2025-12-01T00:00:00",
        icon: "calendar",
        deleted_at: null,
      },
    ]);
  }
  const me = await loadSessionUserId();
  if (!me) return bag([], "Sign in to see appointments.");
  const { data: links, error: linkError } = await readDb()
    .from("calendar_event_links")
    .select(CALENDAR_EVENT_LINK_COLUMNS)
    .eq("entity_type", "breeding")
    .eq("entity_id", breedingId)
    .limit(200);
  if (linkError) return bag([], linkError.message || "Couldn't load appointments.");
  const ids = Array.from(
    new Set((links ?? []).map((row) => String((row as { event_id?: string }).event_id ?? "")).filter(Boolean)),
  );
  if (ids.length === 0) return bag([]);
  const { data, error } = await readDb()
    .from("calendar_events")
    .select(CALENDAR_EVENT_COLUMNS)
    .eq("user_id", me)
    .in("id", ids)
    .is("deleted_at", null)
    .order("starts_at", { ascending: true })
    .limit(200);
  if (error) return bag([], error.message || "Couldn't load appointments.");
  return bag(Array.isArray(data) ? (data as unknown as Record<string, unknown>[]) : []);
}

export function eventStartMillis(row: Record<string, unknown>): number {
  const raw = String(row.starts_at ?? "");
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function eventIsAllDay(row: Record<string, unknown>): boolean {
  return Boolean(row.all_day);
}
