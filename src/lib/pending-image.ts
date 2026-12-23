/**
 * An image chosen in a form but not yet saved.
 *
 * A picker hands the form an object URL — `blob:…` — which the browser renders
 * immediately and which costs nothing. At save, `readPendingImage` turns it
 * into a `data:` URL and the record carries the picture with it: the person and
 * their photo are one request, and the server stores the bytes and writes back
 * the bucket URL.
 *
 * No upload call of its own. A form that saved a picture separately made three
 * round trips for one action, and left an orphan in the bucket whenever the
 * third one failed or the drawer was cancelled after the first two.
 */

/** Whether `url` is a picture this browser is holding rather than a stored one. */
export const isPendingImage = (url: string): boolean => url.startsWith('blob:');

/**
 * The bytes behind a pending preview, as a `data:` URL the record can carry.
 *
 * Anything else — an empty field, or a URL already in the bucket from a
 * previous save — is handed straight back, so re-saving a record does not
 * re-send a picture that has not changed.
 */
export async function readPendingImage(url: string, options?: { maxEdge: number }): Promise<string> {
  if (!isPendingImage(url)) return url;

  // `fetch` on a `blob:` URL is a local read, not a request — the object URL
  // is the only handle on the bytes once the file input has been cleared.
  let blob = await fetch(url).then((response) => response.blob());
  if (options) blob = await downscale(blob, options.maxEdge);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('That image could not be read.'));
    reader.readAsDataURL(blob);
  });

  // Not revoked here: the form still holds this URL, and a save the server
  // refuses — a duplicate name — is retried from the same form. A revoked
  // preview then fails to read and the second try dies with a generic
  // message. The picker releases it when a new picture replaces it.
  return dataUrl;
}

/**
 * `blob` with its long edge capped at `maxEdge`, re-encoded by the browser.
 *
 * An avatar is shown at 120px and rides inside the record as base64, so a
 * 4MB phone photo is the difference between a save that is instant and one
 * that trips the server's body limit. PNG stays PNG (logos and signatures need
 * transparency); anything else becomes JPEG. A browser without
 * `createImageBitmap`/`OffscreenCanvas`, or a file the decoder rejects, sends
 * the original — the server still validates and shrinks it.
 */
async function downscale(blob: Blob, maxEdge: number): Promise<Blob> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') return blob;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return blob;
  }
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  if (scale === 1) {
    bitmap.close();
    return blob;
  }
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const type = blob.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return canvas.convertToBlob({ type, quality: 0.85 });
}
