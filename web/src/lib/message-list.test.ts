import assert from "node:assert/strict";
import test from "node:test";
import { inboxRows } from "./message-list";

test("a direct message uses the sender, hides a repeated title, and marks unread", () => {
  const [row] = inboxRows(
    [
      {
        id: "m1",
        title: "",
        body: "The Pet Sitter key is ready.",
        kind: "direct",
        senderId: "shae",
        recipientId: "me",
        read: false,
        at: "2026-12-04T18:00:00.000Z",
      },
    ],
    new Map([["shae", "Shae"]]),
    "me",
    () => "Dec 4",
  );
  assert.equal(row?.title, "Shae");
  assert.equal(row?.preview, "The Pet Sitter key is ready.");
  assert.equal(row?.meta, "Message · Dec 4");
  assert.equal(row?.unread, true);
  assert.equal(row?.otherId, "shae");
});

test("a read note with the same title and body has no preview", () => {
  const [row] = inboxRows(
    [
      {
        id: "m2",
        title: "Gate code",
        body: "Gate code",
        kind: "note",
        senderId: "me",
        recipientId: "shae",
        read: true,
        at: "",
      },
    ],
    new Map(),
    "me",
    () => "",
  );
  assert.equal(row?.title, "Gate code");
  assert.equal(row?.preview, "");
  assert.equal(row?.unread, false);
  assert.equal(row?.otherId, "shae");
});
