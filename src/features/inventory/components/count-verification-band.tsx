import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Control } from 'react-hook-form';
import { CustomButton } from '../../../components/common';
import { RHFInput } from '../../../components/common/rhf-wrappers';
import { formatDateTime } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import type { NursePair } from '../hooks/inventory-use-count-sheet';
import type { CountVerification } from '../types';
import {
  EMPTY_NURSE_PAIR,
  nursePairSchema,
  type NursePairValues,
} from './count-verification-schema';
import PermissionGate from '../../auth/components/permission-gate';

export interface CountVerificationBandProps {
  verification: CountVerification;
  /** No lines yet means nothing to sign for. */
  hasLines: boolean;
  sheetLocked: boolean;
  onVerifyStart: (nurses: NursePair) => Promise<void>;
  /**
   * Saves the end-of-day pair. Owned by the page for the same reason
   * `endControl` is — the form the boxes belong to lives there.
   */
  onVerifyEnd: () => Promise<void>;
  /**
   * The end-of-day pair, owned by the page because Confirm & Lock submits it.
   *
   * The boxes live here beside the start-of-day pair rather than inside the
   * confirm dialog: both ends of the day are the same act of signing, and
   * splitting them across two places made the second one a surprise.
   */
  endControl: Control<NursePairValues>;
}

/* Text beside a 40px box: line-height matches the box, so it centres on the
   box and not on whatever error appears under it — the groups are top-aligned
   so a message under one box cannot shove its neighbours. */
const LABEL_SX = { fontSize: 12, fontWeight: 500, color: palette.text.secondary, lineHeight: '40px', whiteSpace: 'nowrap' };

const TIMESTAMP_SX = { ...LABEL_SX, fontWeight: 400 };

/** One group: its label, its two boxes and its note, reading left to right. */
const GROUP_SX = { display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'flex-start', gap: 1.5, minWidth: 0, flex: { xs: '1 1 100%', sm: '0 1 auto' } };

/* Top-aligned and wide enough for "RN 1 is required." on one line, so a
   message under one box neither pushes its neighbour nor wraps the band. */
const PAIR_SX = { display: 'flex', alignItems: 'flex-start', gap: 1, width: { xs: '100%', sm: 'auto' } };
const BOX_SX = { width: { xs: 'calc(50% - 4px)', sm: 124 } };

/** A signed pair, as the initials sat side by side with when they were given. */
function SignedPair({ first, second, at }: { first: string; second: string; at: string | null }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1 }}>
        {[first, second].map((initials, index) => (
          <Box
            key={index}
            sx={{
              minWidth: 56,
              px: 1.5,
              py: 0.75,
              borderRadius: '6px',
              border: `1px solid ${palette.neutral['10']}`,
              backgroundColor: palette.solid.white,
              fontSize: 14,
              fontWeight: 500,
              color: palette.text.primary,
              textAlign: 'center',
            }}
          >
            {initials || '—'}
          </Box>
        ))}
      </Box>
      <Typography sx={TIMESTAMP_SX}>{formatDateTime(at)}</Typography>
    </Box>
  );
}

/**
 * The two-nurse count verification, above the sheet it signs.
 *
 * Start of day is signed here; end of day is signed inside Confirm & Lock,
 * because locking the sheet and signing it out are the same act.
 *
 * This band **prints** — unlike the button row above it. The paper is the thing
 * that carries the signatures, so it is not wrapped in the page's `noPrintSx`.
 */
