/**
 * Gallery photos use the phone's path:
 * {owner}/{pet}/gallery/{id}.jpg in the pet-photos bucket.
 * The owner uploads with their session. pet_gallery insert checks that path.
 * Documents are not uploaded here. The pet-docs function signs those URLs
 * with a server key, and pet_documents has no insert policy.
 */

const PHOTO_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/gallery\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i;

export function galleryPhotoPath(ownerId: string, petId: string, photoId: string): string | null {
  const path = `${ownerId}/${petId}/gallery/${photoId}.jpg`;
  return PHOTO_PATH.test(path) ? path : null;
}

export { untaggedGalleryPath } from "./gallery-share";

const THUMB_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/thumb\.jpg$/i;

/** Card thumbnail the list already reads: {owner}/{pet}/thumb.jpg */
export function cardThumbPath(ownerId: string, petId: string): string | null {
  const path = `${ownerId}/${petId}/thumb.jpg`;
  return THUMB_PATH.test(path) ? path : null;
}

const BANNER_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/display\.jpg$/i;

/** Wide banner the phone stores: {owner}/{pet}/display.jpg */
export function cardBannerPath(ownerId: string, petId: string): string | null {
  const path = `${ownerId}/${petId}/display.jpg`;
  return BANNER_PATH.test(path) ? path : null;
}

export type PhotoResult = { ok: true } | { ok: false; message: string };

export async function uploadGalleryPhoto(petId: string, jpeg: Blob, preview: boolean): Promise<PhotoResult> {
  if (preview) return { ok: false, message: "This preview does not save a photo." };
  if (!petId) return { ok: false, message: "Choose an animal first." };
  const { getSupabase } = await import("./supabase");
  const db = getSupabase();
  const session = await db.auth.getUser();
  const me = session.data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to add a photo." };
  const pet = await db.from("pets").select("id,user_id").eq("id", petId).maybeSingle();
  const owner = pet.data && typeof pet.data.user_id === "string" ? pet.data.user_id : "";
  if (pet.error || !owner) return { ok: false, message: "That animal isn't on your account." };
  if (owner !== me) return { ok: false, message: "Only the animal's owner can add a photo from here." };
  const photoId = crypto.randomUUID();
  const path = galleryPhotoPath(me, petId, photoId);
  if (!path) return { ok: false, message: "That photo couldn't be named." };
  const uploaded = await db.storage.from("pet-photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
  if (uploaded.error) return { ok: false, message: "Couldn't save that photo." };
  const row = await db.from("pet_gallery").insert({ id: photoId, pet_id: petId, user_id: me, storage_path: path }).select("id").maybeSingle();
  if (row.error) {
    await db.storage.from("pet-photos").remove([path]);
    return { ok: false, message: "The photo was not added to the gallery." };
  }
  return { ok: true };
}

/** MyGalleryAddSheet with no pets: a Place photo, pet_id null. */
export async function uploadUntaggedPhoto(locationId: string, jpeg: Blob, preview: boolean): Promise<PhotoResult> {
  if (preview) return { ok: false, message: "This preview does not save a photo." };
  if (!locationId) return { ok: false, message: "Choose a Place for an untagged photo." };
  const { getSupabase } = await import("./supabase");
  const { untaggedGalleryPath } = await import("./gallery-share");
  const db = getSupabase();
  const session = await db.auth.getUser();
  const me = session.data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to add a photo." };
  const photoId = crypto.randomUUID();
  const path = untaggedGalleryPath(me, locationId, photoId);
  if (!path) return { ok: false, message: "That photo couldn't be named." };
  const uploaded = await db.storage.from("pet-photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
  if (uploaded.error) return { ok: false, message: "Couldn't save that photo." };
  const row = await db.from("pet_gallery").insert({
    id: photoId,
    pet_id: null,
    location_id: locationId,
    user_id: me,
    author_id: me,
    storage_path: path,
  }).select("id").maybeSingle();
  if (row.error) {
    await db.storage.from("pet-photos").remove([path]);
    return { ok: false, message: "The photo was not added to the gallery." };
  }
  return { ok: true };
}

export async function uploadCardPhoto(
  petId: string,
  jpeg: Blob,
  preview: boolean,
  kind: "thumb" | "banner",
): Promise<PhotoResult> {
  if (preview) return { ok: false, message: "This preview does not save a photo." };
  const { getSupabase } = await import("./supabase");
  const db = getSupabase();
  const session = await db.auth.getUser();
  const me = session.data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to add a photo." };
  const pet = await db.from("pets").select("id,user_id").eq("id", petId).maybeSingle();
  const owner = pet.data && typeof pet.data.user_id === "string" ? pet.data.user_id : "";
  if (pet.error || !owner) return { ok: false, message: "That animal isn't on your account." };
  if (owner !== me) return { ok: false, message: "Only the animal's owner can change this photo." };
  const path = kind === "thumb" ? cardThumbPath(me, petId) : cardBannerPath(me, petId);
  if (!path) return { ok: false, message: "That photo couldn't be named." };
  const uploaded = await db.storage.from("pet-photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (uploaded.error) return { ok: false, message: "Couldn't save that photo." };
  const column = kind === "thumb" ? "photo_thumb_path" : "photo_display_path";
  const row = await db.from("pets").update({ [column]: path }).eq("id", petId);
  if (row.error) return { ok: false, message: "The photo was saved, but the card was not updated." };
  return { ok: true };
}

/** CloudSupplies private item photo: {userId}/{itemId}-{millis}.jpg in supply-photos. */
export const SUPPLY_PHOTO_BUCKET = "supply-photos";
export const SUPPLY_PHOTO_MAX_EDGE = 800;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function supplyPhotoPath(userId: string, itemId: string, stamp: number): string | null {
  if (!UUID.test(userId) || !UUID.test(itemId) || !Number.isFinite(stamp) || stamp <= 0) return null;
  const path = `${userId}/${itemId}-${Math.floor(stamp)}.jpg`;
  return path.startsWith(`${userId}/`) && path.endsWith(".jpg") ? path : null;
}

export async function encodeJpeg(file: Blob, maxEdge = SUPPLY_PHOTO_MAX_EDGE): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const edge = Math.max(bitmap.width, bitmap.height);
  const scale = edge <= maxEdge || edge <= 0 ? 1 : maxEdge / edge;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return null;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((out) => resolve(out), "image/jpeg", 0.85));
  return blob;
}

export async function uploadSupplyPhoto(itemId: string, jpeg: Blob, preview: boolean): Promise<PhotoResult & { path?: string }> {
  if (preview) return { ok: false, message: "This preview does not save a photo." };
  if (!itemId) return { ok: false, message: "That supply isn't here." };
  const { getSupabase } = await import("./supabase");
  const db = getSupabase();
  const session = await db.auth.getUser();
  const me = session.data.user?.id ?? "";
  if (!me) return { ok: false, message: "Sign in to add a photo." };
  const path = supplyPhotoPath(me, itemId, Date.now());
  if (!path) return { ok: false, message: "That photo couldn't be named." };
  const uploaded = await db.storage.from(SUPPLY_PHOTO_BUCKET).upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (uploaded.error) return { ok: false, message: "Couldn't save that photo." };
  return { ok: true, path };
}

export async function supplyPhotoUrl(path: string): Promise<string | null> {
  if (!path) return null;
  const { getSupabase } = await import("./supabase");
  const db = getSupabase();
  const downloaded = await db.storage.from(SUPPLY_PHOTO_BUCKET).download(path);
  if (downloaded.error || !downloaded.data) return null;
  return URL.createObjectURL(downloaded.data);
}
