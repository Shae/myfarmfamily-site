import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseMyViewerCount,
  parseSharedInbox,
  parseSharedPhotos,
  parseSharedViewers,
  sharedInviteArgs,
  sharedPhotoArgs,
  sharedSetArgs,
  untaggedGalleryPath,
} from "./gallery-share";
import { gallerySeenCall, openSharedGallery } from "./gallery-share";
import { defaultTransferRecords, transferAcceptBody, transferAcceptGateArgs, transferCostFrom, transferCostLine, transferCreateArgs, transferCreateReady, transferPreviewLines, type TransferCostState, type TransferCreateInput } from "./transfer-flow";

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
  assert.equal(parseMyViewerCount({ my_viewer_count: 4, viewers: [{ user_id: PET }] }), 4);
  assert.equal(parseMyViewerCount([{ my_viewer_count: "2" }]), 2);
  assert.equal(parseMyViewerCount('{"my_viewer_count":1}'), 1);
  assert.equal(parseMyViewerCount({ viewers: [{ user_id: PET }, { user_id: OWNER }] }), 0);
  assert.equal(parseMyViewerCount(null), 0);
});

function draft(cost: TransferCostState, cover: boolean, records?: TransferCreateInput["records"]): TransferCreateInput {
  return {
    petIds: [PET],
    petNames: ["Clover"],
    method: "email",
    email: "sam@example.com",
    message: "For you",
    locationId: "",
    records,
    cover,
    cost,
  };
}

test("rehome payloads mock each cost state and never call the transfer RPCs", () => {
  const paid = transferCreateArgs(draft({ kind: "paid" }, true));
  assert.equal(paid.p_method, "email");
  assert.equal(paid.p_email, "sam@example.com");
  assert.equal(paid.p_pay_with, "token");
  assert.equal(paid.p_cover_slots, true);
  assert.equal(paid.p_cover_max, 1);
  assert.equal(paid.p_cover_mode, "shortfall");
  assert.equal(paid.p_options.include_meds, true);
  assert.equal(paid.p_options.include_med_photos, true);
  assert.equal(paid.p_options.include_schedule, true);
  assert.equal(paid.p_options.include_care_logs, true);
  assert.equal(paid.p_options.include_health, true);
  assert.equal(paid.p_options.include_docs, true);
  assert.equal(paid.p_options.notes_mode, "all");
  assert.deepEqual(paid.p_options.gallery_photo_ids, []);
  assert.equal(paid.p_options.picks.photos.mode, "none");
  assert.equal(paid.p_options.picks.logs.mode, "all");
  assert.equal(transferCostLine({ kind: "paid" }), "Free");
  assert.equal(transferCreateReady(draft({ kind: "paid" }, true)), "");

  const token = transferCreateArgs(draft({ kind: "token" }, false));
  assert.equal(token.p_pay_with, "token");
  assert.equal(token.p_cover_slots, false);
  assert.equal(token.p_cover_max, 0);
  assert.equal(token.p_cover_mode, null);
  assert.equal(transferCostLine({ kind: "token" }), "1 token");
  assert.equal(transferCreateReady(draft({ kind: "token" }, false)), "");

  const pack = transferCreateArgs(draft({ kind: "pack" }, true, { photos: "all", meds: "none" }));
  assert.equal(pack.p_pay_with, "token");
  assert.equal(pack.p_cover_slots, true);
  assert.equal(pack.p_options.include_meds, false);
  assert.equal(pack.p_options.picks.photos.mode, "all");
  assert.equal(pack.p_options.picks.meds.mode, "none");
  assert.equal(transferCostLine({ kind: "pack" }), "$0.99");
  assert.equal(transferCreateReady(draft({ kind: "pack" }, true)), "Get 1 token to send this transfer.");

  assert.equal(transferCostLine({ kind: "behalf", name: "Jamie Rivers" }), "Paid by Jamie Rivers");
  assert.equal(transferCreateReady(draft({ kind: "behalf", name: "Jamie Rivers" }, false)), "");
  assert.equal(transferCostLine({ kind: "unknown" }), "");
  assert.equal(transferCreateReady(draft({ kind: "unknown" }, false)), "Get 1 token to send this transfer.");
  assert.deepEqual(transferCostFrom({ paid: true, tokens: 0 }), { kind: "paid" });
  assert.deepEqual(transferCostFrom({ paid: false, tokens: 2 }), { kind: "token" });
  assert.deepEqual(transferCostFrom({ paid: false, tokens: 0 }), { kind: "pack" });
  assert.equal(defaultTransferRecords().photos, "none");

  const preview = transferPreviewLines(draft({ kind: "paid" }, true));
  assert.ok(preview.includes("1 pet: Clover"));
  assert.ok(preview.includes("Email to s***@example.com"));
  assert.ok(preview.includes("• Photos: None"));
  assert.ok(preview.includes("• Logs: All"));
  assert.ok(preview.includes("Slots: cover only what they're short"));
  assert.ok(preview.includes("Free"));
  assert.ok(transferPreviewLines(draft({ kind: "token" }, false)).includes("Slots: not included"));
  assert.equal(transferCreateReady({ ...draft({ kind: "token" }, false), petIds: [], petNames: [] }), "Choose at least one animal.");
  assert.deepEqual(transferAcceptGateArgs("batch", OWNER, PLACE), {
    p_batch_id: "batch",
    p_caller: OWNER,
    p_dest_location_id: PLACE,
  });
  assert.deepEqual(transferAcceptBody("batch", PLACE), { batch_id: "batch", dest_location_id: PLACE });
});

test("viewing my shared gallery does not mark it seen", async () => {
  const calls: string[] = [];
  const rpc = async (name: string) => {
    calls.push(name);
    return { data: [], error: null };
  };
  assert.equal(gallerySeenCall(OWNER, OWNER), null);
  await openSharedGallery(OWNER, OWNER, rpc);
  assert.deepEqual(calls, ["shared_gallery_photos"]);
  calls.length = 0;
  const other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  assert.deepEqual(gallerySeenCall(other, OWNER), { p_owner: other });
  await openSharedGallery(other, OWNER, rpc);
  assert.deepEqual(calls, ["shared_gallery_photos", "shared_gallery_mark_seen"]);
});

test("gallery and transfer sources call the live RPC names with the live columns", () => {
  const records = readFileSync(new URL("./farm-records.ts", import.meta.url), "utf8");
  const share = readFileSync(new URL("./gallery-share.ts", import.meta.url), "utf8");
  const photos = readFileSync(new URL("./photos.ts", import.meta.url), "utf8");
  const writes = readFileSync(new URL("./writes.ts", import.meta.url), "utf8");
  assert.match(records, /rpc\("my_gallery_list", \{ p_before: null, p_before_id: null, p_limit: 60 \}/);
  assert.match(records, /rpc\("gallery_photos_for_pets", \{ p_pet_ids: petIds \}/);
  assert.match(records, /rpc\("shared_gallery_inbox"\)/);
  assert.match(share, /"shared_gallery_photos", sharedPhotoArgs/);
  assert.match(share, /"shared_gallery_mark_seen", seen/);
  assert.match(records, /openSharedGallery\(ownerId, viewerId/);
  assert.match(records, /rpc\("shared_gallery_summary"\)/);
  assert.match(records, /parseMyViewerCount\(listed\.data\)/);
  assert.match(records, /rpc\("shared_gallery_viewers"\)/);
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
