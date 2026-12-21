import { v2 as cloudinary } from "cloudinary";
import type { CloudinaryUploadSignature } from "@shared/models/adminQuestionBank";
import { config } from "../config/env";
import { AppError } from "../utils/AppError";

/** Same folder `script/extractDocx.ts` uploads to, so editor and import images live together. */
export const QUESTION_IMAGE_FOLDER = "question-bank";

/**
 * Signs a one-image upload so the browser can send the file straight to Cloudinary. The API
 * secret never leaves the server, and the signature only covers the folder and timestamp, so it
 * can't be reused to write elsewhere.
 */
export function signQuestionImageUpload(): CloudinaryUploadSignature {
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError("Image uploads are not configured on the server", 503);
  }

  const timestamp = Math.round(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { folder: QUESTION_IMAGE_FOLDER, timestamp },
    apiSecret,
  );

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    cloudName,
    apiKey,
    timestamp,
    folder: QUESTION_IMAGE_FOLDER,
    signature,
  };
}
