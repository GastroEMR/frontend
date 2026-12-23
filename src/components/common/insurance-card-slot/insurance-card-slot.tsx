import { Box, Typography } from '@mui/material';
import CustomLabel from '../custom-label/custom-label';
import MaterialSymbol from '../material-symbol/material-symbol';
import { palette } from '../../../theme/palette';
import { useImagePicker } from '../../../hooks/use-image-picker';
import AuthedImage from '../authed-image/authed-image';

/** ID-1 at this width is ~176px tall — a card, not a banner. */
const CARD_MAX_WIDTH = 280;

const cardImageSx = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const;
import { MAX_IMAGE_LABEL } from '../../../lib/image-file';

/**
 * A photograph of one side of the insurance card.
 *
 * ONE COMPONENT, READ AND WRITE. Pass `onChange` and it is a picker; leave it
 * off and it is the read-only slot the Insurance tab draws. They were going to
 * be two components with the same empty state, the same card shape and the same
 * `objectFit`, which is two places for one look to drift — and the drift would
 * show as "the picture I uploaded is cropped differently from the one I see".
 *
 * SHAPED LIKE A CARD. `aspectRatio: 1.586` is the ISO/IEC 7810 ID-1 ratio every
 * bank and insurance card is cut to, so the empty slot reads as "a card goes
 * here" before anybody reads the label. It caps its own width for the same
 * reason — a card is a fixed shape, and a slot stretched across half a wide
 * form stops reading as one. Call sites lay the pair out; they do not size it.
 *
 * A PLAINLY EMPTY BOX when there is nothing, never a drawing of a card. The two
 * are easy to confuse and the confusion is expensive in one direction: a
 * patient who mistakes a picture of a generic card for their own scan believes
 * the practice already has it, stops carrying the card, and the desk finds out
 * at the worst moment.
 */
export default function InsuranceCardSlot({
  side,
  url,
  onChange,
  path,
}: {
  side: 'front' | 'back';
  url?: string;
  /** Omit for the read-only slot. Present makes this a picker. */
  onChange?: (next: string) => void;
  /**
   * The API route that streams a STORED image (the chart's card endpoint).
   * The bucket is not public, so a stored `url` is shown through this, with
   * the bearer token; a `blob:` preview just picked is shown as-is.
   */
  path?: string;
}) {
  const label = side === 'front' ? 'Front of card' : 'Back of card';
  // Called unconditionally — a hook cannot sit behind `if (onChange)`. It costs
  // a ref and an empty string when the slot is read-only.
  const picker = useImagePicker(onChange ?? (() => {}));
  const isEditable = Boolean(onChange);

  return (
    <Box sx={{ minWidth: 0, width: '100%', maxWidth: CARD_MAX_WIDTH }}>
      <CustomLabel label={label} />

      <Box
        // The whole card IS the target when it can be one — a separate Upload
        // button beside it is two places to click for one action, and the
        // picture is what people reach for. Same call the avatar picker made.
        component={isEditable ? 'button' : 'div'}
        type={isEditable ? 'button' : undefined}
        onClick={isEditable ? picker.open : undefined}
        aria-label={isEditable ? `${label} — choose an image` : undefined}
        sx={{
          width: '100%',
          p: 0,
          aspectRatio: '1.586',
          borderRadius: 2,
          overflow: 'hidden',
          cursor: isEditable ? 'pointer' : 'default',
          ...(url
            ? { border: `1px solid ${palette.neutral['10']}`, backgroundColor: 'transparent' }
            : {
                display: 'grid',
                placeItems: 'center',
                gap: 0.5,
                px: 2,
                textAlign: 'center',
                border: `1px dashed ${palette.neutral['20']}`,
                backgroundColor: palette.neutral['05'],
              }),
          ...(isEditable && {
            '&:hover': { borderColor: palette.primary['40'] },
          }),
        }}
      >
        {url ? (
          <AuthedImage path={path} version={url} alt={label} sx={cardImageSx} />
        ) : (
          <>
            <Box sx={{ color: palette.neutral['30'], display: 'flex' }}>
              <MaterialSymbol name={isEditable ? 'upload' : 'image'} size={26} />
            </Box>
            <Typography sx={{ fontSize: 13, fontWeight: 500, color: palette.text.secondary }}>
              {isEditable ? 'Add a photo' : 'Not added yet'}
            </Typography>
          </>
        )}
      </Box>

      {isEditable && (
        <>
          {picker.input}
          <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {url ? (
              <>
                <Box
                  component="button"
                  type="button"
                  onClick={picker.open}
                  sx={linkSx}
                >
                  Replace
                </Box>
                {/* Clears the field. The picture is only really gone once the
                    form is saved — nothing is deleted from the bucket here. */}
                <Box
                  component="button"
                  type="button"
                  onClick={() => onChange?.('')}
                  sx={{ ...linkSx, color: palette.negative.main }}
                >
                  Remove
                </Box>
              </>
            ) : (
              <Typography sx={{ fontSize: 11, color: palette.text.secondary }}>
                PNG, JPG or WEBP, up to {MAX_IMAGE_LABEL}.
              </Typography>
            )}
          </Box>
          {picker.error && (
            <Typography role="alert" sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>
              {picker.error}
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}

/** A button that reads as a link — the two actions under a filled slot. */
const linkSx = {
  p: 0,
  border: 'none',
  background: 'none',
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: 600,
  color: palette.primary.dark,
  '&:hover': { textDecoration: 'underline' },
} as const;
