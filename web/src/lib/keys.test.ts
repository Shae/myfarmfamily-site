import assert from "node:assert/strict";
import test from "node:test";
import { keyFillBody, keyFillProblem, parseKeyBoard, seatMessage, type KeyFill } from "./keys";

const PET = "11111111-1111-4111-8111-111111111111";
const PLACE = "22222222-2222-4222-8222-222222222222";

function fill(patch: Partial<KeyFill> = {}): KeyFill {
  return {
    kind: "family",
    email: "sam@example.com",
    contactId: "",
    child: false,
    scope: "pets",
    petIds: [],
    locationId: "",
    openEnded: true,
    endAt: "",
    ...patch,
  };
}

test("a Family key stops after preset and scopes", () => {
  const body = keyFillBody(fill());
  assert.equal(body.p_kind, "family");
  assert.equal(body.p_email, "sam@example.com");
  assert.equal(body.p_preset, "family");
  assert.equal(body.p_scope_mode, undefined);
  assert.equal(body.p_pet_ids, undefined);
  const scopes = body.p_scopes as Record<string, unknown>;
  assert.equal(scopes.edit, true);
  assert.equal(scopes["notes.view"], "all");
  assert.equal(scopes.history_days, null);
});

test("a child Family key uses the child preset", () => {
  const body = keyFillBody(fill({ child: true }));
  assert.equal(body.p_preset, "child");
  const scopes = body.p_scopes as Record<string, unknown>;
  assert.equal(scopes.edit, false);
  assert.equal(scopes["care_log.write"], true);
  assert.equal(scopes["notes.view"], "none");
});

test("a contact wins over a typed email", () => {
  const body = keyFillBody(fill({ contactId: PET, email: "sam@example.com" }));
  assert.equal(body.p_contact_id, PET);
  assert.equal(body.p_email, undefined);
});

test("a General key covers animals and starts open-ended", () => {
  const body = keyFillBody(fill({ kind: "general", petIds: [PET, "local"], openEnded: true }));
  assert.equal(body.p_preset, "general");
  assert.equal(body.p_scope_mode, "pets");
  assert.deepEqual(body.p_pet_ids, [PET]);
  assert.equal(body.p_open_ended, true);
  assert.equal(body.p_end_at, null);
  const scopes = body.p_scopes as Record<string, unknown>;
  assert.equal(scopes["care_log.write"], true);
  assert.equal(scopes.history_days, 30);
  assert.equal(scopes["gallery.view"], false);
});

test("a General key can cover one Place", () => {
  assert.equal(keyFillProblem(fill({ kind: "general", scope: "location", locationId: "" })), "location_required");
  const body = keyFillBody(fill({ kind: "general", scope: "location", locationId: PLACE, openEnded: false, endAt: "2026-12-31" }));
  assert.equal(body.p_scope_mode, "location");
  assert.equal(body.p_location_id, PLACE);
  assert.equal(body.p_end_at, "2026-12-31T23:59:59.000Z");
});

test("a General key needs an animal", () => {
  assert.equal(keyFillProblem(fill({ kind: "general" })), "pets_required");
  assert.equal(keyFillProblem(fill()), "");
});

test("seats_owner_list counts ready Family and General keys", () => {
  const board = parseKeyBoard({
    plan: "family",
    household_state: "active",
    counts: { family: { fillable: 2 }, general: { fillable: 1 } },
    kinds: {
      family: [
        { seat_id: "a", kind: "family", state: "empty", fillable: true },
        {
          seat_id: "b",
          kind: "family",
          state: "active",
          fillable: false,
          contract: { contract_id: "c1", preset: "family", holder: { display_name: "Sam" } },
        },
      ],
      general: [{ seat_id: "g", kind: "general", state: "pending", fillable: false, contract: { id: "c2", holder: { email: "a@b.co" } } }],
      vet: [{ seat_id: "v", kind: "vet", state: "active" }],
    },
  });
  assert.equal(board.familyReady, 2);
  assert.equal(board.generalReady, 1);
  assert.equal(board.seats.length, 2);
  assert.equal(board.seats[0].holder, "Sam");
  assert.equal(board.seats[1].holder, "a@b.co");
});

test("seat errors use the named code", () => {
  assert.equal(seatMessage({ message: "no_empty_seat", details: "requested_kind=family" }, "no"), "No empty key of that kind. Extra keys are bought in the My Farm Family app on a phone.");
  assert.match(seatMessage({ message: "something else" }, "Couldn't create that key."), /Couldn't create/);
});
