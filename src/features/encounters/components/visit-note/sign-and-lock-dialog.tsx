import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { DATETIME_FORMAT } from '../../../../lib/formatters';
import {
  CustomButton, CustomDialog, CustomInput, MaterialSymbol, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { getSession } from '../../../auth/auth-storage';
import { signerLabel } from '../../data/format';
import { palette } from '../../../../theme/palette';
import { codingCautionSx, signatureBoxSx, signatureMarkSx, signatureMetaSx } from './visit-note-styles';

/**
 * Sign and Lock (design `screens/clinic-visit.html`) — the last step of Save &
 * Sign: the name that will print on the note, shown back as the mark it makes.
 *
 * The name is typed rather than read off the account, because what prints is
 * the signer's name AND their credentials ("Olivia Rhye, MD"), and an account
 * carries only the first. The account's name is what it opens on.
 */
export default function SignAndLockDialog({
  isSaving,
  error = null,
  onShowCoding,
  onClose,
  onSign,
}: {
  isSaving: boolean;
  /** Why the last Sign was refused (the visit's codes are missing), said inside the dialog. */
  error?: string | null;
  /** Closes the dialog on the note's Coding card, where the missing codes are entered. */
  onShowCoding?: () => void;
  onClose: () => void;
  onSign: (signedName: string) => void;
}) {
  const [name, setName] = useState(getSession()?.full_name ?? '');
  const signedName = name.trim();
  // The credential the saved signature will carry (KAN-2070), so the preview matches the note.
  const signedAs = signedName ? signerLabel(signedName, getSession()?.signer_role) : '—';

  return (
    <CustomDialog title="Sign and Lock" open onClose={onClose} width="34rem" overFlow="hidden" sx={compactDialogSx}>
      <Box sx={compactDialogBodySx}>
        <Typography sx={{ fontSize: 13, color: palette.text.secondary, mb: 1.5 }}>
          Signing locks this note in the chart.
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: '10px', mb: 1.5 }}>
          <Box>
            <Typography component="label" sx={{ fontSize: 12, color: palette.text.secondary, mb: 0.5, display: 'block' }}>
              Name <Box component="span" sx={{ color: palette.negative.main }}>*</Box>
            </Typography>
            <CustomInput
              name="signed-name"
              ariaLabel="Name"
              placeholder="Name and credentials"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Box>
          {/* What the note will carry, drawn as it will be drawn — so the
              signer checks the mark rather than the field they typed it in. */}
          <Box>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary, mb: 0.5 }}>Signature</Typography>
            <Box sx={signatureBoxSx}>
              <Typography sx={signatureMarkSx}>{signedName || '—'}</Typography>
              <Typography sx={signatureMetaSx}>Signed by {signedAs}</Typography>
              <Typography sx={signatureMetaSx}>{dayjs().format(DATETIME_FORMAT)}</Typography>
            </Box>
          </Box>
        </Box>
        {error && (
          <Box sx={{ ...codingCautionSx, justifyContent: 'space-between', flexWrap: 'wrap' }} role="alert">
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><MaterialSymbol name="warning" size={16} />{error}</Box>
            {onShowCoding && <CustomButton variant="text" size="sm" onClick={onShowCoding}>Go to Coding</CustomButton>}
          </Box>
        )}
      </Box>
      <Box sx={compactDialogFooterSx}>
        <CustomButton variant="text" onClick={onClose}>Cancel</CustomButton>
        <CustomButton variant="primary" loading={isSaving} disabled={!signedName} onClick={() => onSign(signedName)}>
          Sign &amp; Lock
        </CustomButton>
      </Box>
    </CustomDialog>
  );
}
