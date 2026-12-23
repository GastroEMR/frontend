import { palette } from '../../theme/palette';

/** What the block collects; the page sends it with the answers on submit. */
export interface SignatureDraft {
  signedName: string;
  /** The signature as typed; blank until written. Drawn into an image on submit. */
  signature: string;
  /** Sign with the signature kept on the profile instead of typing one. */
  useSaved: boolean;
  /** Keep this signature on the profile for the next form. */
  saveForFuture: boolean;
}

/** A blank draft for `name` — the box starts with the patient's name, as the portal's does. */
export const emptySignatureDraft = (name = ''): SignatureDraft => ({ signedName: name, signature: '', useSaved: false, saveForFuture: false });

/** The block's own two checks, in the portal's words; the answers are the schema's. */
export const signatureProblems = (draft: SignatureDraft): Partial<Record<'signedName' | 'signature', string>> => ({
  ...(!draft.signedName.trim() && { signedName: 'Full Name is required.' }),
  ...(!draft.signature.trim() && !draft.useSaved && { signature: 'Please type your signature.' }),
});

/**
 * A typed signature as a PNG `data:` URL — what the API stores and what the
 * chart, print sheet and review show — in the app's own font, as typed, at
 * the size the old pad drew.
 */
export function typedSignatureImage(text: string): string {
  const canvas = document.createElement('canvas');
  const font = '40px "Inter", sans-serif';
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your signature could not be prepared. Please try again.');
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 32;
  canvas.height = 96;
  // Resizing a canvas resets its context's state, so style it again after.
  ctx.font = font;
  ctx.fillStyle = palette.text.primary;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 16, 48);
  return canvas.toDataURL('image/png');
}
