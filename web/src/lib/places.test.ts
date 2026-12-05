import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { areaDepth, areaIcon, areaRow, canParent, emptyPlace, kindTitle, locationRow, movePetsArgs, parsePlacePeople } from "./place-records";
import { archivePlace, deletePlace, moveAreaPets, saveAreaRecord, savePlaceDraft } from "./writes";

test("a Place upsert carries the location fields CloudLocations writes", () => {
  const draft = emptyPlace("Home");
  draft.legalName = "Rivers Homestead";
  draft.kind = "farm";
  draft.address1 = "12 Orchard Lane";
  draft.city = "Hudson";
  draft.hours = "Daylight";
  draft.holidays = "Closed Thanksgiving";
  draft.phone = "518-555-0148";
  draft.email = "home@example.com";
  draft.timezone = "America/New_York";
  draft.gateNotes = "Latch the gate.";
  draft.writeup = "The home place.";
  const row = locationRow(draft, "user-1", "place-1", "2026-12-05T00:00:00Z");
  assert.equal(row.name, "Home");
  assert.equal(row.legal_name, "Rivers Homestead");
  assert.equal(row.kind, "farm");
  assert.equal(row.user_id, "user-1");
  assert.equal(row.timezone, "America/New_York");
  assert.equal(row.gate_notes, "Latch the gate.");
  assert.equal(row.editorial_summary, "The home place.");
  assert.deepEqual(row.opening_hours, { weekly: "Daylight", holidays: "Closed Thanksgiving" });
  assert.deepEqual(row.phones, ["518-555-0148"]);
  assert.equal(row.archived_at, null);
});

test("an Area upsert keeps type and icon, and a greenhouse is not a barn", () => {
  const row = areaRow({
    id: "area-1",
    userId: "user-1",
    locationId: "place-1",
    typeId: "area_greenhouse",
    name: "Glass house",
    icon: "",
    parentId: null,
    now: "2026-12-05T00:00:00Z",
  });
  assert.equal(row.type_id, "area_greenhouse");
  assert.equal(row.icon, null);
  assert.equal(areaIcon("area_greenhouse", ""), "garden_greenhouse");
  assert.equal(areaIcon("area_barn", "ic_act_barn"), "barn");
  assert.equal(areaIcon("area_stall", "ic_area_stable"), "stall");
  assert.equal(areaIcon("area_unknown", ""), "barn");
  assert.equal(areaIcon("pasture", ""), "location");
});

test("areas stop at four levels", () => {
  const parents: Record<string, string | null> = { a: null, b: "a", c: "b", d: "c" };
  assert.equal(areaDepth("d", (id) => parents[id] ?? null), 3);
  assert.equal(canParent(2), true);
  assert.equal(canParent(3), false);
});

test("moving pets uses area_move_pets", () => {
  assert.deepEqual(movePetsArgs(["pet-1"], "area-1"), { p_pet_ids: ["pet-1"], p_area_id: "area-1" });
  assert.equal(kindTitle("sitter"), "Pet Sitter");
  assert.equal(kindTitle("vet"), "Vet/Specialist");
  const people = parsePlacePeople({
    owner: { user_id: "jamie", display_name: "Jamie Rivers", is_you: true },
    people: [{ user_id: "sam", display_name: "Sam", kind: "sitter", scope_mode: "location" }],
  });
  assert.equal(people[0]?.role, "Owner");
  assert.equal(people[1]?.role, "Pet Sitter · This Place");
  assert.deepEqual(parsePlacePeople({ available: false, people: [{ kind: "sitter" }] }), []);
});

test("place and area writes call the app's table and rpc, not a name-only insert", async () => {
  const calls: { op: string; table?: string; row?: unknown; args?: unknown }[] = [];
  const writer = {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) },
    from(table: string) {
      return {
        upsert(row: unknown) {
          calls.push({ op: "upsert", table, row });
          return Promise.resolve({ error: null });
        },
        update(row: unknown) {
          return {
            eq() {
              calls.push({ op: "update", table, row });
              return Promise.resolve({ error: null });
            },
          };
        },
        delete() {
          return {
            eq() {
              calls.push({ op: "delete", table });
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
    rpc(name: string, args: unknown) {
      calls.push({ op: name, args });
      return Promise.resolve({ error: null });
    },
  };
  const draft = emptyPlace("North barn");
  draft.legalName = "North Barn LLC";
  const saved = await savePlaceDraft(draft, writer);
  assert.equal(saved.ok, true);
  const upsert = calls.find((call) => call.op === "upsert" && call.table === "locations");
  assert.equal((upsert?.row as { legal_name?: string }).legal_name, "North Barn LLC");
  assert.equal(await deletePlace("place-1", writer).then((result) => result.ok), true);
  assert.equal(calls.some((call) => call.op === "delete" && call.table === "locations"), true);
  assert.equal(await archivePlace("place-1", writer).then((result) => result.ok), true);
  const area = await saveAreaRecord({ locationId: "place-1", name: "Glass house", typeId: "greenhouse", icon: "garden_greenhouse" }, writer);
  assert.equal(area.ok, true);
  const areaWrite = calls.find((call) => call.op === "upsert" && call.table === "areas");
  assert.equal((areaWrite?.row as { type_id?: string }).type_id, "greenhouse");
  const moved = await moveAreaPets(["pet-1"], "area-1", writer);
  assert.equal(moved.ok, true);
  assert.deepEqual(calls.find((call) => call.op === "area_move_pets")?.args, { p_pet_ids: ["pet-1"], p_area_id: "area-1" });
});

test("places and the garden calendar do not use hex colors", () => {
  const files = [
    "src/components/PlacesView.tsx",
    "src/components/GardenCalendar.tsx",
    "src/lib/place-records.ts",
  ];
  for (const file of files) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(source), false, file);
  }
});
