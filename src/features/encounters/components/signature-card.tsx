import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { AuthedImage, CustomButton, CustomInput } from '../../../components/common';
import type { PermissionRequirement } from '../../navbar/nav-items';
import PermissionGate from '../../auth/components/permission-gate';
import { useCan } from '../../auth/hooks/use-permissions';
import { formatSignedAt, signerLabel } from '../data/format';
import { captionSx, signedLineSx, signedNameSx, helperSx } from './styles';

/**
 * A filed signature: "✓ Signed electronically by …", the drawn mark (or the typed name in script), and the caption
 * "{name}, {role} · {when}". One look for every document, the report and the patient's own mark.
 */
export function SignedStamp({ name, at, role, imagePath, imageAlt = 'Signature', signedBy }: {
  name: string; at?: string | null; role?: string | null; imagePath?: string | null; imageAlt?: string;
  /** A consent's "Signed by: Guardian (Parent)" line. */
  signedBy?: string;
}) {
  return (
    <Box>
      <Typography sx={signedLineSx}>✓ Signed electronically by {name}.</Typography>
      {signedBy && <Typography sx={captionSx}>{signedBy}</Typography>}
      {imagePath
        ? <AuthedImage path={imagePath} version={at ?? undefined} alt={imageAlt} sx={{ mt: 0.5, maxHeight: 90, maxWidth: 280, objectFit: 'contain' }} />
        : <Typography sx={signedNameSx}>{name}</Typography>}
      <Typography sx={captionSx}>{[signerLabel(name, role), formatSignedAt(at)].filter(Boolean).join(' · ')}</Typography>
    </Box>
  );
}

/**
 * The typed signature: the signed-in user's name (read-only — the server files the signature under that account,
 * so it cannot be changed here), the sign button beside it (Enter signs too), and one line saying what pressing it
 * will do. `actions` sits before the button (Sign again on a reopened card).
 */
export function SignerNameRow({ value, onSign, ready, signLabel, busy, disabled, actions, blockUntilReady = false, permission, blockedBy }: {
  value: string; onSign: () => void;
  /** Everything else is answered: pressing sign files it. */
  ready: boolean;
  signLabel: string; busy: boolean; disabled?: boolean; actions?: ReactNode;
  /** Keep the button shut until `ready` (the report); otherwise pressing it early marks what is missing (documents). */
  blockUntilReady?: boolean;
  /** The code the sign needs; without it the button is greyed with "Access denied". */
  permission: PermissionRequirement;
  /** An earlier step still to do: the button stays shut and this line says why. */
  blockedBy?: string;
}) {
  const name = value.trim();
  const shut = disabled || !name || (blockUntilReady && !ready) || Boolean(blockedBy);
  const allowed = useCan(permission);
  return (
    <Box sx={{ maxWidth: 640 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }} onKeyDown={(e) => { if (e.key === 'Enter' && !shut && allowed) onSign(); }}>
        <Box sx={{ flex: 1 }}>
          <CustomInput name="signed_name" placeholder="" value={value} disableField bgWhite ariaLabel="Signer name" onChange={() => {}} />
        </Box>
        {actions}
        <PermissionGate permission={permission}><CustomButton loading={busy} disabled={shut} onClick={onSign}>{signLabel}</CustomButton></PermissionGate>
      </Box>
      <Typography sx={{ ...helperSx, mt: 0.75 }}>
        {blockedBy ? `Not signed yet — ${blockedBy}`
          : !name ? 'Not signed yet — your account has no name on file.'
          : ready ? `Ready to sign as ${name} — press ${signLabel}, or Enter, to file it.`
            : 'Not signed yet — answer what is still outstanding first.'}
      </Typography>
    </Box>
  );
}
