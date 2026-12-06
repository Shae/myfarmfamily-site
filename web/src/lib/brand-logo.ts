import { readPreview } from "./preview";
import { getSupabase } from "./supabase";
import { customColorsUnlocked } from "./custom-themes";

export const BRAND_LOGO_BUCKET = "brand-logos";
export const BRAND_LOGO_MAX_EDGE = 1024;
export const BRAND_LOGO_MAX_BYTES = 512 * 1024;
export const BRAND_LOGO_EXTS = ["png", "webp", "jpg"] as const;
export const PROFILE_LOGO_COLUMNS = "id,logo_path,logo_updated_at";

const PATH_TAIL = /^logo\.(png|webp|jpg)$/;
const ALLOWED_MIME = new Set(["image/png", "image/webp", "image/jpeg"]);

export type BrandLogoState = {
  path: string;
  updatedAt: string;
  entitled: boolean;
  url: string | null;
};

export type LogoWriteResult = { ok: true; message: string } | { ok: false; message: string };

export function brandLogoPath(uid: string, ext: string): string | null {
  if (!uid || !BRAND_LOGO_EXTS.includes(ext as (typeof BRAND_LOGO_EXTS)[number])) return null;
  const path = `${uid}/logo.${ext}`;
  return brandLogoPathOk(uid, path) ? path : null;
}

export function brandLogoPathOk(uid: string, path: string): boolean {
  if (!uid || !path.startsWith(`${uid}/`)) return false;
  return PATH_TAIL.test(path.slice(uid.length + 1));
}

export function scaleFor(width: number, height: number): number {
  const edge = Math.max(width, height);
  return edge <= BRAND_LOGO_MAX_EDGE || edge <= 0 ? 1 : BRAND_LOGO_MAX_EDGE / edge;
}

export function mimeFor(path: string): string {
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export function parseProfileLogo(raw: unknown): { path: string; updatedAt: string } {
  const empty = { path: "", updatedAt: "" };
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== "object") return empty;
  const obj = row as { logo_path?: unknown; logo_updated_at?: unknown };
  return {
    path: typeof obj.logo_path === "string" ? obj.logo_path.trim() : "",
    updatedAt: typeof obj.logo_updated_at === "string" ? obj.logo_updated_at.trim() : "",
  };
}

export function hasProfileRow(raw: unknown): boolean {
  const row = Array.isArray(raw) ? raw[0] : raw;
  return Boolean(row && typeof row === "object" && "id" in row);
}

export function logoVisible(entitled: boolean, path: string): boolean {
  return entitled && Boolean(path);
}

export function logoMessage(code: string): string {
  if (code === "not_signed_in") return "Sign in to add a company logo.";
  if (code === "custom_colors_locked") return "Part of the Custom theme builder. Your logo is kept but hidden until you unlock it again.";
  if (code === "too_big") return "That image is too large even after shrinking. Try a simpler logo.";
  if (code === "unreadable") return "Couldn't open that image.";
  if (code === "saving") return "Saving your logo…";
  if (code === "saved") return "Logo saved. It shows on your reports.";
  if (code === "removed") return "Logo removed.";
  return "Couldn't save the logo. Check your connection and try again.";
}

function rpcError(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  const obj = raw as { error?: unknown; message?: unknown };
  if (typeof obj.error === "string") return obj.error;
  if (typeof obj.message === "string") return obj.message;
  return "";
}

export async function loadBrandLogo(productIds: readonly string[]): Promise<BrandLogoState> {
  const entitled = customColorsUnlocked(productIds);
  const empty: BrandLogoState = { path: "", updatedAt: "", entitled, url: null };
  if (readPreview()) return empty;
  const db = getSupabase();
  const session = await db.auth.getUser();
  const uid = session.data.user?.id ?? "";
  if (!uid) return empty;
  const { data, error } = await db.from("profiles").select(PROFILE_LOGO_COLUMNS).eq("id", uid).maybeSingle();
  if (error || !data) return empty;
  const logo = parseProfileLogo(data);
  if (!logo.path || !brandLogoPathOk(uid, logo.path) || !entitled) {
    return { ...empty, path: logo.path, updatedAt: logo.updatedAt, entitled };
  }
  const downloaded = await db.storage.from(BRAND_LOGO_BUCKET).download(logo.path);
  if (downloaded.error || !downloaded.data) {
    return { path: logo.path, updatedAt: logo.updatedAt, entitled, url: null };
  }
  const url = URL.createObjectURL(downloaded.data);
  return { path: logo.path, updatedAt: logo.updatedAt, entitled, url };
}

