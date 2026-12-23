import { useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DrawOutlinedIcon from '@mui/icons-material/DrawOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import UploadOutlinedIcon from '@mui/icons-material/UploadOutlined';
import { CustomButton } from '../custom-buttons';
import { palette } from '../../../theme/palette';
import { useImagePicker } from '../../../hooks/use-image-picker';
import SignaturePad from '../signature-pad/signature-pad';
import { MAX_IMAGE_LABEL } from '../../../lib/image-file';
import AuthedImage from '../authed-image/authed-image';

const UPLOAD_BOX_HEIGHT = 96;

export interface SignatureUploadProps {
  /** A data URL or a hosted URL. Empty means nothing uploaded yet. */
  value: string;
  /** `source` says whether the mark was drawn or picked — a consent records which. */
  onChange: (next: string, source?: 'draw' | 'upload') => void;
  /**
   * What the empty panel invites you to upload.
   *
   * The panel serves signatures and practice logos — both landscape, both read
   * against white paper. Only the wording differs, and a logo field that asks
   * for a signature is the kind of copy people stop trusting the form over.
   */
  emptyLabel?: string;
  /** Alt text on the uploaded image, for the same reason. */
  imageAlt?: string;
  /** Off for a logo: nobody draws one, and the Draw button says "signature". */
  canDraw?: boolean;
  /**
   * Locks every control. On while the mark is being filed, so what was on the
   * panel when it was sent is what gets saved — a Remove mid-save would leave a
   * signature on record that the screen no longer shows.
   */
  disabled?: boolean;
  /**
   * The API route that streams the STORED image — the bucket is private, so
   * a stored `value` is shown through it with the bearer token; a `blob:`
   * preview just picked or drawn is shown as-is. Omit on a create form.
   */
  path?: string;
}

/**
 * A provider's signature: upload an image of one, or draw it.
 *
 * Both roads end at the same place — a PNG in the practice's bucket, and its
 * URL in the form field. Drawing is the one most people will use: a clinician
 * signing up on a laptop has a trackpad, not a scan of their signature.
 *
 * Separate from the avatar picker rather than a variant of it: a signature is
 * landscape, has no initials to fall back to, and is shown on a white ground
 * because that is the paper it will be printed onto.
 */
export default function SignatureUpload({
  value,
  onChange,
  emptyLabel = 'Upload a signature image',
  imageAlt = 'Provider signature',
  canDraw = true,
  disabled = false,
  path,
}: SignatureUploadProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  // The pad and the file chooser both land in the picker; this says which it was.
  const drawnRef = useRef(false);
  const picker = useImagePicker((url) => {
    onChange(url, drawnRef.current ? 'draw' : 'upload');
    drawnRef.current = false;
  });
  const { error, setError } = picker;

  /* Drawn, not picked. The canvas hands back a PNG blob with no filename of
   * its own, so it is given one — the server stores it under a uuid anyway. */
  const handleDrawn = (png: Blob) => {
    drawnRef.current = true;
    picker.show(png);
    setIsDrawing(false);
  };

  if (isDrawing) {
    return (
      <SignaturePad
        // Same height as the upload box, so switching to Draw does not jump the card.
        height={UPLOAD_BOX_HEIGHT}
        onDone={handleDrawn}
        onCancel={() => {
          setError('');
          setIsDrawing(false);
        }}
        error={error}
      />
    );
  }

  return (
    <Box>
      <Box
        component={value ? 'div' : 'button'}
        type={value ? undefined : 'button'}
        disabled={value ? undefined : disabled}
        onClick={value || disabled ? undefined : picker.open}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.5,
          width: '100%',
          minHeight: UPLOAD_BOX_HEIGHT,
          p: 1.5,
          cursor: value ? 'default' : 'pointer',
          borderRadius: '8px',
          border: `1px dashed ${error ? palette.negative.main : palette.neutral['20']}`,
          // White, not the usual grey fill: a signature is read against the
          // paper it gets printed on, and grey behind it is misleading.
          backgroundColor: value ? palette.background.default : palette.neutral['05'],
          color: palette.text.secondary,
          '&:hover': value ? undefined : { borderColor: palette.primary.main },
        }}
      >
        {value ? (
          <AuthedImage
            path={path}
            version={value}
            alt={imageAlt}
            sx={{ maxHeight: 72, maxWidth: '100%', objectFit: 'contain', display: 'block' }}
          />
        ) : (
          <>
            <ImageOutlinedIcon sx={{ fontSize: 22 }} />
            <Typography sx={{ fontSize: 13 }}>{emptyLabel}</Typography>
          </>
        )}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 1 }}>
        {/* Both roads, side by side and always named. The panel above opens the
            file chooser too, but a dashed box is a hint rather than a control —
            somebody who has a scan to upload should see a button that says so,
            not have to guess that the picture area is clickable. */}
        <CustomButton
          variant="outline"
          size="sm"
          icon={<UploadOutlinedIcon sx={{ fontSize: 16 }} />}
          onClick={picker.open}
          disabled={disabled}
        >
          {value ? 'Replace' : 'Upload'}
        </CustomButton>

        {/* Offered whether or not there is one already: drawing is how most
            people will do this, and hiding it behind Replace makes it look
            like an afterthought to uploading a scan. */}
        {canDraw && (
          <CustomButton
            variant="outline"
            size="sm"
            icon={<DrawOutlinedIcon sx={{ fontSize: 16 }} />}
            disabled={disabled}
            onClick={() => {
              setError('');
              setIsDrawing(true);
            }}
          >
            {value ? 'Draw again' : 'Draw'}
          </CustomButton>
        )}

        {/* The one action neither of the other two can express. */}
        {value && (
          <IconButton
            aria-label="Remove signature"
            disabled={disabled}
            onClick={() => {
              onChange('');
              setError('');
            }}
            sx={{ p: 0.5, color: palette.negative.main }}
          >
            <DeleteOutlineIcon sx={{ fontSize: 18 }} />
          </IconButton>
        )}

        <Typography
          sx={{
            fontSize: 12,
            color: error ? palette.negative.main : palette.text.secondary,
          }}
        >
          {error ||
            `PNG, JPG or WEBP${canDraw ? ' on a white background' : ''}, up to ${MAX_IMAGE_LABEL}.`}
        </Typography>
      </Box>

      {picker.input}
    </Box>
  );
}
