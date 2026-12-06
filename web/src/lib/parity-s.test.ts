import assert from "node:assert/strict";
import test from "node:test";
import { collectAlerts, visibleAlerts } from "./alert-build";
import { ALERT_KINDS, normalizeAlertKinds, readAlertPrefs, writeAlertPrefs } from "./device-settings";
import { saleRefundArgs } from "./money";
import { mapShapeUnchanged } from "./property-map";
import {
  ACCESS_HISTORY_EMPTY,
  EVENT_LOCATION_PLACEHOLDER,
  EVENT_TYPE_ADD,
  MONEY_MARK_UNPAID,
  MONEY_PAID_AMOUNT,
  MONEY_REFUND_REASON,
  PAST_EVENTS,
  SETTINGS_ALERTS_HELP,
  SETTINGS_BLOCKED_EMPTY,
  SETTINGS_LOG_MANY_CONFIRM_HELP,
  SETTINGS_REMINDERS_HELP,
  SETTINGS_TEXT_SIZE_HELP,
  SETTINGS_USE_LOCATION_HELP,
  SHOP_REMOVE,
  TRASH_GRACE_HELP,
  TRASH_GRACE_LABEL,
  shopRemoveQuestion,
} from "./settings-copy";
import { REFUND_ONE_ITEM, REFUND_WHOLE } from "./delete-copy";
import { defaultTransferRecords, transferCreateArgs } from "./transfer-flow";

const shape = {
  kind: "property",
  name: "Barn lot",
  color: "#336633",
  locked: false,
  areaId: "area-1",
  points: [
    { x: 0.1, y: 0.2 },
    { x: 0.4, y: 0.2 },
  ],
};

test("alert settings stay on mff.alerts and filter by kind", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  const previous = (globalThis as { localStorage?: unknown }).localStorage;
  Object.assign(globalThis, { localStorage: storage });
  try {
    writeAlertPrefs({ kinds: ["unread", "transfer"], soonDays: 2 });
    assert.equal(store.has("mff.alerts"), true);
    assert.equal(store.has("mff-alert-settings"), false);
    const saved = JSON.parse(store.get("mff.alerts") ?? "{}") as { kinds: string[] };
    assert.deepEqual(saved.kinds, ["unread", "transfer"]);
    assert.deepEqual(readAlertPrefs().kinds, ["unread", "transfer"]);
  } finally {
    Object.assign(globalThis, { localStorage: previous });
  }

  const lines = collectAlerts({
    overdue: [{ text: "Clover's hay is overdue", count: 1, icon: "feed", kind: "care_overdue" }],
    accessEnding: 0,
    unread: 2,
    transfers: 1,
    gifts: 1,
    invites: 1,
    support: 1,
    storagePct: 99,
    outOfSlots: false,
    planEndsDays: null,
    breedingDue: 1,
    harvestDue: 0,
    seedLow: 0,
  });
  const shown = visibleAlerts(lines, ["unread", "gift_invite"]);
  assert.deepEqual(
    shown.map((line) => line.kind),
    ["unread", "gift_invite", "gift_invite"],
  );
  assert.equal(shown.some((line) => line.kind === "transfer"), false);
  assert.equal(shown.some((line) => line.kind === "storage_full"), false);
});

test("legacy alert ids migrate without turning the rest off", () => {
  const kinds = normalizeAlertKinds(["unread", "transfers", "gifts", "support"]);
  assert.equal(kinds.includes("transfer"), true);
  assert.equal(kinds.includes("gift_invite"), true);
  assert.equal(kinds.includes("support_reply"), true);
  assert.equal(kinds.includes("care_overdue"), true);
  assert.deepEqual(normalizeAlertKinds([]), []);
  assert.equal(ALERT_KINDS.includes("slots_plan"), true);
});

test("rehome to a linked contact sends both ids and clears email", () => {
  const args = transferCreateArgs({
    petIds: ["pet-1"],
    records: defaultTransferRecords(),
    cover: false,
    method: "account",
    email: "ada@example.com",
    message: "",
    locationId: "",
    cost: { kind: "paid" },
    personName: "Ada",
    contactId: "contact-9",
    recipientUserId: "user-9",
  });
  assert.equal(args.p_method, "account");
  assert.equal(args.p_recipient_user_id, "user-9");
  assert.equal(args.p_contact_id, "contact-9");
  assert.equal(args.p_email, null);
});

test("rehome without a linked sign-in falls back to email", () => {
  const args = transferCreateArgs({
    petIds: ["pet-1"],
    records: defaultTransferRecords(),
    cover: false,
    method: "account",
    email: "ada@example.com",
    message: "",
    locationId: "",
    cost: { kind: "paid" },
    contactId: "contact-9",
  });
  assert.equal(args.p_method, "email");
  assert.equal(args.p_recipient_user_id, null);
  assert.equal(args.p_contact_id, "contact-9");
  assert.equal(args.p_email, "ada@example.com");
});

test("a map click that does not move the shape skips the save", () => {
  assert.equal(mapShapeUnchanged(shape, { ...shape, points: shape.points.map((point) => ({ ...point })) }), true);
  assert.equal(mapShapeUnchanged(shape, { ...shape, points: [{ x: 0.2, y: 0.2 }, shape.points[1]] }), false);
  assert.equal(mapShapeUnchanged(shape, { ...shape, name: "Other" }), false);
});

test("refund scope label is the app's one-item string and a blank line is the whole sale", () => {
  assert.equal(REFUND_ONE_ITEM, "One item");
  assert.equal(REFUND_WHOLE, "Whole sale");
  assert.equal(saleRefundArgs("sale-1", 250, "", "spoiled", "").p_line_id, null);
  assert.equal(saleRefundArgs("sale-1", 250, "", "spoiled", "line-2").p_line_id, "line-2");
  assert.equal(MONEY_REFUND_REASON, "Reason");
  assert.equal(MONEY_PAID_AMOUNT, "Amount paid");
  assert.equal(MONEY_MARK_UNPAID, "Mark unpaid");
});

test("settings and shopping copy match the app strings", () => {
  assert.equal(SETTINGS_BLOCKED_EMPTY, "You have not blocked anyone.");
  assert.equal(TRASH_GRACE_LABEL, "Pending removal grace (days)");
  assert.match(TRASH_GRACE_HELP, /Default 7/);
  assert.match(SETTINGS_REMINDERS_HELP, /8:00/);
  assert.match(SETTINGS_USE_LOCATION_HELP, /Never required/);
  assert.match(SETTINGS_TEXT_SIZE_HELP, /every word/);
  assert.match(SETTINGS_ALERTS_HELP, /how soon/);
  assert.match(SETTINGS_LOG_MANY_CONFIRM_HELP, /group log/);
  assert.equal(SHOP_REMOVE, "Remove");
  assert.equal(shopRemoveQuestion("Hay"), "Take Hay off the list?");
  assert.equal(EVENT_TYPE_ADD, "+ Add new type");
  assert.equal(EVENT_LOCATION_PLACEHOLDER, "Add address");
  assert.equal(PAST_EVENTS, "Past events");
  assert.equal(ACCESS_HISTORY_EMPTY, "No used keys yet.");
});
