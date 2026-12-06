/**
 * Empty lines and the Access photo-viewers count.
 *
 * App at 415d6522:
 * - strings.xml: my_gallery_empty, shared_gallery_empty, transfer_pending_empty,
 *   transfer_history_empty, access_photo_viewers_count ("%d photo viewers").
 * - MyGalleryFragment shows my_gallery_empty. SharedWithMeFragment shows shared_gallery_empty.
 * - MySharedGalleryFragment has no empty string; the photo grid is left blank.
 * - AccessHubFragment.photoViewersCard formats SharedGalleryRepository.cachedViewerCount.
 *   That cache is shared_gallery_summary.my_viewer_count (loadPhotoViewerCount).
 */

export type GalleryEmptyTab = "mine" | "with" | "shared";
export type TransferEmptyTab = "pending" | "history";

/** My photos and Shared with me. My shared returns "" because the app shows no empty line. */
export function galleryEmptyLine(tab: GalleryEmptyTab): string {
  if (tab === "mine") return "No photos yet.";
  if (tab === "with") return "No one has shared a gallery with you yet.";
  return "";
}

export function transferEmptyLine(tab: TransferEmptyTab): string {
  return tab === "pending" ? "No transfers waiting." : "No transfers yet.";
}

/**
 * access_photo_viewers_count. The app string is not pluralized, so 1 stays "1 photo viewers".
 */
export function photoViewerCount(count: number): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
  return `${n} photo viewers`;
}
