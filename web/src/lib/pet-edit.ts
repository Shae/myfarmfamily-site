import { birthdayMillis } from "./add-pet";

/**
 * Edit-pet column values the form already writes, plus the payload keys
 * pets_sync_core_columns copies back over those columns.
 *
 * App keys (PetPayload.encode @ 415d6522): kind, breed, sex, and weight are
 * strings (null becomes ""), birthday is birthday_millis (epoch millis).
 * Weight's unit is inside that string ("9 lb", WeightUnits.format). The
 * separate weight_unit pick lives in profile_fields, not a payload key.
 */
export type PetEditBefore = {
  payload?: unknown;
  kind?: string | null;
  breed?: string | null;
  sex?: string | null;
  birthday?: string | null;
  weight?: string | null;
};

export type PetEditInput = {
  name: string;
  kind?: string;
  breed?: string;
  sex?: string;
  birthday?: string;
  weight?: string;
  locationId?: string;
  areaId?: string;
};

export type PetEditUpdate = {
  name: string;
  kind: string | null;
  breed: string | null;
  sex: string | null;
  birthday: string | null;
  weight: string | null;
  location_id: string | null;
  area_id: string | null;
  payload?: Record<string, unknown>;
};

/** Shallow-merge changed core keys onto the current payload. Omit payload when nothing core changed. */
export function petEditWrite(before: PetEditBefore | null | undefined, input: PetEditInput): PetEditUpdate {
  const overlay: Record<string, unknown> = {};
  if (textChanged(before?.kind, input.kind)) overlay.kind = trimmed(input.kind);
  if (textChanged(before?.breed, input.breed)) overlay.breed = trimmed(input.breed);
  if (textChanged(before?.sex, input.sex)) overlay.sex = trimmed(input.sex);
  if (textChanged(before?.weight, input.weight)) overlay.weight = trimmed(input.weight);
  const born = birthdayChange(before?.birthday, input.birthday);
  if (born !== undefined) overlay.birthday_millis = born;
  const row: PetEditUpdate = {
    name: input.name.trim(),
    kind: storedText(input.kind),
    breed: storedText(input.breed),
    sex: storedText(input.sex),
    birthday: dateOnly(input.birthday) || null,
    weight: storedText(input.weight),
    location_id: input.locationId || null,
    area_id: input.areaId || null,
  };
  if (Object.keys(overlay).length === 0) return row;
  return { ...row, payload: { ...plainPayload(before?.payload), ...overlay } };
}

function plainPayload(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return { ...(value as Record<string, unknown>) };
  return {};
}

function trimmed(value: string | null | undefined): string {
  return (value ?? "").trim();
}

function storedText(value: string | null | undefined): string | null {
  return trimmed(value) || null;
}

function textChanged(before: string | null | undefined, after: string | null | undefined): boolean {
  return trimmed(before) !== trimmed(after);
}

/** Calendar day, or "" when the value is blank or not a date. */
function dateOnly(value: string | null | undefined): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed(value));
  return match?.[1] ?? "";
}

/** New birthday_millis, 0 when cleared, or undefined when the calendar day did not change. */
function birthdayChange(before: string | null | undefined, after: string | null | undefined): number | undefined {
  const prev = dateOnly(before);
  const next = dateOnly(after);
  if (next) {
    if (next === prev) return undefined;
    const millis = birthdayMillis(next);
    return millis > 0 ? millis : undefined;
  }
  if (!trimmed(after) && prev) return 0;
  return undefined;
}