export async function encodeBrandLogo(file: File): Promise<{ bytes: Blob; ext: "png" | "jpg"; mime: string } | { error: "unreadable" | "too_big" }> {
  if (!ALLOWED_MIME.has(file.type) && !/\.(png|webp|jpe?g)$/i.test(file.name)) {
    return { error: "unreadable" };
  }
  const bitmap = await imageBitmap(file);
  if (!bitmap) return { error: "unreadable" };
  const scale = scaleFor(bitmap.width, bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return { error: "unreadable" };
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const png = await canvasBlob(canvas, "image/png");
  if (png && png.size > 0 && png.size <= BRAND_LOGO_MAX_BYTES) {
    return { bytes: png, ext: "png", mime: "image/png" };
  }
  for (let q = 90; q >= 40; q -= 10) {
    const jpg = await canvasBlob(canvas, "image/jpeg", q / 100);
    if (jpg && jpg.size > 0 && jpg.size <= BRAND_LOGO_MAX_BYTES) {
      return { bytes: jpg, ext: "jpg", mime: "image/jpeg" };
    }
  }
  return { error: "too_big" };
}

export async function uploadBrandLogo(file: File, productIds: readonly string[]): Promise<LogoWriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!customColorsUnlocked(productIds)) return { ok: false, message: logoMessage("custom_colors_locked") };
  const db = getSupabase();
  const session = await db.auth.getUser();
  const uid = session.data.user?.id ?? "";
  if (!uid) return { ok: false, message: logoMessage("not_signed_in") };
  const encoded = await encodeBrandLogo(file);
  if ("error" in encoded) return { ok: false, message: logoMessage(encoded.error) };
  const path = brandLogoPath(uid, encoded.ext);
  if (!path) return { ok: false, message: logoMessage("failed") };
  const others = BRAND_LOGO_EXTS.filter((ext) => ext !== encoded.ext).map((ext) => `${uid}/logo.${ext}`);
  await db.storage.from(BRAND_LOGO_BUCKET).remove(others);
  const uploaded = await db.storage.from(BRAND_LOGO_BUCKET).upload(path, encoded.bytes, {
    contentType: encoded.mime,
    upsert: true,
  });
  if (uploaded.error) return { ok: false, message: logoMessage("failed") };
  const set = await db.rpc("brand_logo_set", { p_path: path });
  if (set.error) return { ok: false, message: logoRpcMessage(set.error.message) };
  const code = rpcError(set.data);
  if (code && code !== "ok") return { ok: false, message: logoRpcMessage(code) };
  return { ok: true, message: logoMessage("saved") };
}

export async function clearBrandLogo(productIds: readonly string[]): Promise<LogoWriteResult> {
  if (readPreview()) return { ok: false, message: "This preview does not save." };
  if (!customColorsUnlocked(productIds)) return { ok: false, message: logoMessage("custom_colors_locked") };
  const db = getSupabase();
  const session = await db.auth.getUser();
  const uid = session.data.user?.id ?? "";
  if (!uid) return { ok: false, message: logoMessage("not_signed_in") };
  const cleared = await db.rpc("brand_logo_clear");
  if (cleared.error) return { ok: false, message: logoRpcMessage(cleared.error.message) };
  await db.storage.from(BRAND_LOGO_BUCKET).remove(BRAND_LOGO_EXTS.map((ext) => `${uid}/logo.${ext}`));
  return { ok: true, message: logoMessage("removed") };
}

function logoRpcMessage(code: string): string {
  if (/not_signed_in/i.test(code)) return logoMessage("not_signed_in");
  if (/custom_colors_locked/i.test(code)) return logoMessage("custom_colors_locked");
  return logoMessage("failed");
}

async function imageBitmap(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file);
  } catch {
    return null;
  }
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}
