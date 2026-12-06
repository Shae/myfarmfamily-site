import assert from "node:assert/strict";
import test from "node:test";
import { petEditWrite, type PetEditBefore } from "./pet-edit";

/**
 * pets_sync_core_columns, live public function: payload wins over the columns
 * it knows. Empty strings become null. birthday_millis > 0 becomes that UTC date.
 */
function syncCore<T extends { payload?: Record<string, unknown> | null; kind?: string | null; breed?: string | null; sex?: string | null; birthday?: string | null; weight?: string | null }>(
  row: T,
): T {
  const payload = row.payload ?? {};
  const next = { ...row };
  if ("kind" in payload) next.kind = blankToNull(payload.kind);
  if ("breed" in payload) next.breed = blankToNull(payload.breed);
  if ("sex" in payload) next.sex = blankToNull(payload.sex);
  if ("weight" in payload) next.weight = blankToNull(payload.weight);
  if ("birthday_millis" in payload) {
    const millis = Number(payload.birthday_millis);
    next.birthday = Number.isFinite(millis) && millis > 0 ? utcDate(millis) : null;
  }
  return next;
}

function blankToNull(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value);
  return text === "" ? null : text;
}

function utcDate(millis: number): string {
  const date = new Date(millis);
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${date.getUTCFullYear()}-${month}-${day}`;
}

const born = Date.UTC(2020, 0, 15, 8, 30, 0);

const loaded: PetEditBefore = {
  kind: "individual",
  breed: "Nubian",
  sex: "female",
  birthday: "2020-01-15",
  weight: "9 lb",
  payload: {
    kind: "individual",
    breed: "Nubian",
    breed_id: "nubian",
    sex: "female",
    birthday_millis: born,
    weight: "9 lb",
    nickname: "Clover",
    notes: "shy",
    profile_fields: '{"weight_unit":{"v":"lb","t":1}}',
    went_to: { farm: "north" },
  },
};

test("kind, breed, sex, weight, and birthday survive the payload round-trip", () => {
  const update = petEditWrite(loaded, {
    name: "Clover",
    kind: "group",
    breed: "Alpine",
    sex: "male",
    birthday: "2024-03-02",
    weight: "12.5 lb",
    locationId: "place-1",
    areaId: "",
  });
  const payload = update.payload ?? {};
  const synced = syncCore({ ...loaded, ...update, payload });
  assert.equal(synced.kind, "group");
  assert.equal(synced.breed, "Alpine");
  assert.equal(synced.sex, "male");
  assert.equal(synced.weight, "12.5 lb");
  assert.equal(synced.birthday, "2024-03-02");
  assert.equal(payload.kind, "group");
  assert.equal(payload.breed, "Alpine");
  assert.equal(payload.sex, "male");
  assert.equal(payload.weight, "12.5 lb");
  assert.equal(payload.birthday_millis, Date.UTC(2024, 2, 2, 12, 0, 0));
  assert.equal(payload.nickname, "Clover");
  assert.equal(payload.notes, "shy");
  assert.equal(payload.breed_id, "nubian");
  assert.equal(payload.profile_fields, '{"weight_unit":{"v":"lb","t":1}}');
  assert.deepEqual(payload.went_to, { farm: "north" });
  assert.equal(update.location_id, "place-1");
  assert.equal(update.area_id, null);
});

test("a null payload still saves the edited fields", () => {
  const update = petEditWrite(
    { payload: null, kind: null, breed: null, sex: null, birthday: null, weight: null },
    { name: "Pip", kind: "individual", breed: "Mutt", sex: "unknown", birthday: "2021-06-01", weight: "4 oz" },
  );
  const payload = update.payload ?? {};
  const synced = syncCore({
    kind: update.kind,
    breed: update.breed,
    sex: update.sex,
    birthday: update.birthday,
    weight: update.weight,
    payload,
  });
  assert.equal(synced.kind, "individual");
  assert.equal(synced.breed, "Mutt");
  assert.equal(synced.sex, "unknown");
  assert.equal(synced.weight, "4 oz");
  assert.equal(synced.birthday, "2021-06-01");
  assert.equal(payload.birthday_millis, Date.UTC(2021, 5, 1, 12, 0, 0));
  assert.equal(update.name, "Pip");
});

test("unrelated payload keys stay, and a name-only save leaves a null payload null", () => {
  const sexOnly = petEditWrite(loaded, {
    name: "Clover",
    kind: "individual",
    breed: "Nubian",
    sex: "unknown",
    birthday: "2020-01-15",
    weight: "9 lb",
  });
  const payload = sexOnly.payload ?? {};
  assert.equal(payload.sex, "unknown");
  assert.equal(payload.kind, "individual");
  assert.equal(payload.birthday_millis, born);
  assert.equal(payload.nickname, "Clover");
  assert.equal("weight" in payload, true);
  const renamed = petEditWrite(
    { payload: null, kind: "individual", breed: null, sex: null, birthday: null, weight: null },
    { name: "Renamed", kind: "individual", breed: "", sex: "", birthday: "", weight: "" },
  );
  assert.equal("payload" in renamed, false);
  assert.equal(renamed.name, "Renamed");
  assert.equal(renamed.kind, "individual");
});

test("clearing weight and birthday writes the app's empty values and the trigger nulls the columns", () => {
  const update = petEditWrite(loaded, {
    name: "Clover",
    kind: "individual",
    breed: "Nubian",
    sex: "female",
    birthday: "",
    weight: " ",
  });
  const payload = update.payload ?? {};
  const synced = syncCore({ ...loaded, ...update, payload });
  assert.equal(payload.weight, "");
  assert.equal(payload.birthday_millis, 0);
  assert.equal(payload.breed, "Nubian");
  assert.equal(synced.weight, null);
  assert.equal(synced.birthday, null);
  assert.equal(synced.breed, "Nubian");
  assert.equal(synced.kind, "individual");
});
