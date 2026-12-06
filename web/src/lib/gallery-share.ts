/**
 * Shared gallery calls from CloudSharedGallery.kt and SharedGalleryParse.java.
 * Untagged photos are place photos with no pet tag. gallery_photo_can_insert
 * allows that only as {user}/{location}/gallery/{id}.jpg.
 */

const UUID =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const UNTAGGED_PATH = new RegExp(`^${UUID}/${UUID}/gallery/${UUID}\\.jpg$`, "i");

export function untaggedGalleryPath(ownerId: string, locationId: string, photoId: string): string | null {
  const path = `${ownerId}/${locationId}/gallery/${photoId}.jpg`;
  return UNTAGGED_PATH.test(path) ? path : null;
}

export function sharedPhotoArgs(ownerId: string, before: string | null, limit: number) {
  return {
    p_owner: ownerId,
    p_before: before,
    p_limit: Math.min(200, Math.max(1, limit)),
  };
}

export function sharedInviteArgs(email: string) {
  return { p_email: email.trim(), p_contact_id: null, p_user_id: null };
}

export function sharedSetArgs(photoIds: string[], shared: boolean) {
  return { p_photo_ids: photoIds, p_shared: shared };
}

/**
 * SharedGalleryGridFragment marks the gallery seen for the owner it was opened with.
 * My shared is the signed-in account, so that call is skipped.
 */
export function gallerySeenCall(ownerId: string, viewerId: string): { p_owner: string } | null {
  if (!ownerId || !viewerId || ownerId === viewerId) return null;
  return { p_owner: ownerId };
}

type GalleryRpc = (name: string, args?: Record<string, unknown>) => PromiseLike<{ data?: unknown; error?: { message?: string } | null }>;

/** Loads one shared grid and marks it seen only when the owner is someone else. */
export async function openSharedGallery(ownerId: string, viewerId: string, rpc: GalleryRpc) {
  const listed = await rpc("shared_gallery_photos", sharedPhotoArgs(ownerId, null, 60));
  const seen = gallerySeenCall(ownerId, viewerId);
  if (seen) await rpc("shared_gallery_mark_seen", seen);
  return listed;
}

export type SharedInboxItem = {
  ownerId: string;
  displayName: string;
  farmName: string;
  photoCount: number;
  newCount: number;
};

export function parseSharedInbox(data: unknown): SharedInboxItem[] {
  const list = arrayOf(data, "galleries");
  return list.flatMap((row) => {
    const ownerId = text(row, "owner_id");
    if (!ownerId) return [];
    return [{
      ownerId,
      displayName: text(row, "display_name") || "Shared gallery",
      farmName: text(row, "farm_name"),
      photoCount: number(row, "photo_count"),
      newCount: number(row, "new_count"),
    }];
  });
}

export type SharedPhoto = { id: string; sharePath: string; sharedAt: string };

export function parseSharedPhotos(data: unknown): SharedPhoto[] {
  const root = objectOf(data);
  const list = Array.isArray(root.photos) ? root.photos : [];
  return list.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const id = text(row as Record<string, unknown>, "id");
    if (!id) return [];
    return [{
      id,
      sharePath: text(row as Record<string, unknown>, "share_path"),
      sharedAt: text(row as Record<string, unknown>, "shared_at"),
    }];
  });
}

export type SharedViewer = { userId: string; displayName: string; source: string };

/**
 * SharedGalleryParse.summary reads my_viewer_count from shared_gallery_summary.
 * AccessHubFragment.photoViewersCard shows that count, not viewers().length.
 */
export function parseMyViewerCount(data: unknown): number {
  let value: unknown = data;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text || text.toLowerCase() === "null") return 0;
    try {
      value = JSON.parse(text);
    } catch {
      return 0;
    }
  }
  if (Array.isArray(value)) value = value[0];
  if (!value || typeof value !== "object") return 0;
  const raw = (value as { my_viewer_count?: unknown }).my_viewer_count;
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : Number.NaN;
  if (!Number.isFinite(n)) return 0;
  return Math.trunc(n);
}

export function parseSharedViewers(data: unknown): SharedViewer[] {
  const root = objectOf(data);
  const list = Array.isArray(root.viewers) ? root.viewers : [];
  return list.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const userId = text(row as Record<string, unknown>, "user_id");
    if (!userId) return [];
    return [{
      userId,
      displayName: text(row as Record<string, unknown>, "display_name") || "Viewer",
      source: text(row as Record<string, unknown>, "source"),
    }];
  });
}

function arrayOf(data: unknown, key: string): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.filter(isRecord);
  const root = objectOf(data);
  const list = root[key];
  return Array.isArray(list) ? list.filter(isRecord) : [];
}

function objectOf(data: unknown): Record<string, unknown> {
  if (Array.isArray(data)) return isRecord(data[0]) ? data[0] : {};
  return isRecord(data) ? data : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value.trim() : "";
}

function number(row: Record<string, unknown>, key: string): number {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : 0;
}
