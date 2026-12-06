import assert from "node:assert/strict";
import test from "node:test";
import { birthdayMillis } from "./add-pet";
import { canEditPet, draftFromPet, formatWeight, petFormWrite, placeFields, resolveTemplate, toKg, type PetFormDraft, type PetFormSource, type PetTemplate } from "./pet-form";

const born = "2020-01-15";

function source(): PetFormSource {
  return {
    name: "Clover",
    kind: "individual",
    breed: "Nubian",
    sex: "female",
    birthday: born,
    weight: "9 lb",
    location_id: "place-1",
    area_id: "area-1",
    animal_type_id: "goat",
    animal_group: "mammal",
    head_count: 1,
    type: "Goat",
    common_name: "Goat",
    payload: {
      kind: "individual",
      breed: "Nubian",
      breed_id: "nubian",
      animal_breed_id: "nubian",
      animal_type_id: "goat",
      species_id: "goat",
      type: "Goat",
      common_name: "Goat",
      animal_group: "mammal",
      sex: "female",
      nickname: "Clo",
      notes: "shy",
      birthday_millis: birthdayMillis(born),
      weight: "9 lb",
      can_reproduce: "yes",
      went_to: { farm: "north" },
      profile_fields: JSON.stringify({ weight_unit: { v: "lb", t: 1 } }),
    },
    profile_fields: { weight_unit: { v: "lb", t: 1 } },
  };
}

function draft(over: Partial<PetFormDraft> = {}): PetFormDraft {
  return { ...draftFromPet(source()), ...over };
}

test("changed core fields merge into payload and keep unrelated keys", () => {
  const plan = petFormWrite(source(), draft({ name: "Clover", breedLabel: "Alpine", breedId: "alpine", sex: "male", birthday: "2024-03-02", weightNumber: "12.5", weightUnit: "lb" }), Date.UTC(2026, 11, 6));
  assert.equal(plan.error, null);
  const payload = (plan.update?.payload ?? {}) as Record<string, unknown>;
  assert.equal(payload.breed, "Alpine");
  assert.equal(payload.breed_id, "alpine");
  assert.equal(payload.animal_breed_id, "alpine");
  assert.equal(payload.sex, "male");
  assert.equal(payload.birthday_millis, birthdayMillis("2024-03-02"));
  assert.equal(payload.weight, "12.5 lb");
  assert.equal(payload.nickname, "Clo");
  assert.equal(payload.notes, "shy");
  assert.deepEqual(payload.went_to, { farm: "north" });
  assert.equal("origin_millis" in payload, false);
  assert.equal(plan.update?.animal_breed_id, "alpine");
  assert.equal(plan.update?.breed, "Alpine");
  assert.equal(plan.update?.birthday, "2024-03-02");
  assert.equal(plan.update?.area_id, "area-1");
});

test("kg weight_unit is a set_pet_profile_fields envelope, including the bound kg number", () => {
  const plan = petFormWrite(
    source(),
    draft({ weightNumber: "4", weightUnit: "kg" }),
    Date.UTC(2026, 11, 6, 12),
    { weightFieldId: "weight" },
  );
  assert.equal(plan.update?.weight, "4 kg");
  const payload = (plan.update?.payload ?? {}) as Record<string, unknown>;
  assert.equal(payload.weight, "4 kg");
  const fields = plan.profileRpc?.p_fields ?? {};
  assert.equal(fields.weight_unit.v, "kg");
  assert.equal(fields.weight_unit.t, Date.UTC(2026, 11, 6, 12));
  assert.equal(fields.weight.v, toKg(4, "kg"));
  assert.equal(plan.profileRpc?.p_template_version, undefined);
  assert.equal(formatWeight(10, "kg"), "10 kg");
});

test("a group birthday writes origin_millis and head count uses pet_set_head_count args", () => {
  const row = source();
  row.kind = "group";
  row.head_count = 4;
  (row.payload as Record<string, unknown>).kind = "group";
  (row.payload as Record<string, unknown>).head_count = 4;
  (row.payload as Record<string, unknown>).count_female = 1;
  (row.payload as Record<string, unknown>).count_male = 1;
  const plan = petFormWrite(row, draftFromPet(row), Date.UTC(2026, 11, 6));
  assert.equal(plan.changeCount, 0);
  const next = petFormWrite(
    row,
    { ...draftFromPet(row), birthday: "2024-03-02", headCount: 6, female: 2, male: 1 },
    Date.UTC(2026, 11, 6),
  );
  const payload = (next.update?.payload ?? {}) as Record<string, unknown>;
  assert.equal(payload.birthday_millis, birthdayMillis("2024-03-02"));
  assert.equal(payload.origin_millis, birthdayMillis("2024-03-02"));
  assert.equal(next.headRpc?.p_head_count, 6);
  assert.equal(next.headRpc?.p_female, 2);
  assert.equal(next.headRpc?.p_male, 1);
  assert.equal(next.headRpc?.p_unknown, 3);
  assert.equal(payload.head_count, 6);
  assert.equal(payload.count_unknown, 3);
});

