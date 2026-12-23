/**
 * The checks worth running on an image before it is uploaded.
 *
 * Shared by every picker in the app, wherever it lives — `src/lib` rather than
 * beside one of them, so no feature owns the rule about what an image may be.
 *
 * The server checks all of this again — and checks the bytes, which a browser
 * cannot be trusted to. This is here so a 40MB photo is refused before it is
 * sent, and so the person picking a file is told immediately rather than after
 * a round trip.
 */
import { msg } from './field-schemas';

/** 5MB. Matches `GCS_UPLOAD_MAX_BYTES` on the server; keep the two in step. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const ACCEPTED_IMAGE_TYPES = 'image/png,image/jpeg,image/webp';

/** Human-readable cap, for the hint under a picker. */
export const MAX_IMAGE_LABEL = `${MAX_IMAGE_BYTES / 1024 / 1024}MB`;

/** What is wrong with `file`, or `null` when it is fine to upload. */
export function checkImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.split(',').includes(file.type)) {
    return 'Upload a PNG, JPEG or WEBP image.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return msg.max('Image', MAX_IMAGE_LABEL);
  }
  return null;
}
