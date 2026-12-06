import assert from "node:assert/strict";
import test from "node:test";
import { cardBannerPath, cardThumbPath, galleryPhotoPath, supplyPhotoPath, SUPPLY_PHOTO_BUCKET } from "./photos";

const OWNER = "11111111-1111-4111-8111-111111111111";
const PET = "22222222-2222-4222-8222-222222222222";
const PHOTO = "33333333-3333-4333-8333-333333333333";

test("a gallery photo uses the owner's pet folder and a jpeg name", () => {
  assert.equal(galleryPhotoPath(OWNER, PET, PHOTO), `${OWNER}/${PET}/gallery/${PHOTO}.jpg`);
  assert.equal(galleryPhotoPath("not-a-uuid", PET, PHOTO), null);
  assert.equal(galleryPhotoPath(OWNER, PET, "photo.png"), null);
  assert.equal(cardThumbPath(OWNER, PET), `${OWNER}/${PET}/thumb.jpg`);
  assert.equal(cardBannerPath(OWNER, PET), `${OWNER}/${PET}/display.jpg`);
});

test("a supply photo uses the owner's folder and item id, same as CloudSupplies.uploadPhoto(false)", () => {
  assert.equal(SUPPLY_PHOTO_BUCKET, "supply-photos");
  assert.equal(supplyPhotoPath(OWNER, PET, 1700000000000), `${OWNER}/${PET}-1700000000000.jpg`);
  assert.equal(supplyPhotoPath("not-a-uuid", PET, 1), null);
  assert.equal(supplyPhotoPath(OWNER, "item", 1), null);
});