test("name and nickname clip at 60, and a blank name is refused", () => {
  const long = "n".repeat(80);
  const plan = petFormWrite(source(), draft({ name: long, nickname: long }), Date.UTC(2026, 11, 6));
  assert.equal(plan.update?.name, "n".repeat(60));
  assert.equal((plan.update?.payload as Record<string, unknown>).nickname, "n".repeat(60));
  const blank = petFormWrite(source(), draft({ name: "   " }), Date.UTC(2026, 11, 6));
  assert.equal(blank.error, "Name is required.");
  assert.equal(blank.update, null);
});

test("an unchanged form does not write, and a future birthday is refused", () => {
  const same = petFormWrite(source(), draft(), Date.UTC(2026, 11, 6));
  assert.equal(same.changeCount, 0);
  assert.equal(same.update, null);
  assert.equal(same.profileRpc, null);
  assert.equal(same.headRpc, null);
  const future = petFormWrite(source(), draft({ birthday: "2027-01-01" }), Date.UTC(2026, 11, 6));
  assert.equal(future.error, "That date can't be in the future.");
});

test("a group acquired date overwrites origin_millis, and an individual birthday does not", () => {
  const row = source();
  row.kind = "group";
  (row.payload as Record<string, unknown>).kind = "group";
  const next = draftFromPet(row);
  next.profile = { ...next.profile, acquired_date: "2021-06-01" };
  const plan = petFormWrite(row, next, Date.UTC(2026, 11, 6));
  const payload = (plan.update?.payload ?? {}) as Record<string, unknown>;
  assert.equal(payload.origin_millis, birthdayMillis("2021-06-01"));
  const person = petFormWrite(source(), draft({ birthday: "2024-03-02" }), Date.UTC(2026, 11, 6));
  assert.equal("origin_millis" in ((person.update?.payload ?? {}) as Record<string, unknown>), false);
});

test("editors can open the form and viewers cannot", () => {
  assert.equal(canEditPet({ userId: "a", ownerUserId: "a" }), true);
  assert.equal(canEditPet({ userId: "b", ownerUserId: "a", role: "editor" }), true);
  assert.equal(canEditPet({ userId: "b", ownerUserId: "a", role: "viewer" }), false);
  assert.equal(canEditPet({ userId: "b", ownerUserId: "a", role: "editor", preset: "viewer" }), false);
  assert.equal(canEditPet({ userId: "a", ownerUserId: "a", frozen: true }), false);
  assert.equal(canEditPet({ userId: "b", ownerUserId: "a" }), false);
});

test("the kind tab is the resolved template, not a made-up field list", () => {
  const goat: PetTemplate = {
    id: "goat",
    title: "Goat",
    version: 3,
    priority: 2,
    scope: "pet",
    covers: { typeIds: ["goat"], speciesIds: [], kinds: [], groupKeys: ["mammal"] },
    sections: [{ id: "kind", title: "Goat", fields: [{ id: "udder", label: "Udder", type: "text" }] }],
  };
  const generic: PetTemplate = {
    id: "generic",
    title: "Animal",
    version: 1,
    priority: 0,
    scope: "pet",
    covers: { typeIds: [], speciesIds: [], kinds: [], groupKeys: [] },
    sections: [{ id: "kind", title: "Animal", fields: [{ id: "notes_extra", label: "Extra", type: "text" }] }],
  };
  const resolved = resolveTemplate([generic, goat], draft());
  assert.equal(resolved?.id, "goat");
  assert.equal(resolved?.version, 3);
  const placed = placeFields(resolved, draft(), true);
  assert.equal(placed.find((field) => field.id === "udder")?.tab, "kind");
  assert.equal(placed.find((field) => field.id === "purpose")?.tab, "basics");
  assert.equal(placed.find((field) => field.id === "ear_tag")?.tab, "identity");
  assert.equal(placed.some((field) => field.id === "invented"), false);
});
