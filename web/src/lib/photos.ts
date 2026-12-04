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
