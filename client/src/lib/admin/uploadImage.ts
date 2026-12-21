import { signQuestionImageUpload } from "@/lib/admin/admin-api";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/**
 * Uploads one image to Cloudinary (folder `question-bank`) and returns its https URL, ready to
 * store in a question. The browser sends the file directly, using a signature from our server.
 */
export async function uploadQuestionImage(file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Use a PNG, JPEG, WebP or GIF image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image is larger than 8 MB. Resize or compress it first.");
  }

  const signature = await signQuestionImageUpload();

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", signature.apiKey);
  form.append("timestamp", String(signature.timestamp));
  form.append("folder", signature.folder);
  form.append("signature", signature.signature);

  const response = await fetch(signature.uploadUrl, { method: "POST", body: form });
  const payload = await response.json().catch(() => null);

  if (!response.ok || typeof payload?.secure_url !== "string") {
    throw new Error(payload?.error?.message || "Image upload failed. Try again.");
  }
  return payload.secure_url;
}
