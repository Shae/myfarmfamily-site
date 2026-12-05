import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseSharedInbox,
  parseSharedPhotos,
  parseSharedViewers,
  sharedInviteArgs,
  sharedPhotoArgs,
  sharedSetArgs,
  untaggedGalleryPath,
} from "./gallery-share";
import { transferAcceptBody, transferAcceptGateArgs, transferCreateArgs, transferCreateReady } from "./transfer-flow";

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PLACE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PHOTO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PET = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

test("untagged gallery path matches the place insert rule", () => {
  assert.equal(untaggedGalleryPath(OWNER, PLACE, PHOTO), `${OWNER}/${PLACE}/gallery/${PHOTO}.jpg`);
  assert.equal(untaggedGalleryPath("not-a-uuid", PLACE, PHOTO), null);
});

test("shared gallery RPC args match CloudSharedGallery", () => {
  assert.deepEqual(sharedPhotoArgs(OWNER, null, 60), { p_owner: OWNER, p_before: null, p_limit: 60 });
  assert.equal(sharedPhotoArgs(OWNER, "2026-01-01T00:00:00Z", 500).p_limit, 200);
  assert.deepEqual(sharedInviteArgs("ada@example.com"), { p_email: "ada@example.com", p_contact_id: null, p_user_id: null });
  assert.deepEqual(sharedSetArgs([PHOTO], false), { p_photo_ids: [PHOTO], p_shared: false });
});

test("shared gallery parsers use the app field names", () => {
  const inbox = parseSharedInbox({ galleries: [{ owner_id: OWNER, display_name: "Jamie", farm_name: "River", photo_count: 2, new_count: 1 }] });
  assert.equal(inbox[0]?.displayName, "Jamie");
  assert.equal(inbox[0]?.newCount, 1);
  const photos = parseSharedPhotos({ photos: [{ id: PHOTO, share_path: "a/b.jpg", shared_at: "2026-01-01" }] });
  assert.equal(photos[0]?.sharePath, "a/b.jpg");
  const viewers = parseSharedViewers({ viewers: [{ user_id: PET, display_name: "Sam", source: "invite" }] });
  assert.equal(viewers[0]?.source, "invite");
});

test("rehome and accept payloads stay mocks", () => {
  const created = transferCreateArgs({ petIds: [PET], method: "email", email: "sam@example.com", message: "For you", locationId: "" });
  assert.equal(created.p_method, "email");
  assert.equal(created.p_email, "sam@example.com");
  assert.equal(created.p_cover_slots, false);
  assert.equal(created.p_pay_with, "token");
  assert.deepEqual(created.p_pet_ids, [PET]);
  assert.equal(transferCreateReady({ petIds: [], method: "qr", email: "", message: "", locationId: "" }), "Choose at least one animal.");
  assert.deepEqual(transferAcceptGateArgs("batch", OWNER, PLACE), {
    p_batch_id: "batch",
    p_caller: OWNER,
    p_dest_location_id: PLACE,
  });
  assert.deepEqual(transferAcceptBody("batch", PLACE), { batch_id: "batch", dest_location_id: PLACE });
});

test("gallery and transfer sources call the live RPC names with the live columns", () => {
  const records = readFileSync(new URL("./farm-records.ts", import.meta.url), "utf8");
  const photos = readFileSync(new URL("./photos.ts", import.meta.url), "utf8");
  const writes = readFileSync(new URL("./writes.ts", import.meta.url), "utf8");
  assert.match(records, /rpc\("my_gallery_list", \{ p_before: null, p_before_id: null, p_limit: 60 \}/);
  assert.match(records, /rpc\("gallery_photos_for_pets", \{ p_pet_ids: petIds \}/);
  assert.match(records, /rpc\("shared_gallery_inbox"\)/);
  assert.match(records, /rpc\("shared_gallery_photos", sharedPhotoArgs/);
  assert.match(records, /rpc\("shared_gallery_viewers"\)/);
  assert.match(records, /rpc\("shared_gallery_mark_seen", \{ p_owner: ownerId \}/);
  assert.match(records, /rpc\("transfer_batch_list", \{ p_direction: "incoming", p_include_closed: true \}/);
  assert.match(records, /read\("pet_gallery", "id,pet_id,location_id,storage_path,created_at,is_shared,author_id,hidden_at"/);
  assert.match(records, /read\("shared_gallery_settings", "owner_id,auto_share_new_photos"/);
  assert.match(photos, /untaggedGalleryPath/);
  assert.match(photos, /pet_id: null/);
  assert.match(photos, /location_id: locationId/);
  assert.match(photos, /author_id: me/);
  assert.match(writes, /transferAcceptGateArgs\(batchId, me, destLocationId\)/);
  assert.match(writes, /functions\.invoke\("transfer-accept", \{ body: transferAcceptBody/);
  assert.match(writes, /rpc\("transfer_batch_create", transferCreateArgs/);
  assert.match(writes, /rpc\("transfer_batch_cancel", \{ p_batch_id: batchId \}/);
  assert.match(writes, /rpc\("shared_gallery_invite", sharedInviteArgs/);
  assert.match(writes, /rpc\("shared_gallery_set_shared", sharedSetArgs/);
  assert.match(writes, /rpc\("shared_gallery_remove_viewer", \{ p_viewer_id: viewerId \}/);
});
