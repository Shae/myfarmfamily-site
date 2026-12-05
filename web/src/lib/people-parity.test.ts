import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatBytes } from "./byte-size";
import { KIND, MAIL, compareMessages, messageInbox, messageVisible, type MailMessage } from "./message-board";

const base: MailMessage = {
  id: "1",
  kind: KIND.direct,
  senderId: "them",
  recipientId: "me",
  title: "Hello",
  body: "Hi",
  feedbackId: "",
  readAt: "",
  archivedAt: "",
  handledAt: "",
  deletedAt: "",
  createdAt: "2026-12-01T00:00:00Z",
  payload: "",
  transferBatchId: "",
};

test("handled messages auto-hide from the inbox and show in Archive", () => {
  const stamped = { ...base, handledAt: "2026-12-02T00:00:00Z" };
  assert.equal(messageInbox(stamped), false);
  assert.equal(messageVisible(stamped, MAIL.inbox, MAIL.all), false);
  assert.equal(messageVisible(stamped, MAIL.archived, MAIL.all), true);
  const receipt = { ...base, id: "r", kind: KIND.petTransferReceipt };
  assert.equal(messageInbox(receipt), false);
  assert.equal(messageVisible(receipt, MAIL.archived, MAIL.all), true);
  const deleted = { ...base, deletedAt: "2026-12-03T00:00:00Z" };
  assert.equal(messageVisible(deleted, MAIL.archived, MAIL.all), false);
  assert.equal(messageVisible(deleted, MAIL.inbox, MAIL.all), false);
});

test("unread sort puts an unread row first, then newest", () => {
  const older = { ...base, id: "old", createdAt: "2026-11-01T00:00:00Z", readAt: "" };
  const newer = { ...base, id: "new", createdAt: "2026-12-04T00:00:00Z", readAt: "2026-12-04T01:00:00Z" };
  const rows = [newer, older].sort((a, b) => compareMessages(a, b, MAIL.unread, "me"));
  assert.deepEqual(rows.map((row) => row.id), ["old", "new"]);
});

test("byte sizes match ByteSize.java", () => {
  assert.equal(formatBytes(659), "659 B");
  assert.equal(formatBytes(277811), "271.3 KB");
  assert.equal(formatBytes(4404019), "4.2 MB");
  assert.equal(formatBytes(1610612736), "1.5 GB");
  assert.equal(formatBytes(-1), "");
});

test("gallery and transfers do not select the tables the app reads by RPC", () => {
  const records = readFileSync(new URL("./farm-records.ts", import.meta.url), "utf8");
  const gallery = records.slice(records.indexOf("export async function loadMyGallery"), records.indexOf("export async function loadGalleryPhotos"));
  assert.match(gallery, /my_gallery_list/);
  assert.doesNotMatch(gallery, /pet_gallery/);
  const transfers = records.slice(records.indexOf("export async function loadTransfers"), records.indexOf("function asRows"));
  assert.match(transfers, /transfer_batch_list/);
  assert.doesNotMatch(transfers, /pet_transfer_batches/);
  const writes = readFileSync(new URL("./writes.ts", import.meta.url), "utf8");
  const send = writes.slice(writes.indexOf("export async function sendMessage"), writes.indexOf("const BREEDING_STATUS"));
  assert.match(send, /message_send/);
  assert.doesNotMatch(send, /\.from\("messages"\)/);
});
