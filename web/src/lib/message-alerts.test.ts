import assert from "node:assert/strict";
import test from "node:test";
import { countMessageAlerts, type MessageAlertRow } from "./message-alerts";

const ME = "00000000-0000-4000-8000-000000000001";

test("inbox counts follow AlertBuild: unread, open offers, and support", () => {
  const rows: MessageAlertRow[] = [
    { kind: "note", recipient_id: ME, read_at: null },
    { kind: "announcement", recipient_id: null, read_at: null },
    { kind: "note", recipient_id: "someone-else", read_at: null },
    { kind: "pet_transfer", recipient_id: ME, read_at: null, payload: { status: "pending" } },
    { kind: "pet_transfer_receipt", recipient_id: ME, read_at: null, payload: { status: "pending" } },
    { kind: "pet_transfer_update", recipient_id: ME, read_at: null },
    { kind: "pet_transfer", recipient_id: ME, read_at: null, payload: { status: "accepted" } },
    { kind: "token_gift", recipient_id: ME, read_at: null, payload: { status: "open" } },
    { kind: "gift_accepted", recipient_id: ME, read_at: null, payload: { status: "accepted" } },
    { kind: "location_share_invite", recipient_id: ME, read_at: "2026-01-01", payload: { status: "accepted" } },
    { kind: "seat_invite", recipient_id: ME, read_at: null, payload: { status: "" } },
    { kind: "ticket_reply", recipient_id: ME, read_at: null },
    { kind: "ticket_reply", recipient_id: ME, read_at: "2026-01-02" },
    { kind: "note", recipient_id: ME, read_at: null, archived_at: "2026-01-01" },
    { kind: "note", recipient_id: ME, read_at: null, handled_at: "2026-01-01" },
    { kind: "note", recipient_id: ME, read_at: null, deleted_at: "2026-01-01" },
  ];
  const counts = countMessageAlerts(rows, ME);
  assert.equal(counts.unread, 1);
  assert.equal(counts.transfers, 1);
  assert.equal(counts.gifts, 1);
  assert.equal(counts.invites, 1);
  assert.equal(counts.support, 1);
  assert.deepEqual(countMessageAlerts(rows, null), { unread: 0, transfers: 0, gifts: 0, invites: 0, support: 0 });
});
