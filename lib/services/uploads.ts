import "server-only";
import { getDownloadURL } from "firebase-admin/storage";
import { adminBucket, isStorageConfigured } from "@/lib/firebase/admin";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/**
 * Uploads an image to Firebase Storage when configured.
 * Fallback (demo, no Firebase): stores the (client-compressed) image inline as a data URL.
 */
export async function saveImage(file: File, folder: string): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Unsupported image type");
  if (file.size > MAX_BYTES) throw new Error("Image too large (max 4 MB)");
  const buf = Buffer.from(await file.arrayBuffer());
  if (isStorageConfigured()) {
    const ext = file.type.split("/")[1] ?? "jpg";
    const name = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const ref = adminBucket().file(name);
    await ref.save(buf, { contentType: file.type, resumable: false });
    return await getDownloadURL(ref);
  }
  if (buf.length > 900 * 1024) throw new Error("Image too large for demo storage – please retake the photo");
  return `data:${file.type};base64,${buf.toString("base64")}`;
}
