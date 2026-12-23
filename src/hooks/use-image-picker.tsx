import { useRef } from 'react';
import { useState } from 'react';
import { Box } from '@mui/material';
import { ACCEPTED_IMAGE_TYPES, checkImageFile } from '../lib/image-file';
import { isPendingImage } from '../lib/pending-image';

/**
 * Choose an image and show it. Nothing is uploaded here.
 *
 * The whole rig a picker needs: the hidden file input, the click that opens it,
 * and the local type/size check. Both pickers had their own copy — same ref,
 * same guard, same input with the same value reset — which is two places for
 * one behaviour to drift in.
 *
 * What the form is handed is an object URL, which renders instantly and costs
 * no network. The real upload happens when the form is saved — see
 * `resolvePendingImage`. That is what keeps a cancelled drawer from leaving an
 * uploaded file behind that nothing points at, and it is why choosing a picture
 * is immediate rather than a spinner.
 *
 * What a component keeps is its own chrome: a circle, a dashed panel, whatever
 * it puts around the picture.
 */
export function useImagePicker(onPicked: (url: string) => void) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  /* The URL handed over last, so it can be released when it is replaced. Kept
   * in a ref rather than state: nothing renders from it. */
  const lastPreview = useRef('');

  /** Shows `file` and hands the form its object URL. Also used for the pad. */
  const show = (file: Blob) => {
    if (lastPreview.current) URL.revokeObjectURL(lastPreview.current);

    const preview = URL.createObjectURL(file);
    lastPreview.current = preview;
    onPicked(preview);
    return preview;
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;

    /* Checked before it is accepted: a 40MB photo is refused here rather than
     * at save, when the person has moved on and the message is a surprise. The
     * server checks all of this again, and checks the bytes. */
    const problem = checkImageFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    show(file);
  };

  return {
    /** Opens the OS file chooser. Wire it to whatever the component's target is. */
    open: () => {
      setError('');
      inputRef.current?.click();
    },
    /** Render this once, anywhere inside the component. */
    input: (
      <Box
        component="input"
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
          handleFile(event.target.files?.[0]);
          // Cleared so picking the same file twice in a row still fires a change.
          event.target.value = '';
        }}
        sx={{ display: 'none' }}
      />
    ),
    /** For an image that was not picked from disk — the signature pad's canvas. */
    show,
    /** True while this picture is only in the browser, not yet in the bucket. */
    isPending: isPendingImage,
    error,
    setError,
  };
}