export default function CountVerificationBand({
  verification,
  hasLines,
  sheetLocked,
  onVerifyStart,
  onVerifyEnd,
  endControl,
}: CountVerificationBandProps) {
  const {
    control,
    handleSubmit,
    trigger,
    formState: { isSubmitting },
  } = useForm<NursePairValues>({
    resolver: zodResolver(nursePairSchema),
    defaultValues: EMPTY_NURSE_PAIR,
    // Reactive, not just initial: the sheet is refetched after every save, and
    // a signed pair has to read back into its own boxes to stay correctable.
    values: { nurse1: verification.startNurse1, nurse2: verification.startNurse2 },
    mode: 'onTouched',
  });

  /*
   * Keyed off the names, not just the timestamp: if the server sent initials
   * back they were signed, and the band's job is to show what is on record. A
   * row carrying names but no stamp would otherwise render an empty form over
   * the top of real data.
   */
  const startSigned =
    verification.startConfirmedAt !== null || verification.startNurse1 !== '';
  const endSigned = verification.endConfirmedAt !== null || verification.endNurse1 !== '';

  const submit = handleSubmit(async (values) => {
    await onVerifyStart({ nurse1: values.nurse1, nurse2: values.nurse2 });
  });

  const [isSavingEnd, setIsSavingEnd] = useState(false);

  /**
   * Both pairs, on one button. It re-saves an already-signed pair too: the
   * initials stay editable until the sheet is locked, so a typo is corrected
   * here rather than by reopening a locked sheet.
   *
   * Signing is not locking — Confirm & Lock, in the button row above, closes
   * the sheet.
   */
  const saveVerification = async () => {
    setIsSavingEnd(true);
    try {
      if (!(await trigger())) return;
      await submit();
      await onVerifyEnd();
    } catch {
      /* the page has already shown the error */
    } finally {
      setIsSavingEnd(false);
    }
  };

  return (
    <Box
      data-no-print
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        // One line: label, both signature groups and the action read across,
        // the way a signature strip does at the foot of a paper form. It wraps
        // rather than shrinking once there is no room for it. Top-aligned, so
        // an error under one pair of boxes does not shift everything else.
        alignItems: 'flex-start',
        gap: { xs: 2, md: 4 },
        mt: 1.5,
        // The table above fills the page; without this the band gets squashed
        // out of the flex column rather than sitting under it.
        flexShrink: 0,
        px: 2,
        py: 1.5,
        borderRadius: '8px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.secondary['10'],
      }}
    >
      {/* Its own line on a phone, so the two signature groups sit side by side
          beneath it rather than being squeezed against the label. */}
      <Box sx={{ flex: { xs: '1 1 100%', md: '0 0 auto' }, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ ...LABEL_SX, fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
          Count verification
        </Typography>

      </Box>

      <Box sx={GROUP_SX}>
        <Typography sx={LABEL_SX}>Start of day — two nurses</Typography>
        {sheetLocked ? (
          <SignedPair
            first={verification.startNurse1}
            second={verification.startNurse2}
            at={verification.startConfirmedAt}
          />
        ) : (
          // Boxes until the sheet is locked, whether or not they are signed —
          // a wrong initial is a correction, not a reason to reopen a sheet.
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
            <Box sx={PAIR_SX}>
              <Box sx={BOX_SX}>
                <RHFInput<NursePairValues>
                  name="nurse1"
                  control={control}
                  placeholder="RN 1"
                  autoComplete="off"
                  bgWhite
                  ariaLabel="Start of day, first nurse"
                />
              </Box>
              <Box sx={BOX_SX}>
                <RHFInput<NursePairValues>
                  name="nurse2"
                  control={control}
                  placeholder="RN 2"
                  autoComplete="off"
                  bgWhite
                  ariaLabel="Start of day, second nurse"
                />
              </Box>
            </Box>
            {startSigned ? (
              <Typography sx={TIMESTAMP_SX}>
                {formatDateTime(verification.startConfirmedAt)}
              </Typography>
            ) : null}
          </Box>
        )}
      </Box>

      <Box sx={GROUP_SX}>
        <Typography sx={LABEL_SX}>End of day — two nurses</Typography>
        {sheetLocked ? (
          <SignedPair
            first={verification.endNurse1}
            second={verification.endNurse2}
            at={verification.endConfirmedAt}
          />
        ) : (
          // Saved by Save verification; Confirm & Lock overwrites them with the
          // pair it is given, because locking and signing out are one act.
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5 }}>
            <Box sx={PAIR_SX}>
              <Box sx={BOX_SX}>
                <RHFInput<NursePairValues>
                  name="nurse1"
                  control={endControl}
                  placeholder="RN 1"
                  autoComplete="off"
                  bgWhite
                  ariaLabel="End of day, first nurse"
                />
              </Box>
              <Box sx={BOX_SX}>
                <RHFInput<NursePairValues>
                  name="nurse2"
                  control={endControl}
                  placeholder="RN 2"
                  autoComplete="off"
                  bgWhite
                  ariaLabel="End of day, second nurse"
                />
              </Box>
            </Box>
            <Typography sx={TIMESTAMP_SX}>
              {endSigned ? formatDateTime(verification.endConfirmedAt) : 'Not signed yet.'}
            </Typography>
          </Box>
        )}
      </Box>

      {/* The band's own action, at the bottom right — away from the boxes, so it
          is not mistaken for a third field. `ml: auto` at every width, so a
          wrapped phone layout puts it on the right too rather than under the
          label. */}
      {!sheetLocked ? (
        <Box
          sx={{
            ml: 'auto',
            alignSelf: 'flex-start',
            '& button': { minHeight: { xs: 44, sm: 'auto' } },
          }}
        >
          {/* `outline`, the same as Confirm & Lock in the row above: this saves
              a signature, it does not close the sheet, so it should not be the
              loudest thing on the page. */}
          <PermissionGate permission="inventory.reconcile">
            <CustomButton
              variant="outline"
              loading={isSubmitting || isSavingEnd}
              disabled={!hasLines}
              onClick={() => void saveVerification()}
            >
              Save verification
            </CustomButton>
          </PermissionGate>
        </Box>
      ) : null}
    </Box>
  );
}
