import { Box, ButtonBase, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { sessionFullName, sessionInitials } from '../../../auth/auth-storage';

/**
 * Design's staff-initials control: one press confirms who is recording
 * ("Confirm my initials — Maya Ortiz (MO)"), and it turns into the stamp. The value is the
 * session's own initials, never typed — a row is signed by whoever is logged in. The name is
 * only shown (KAN-2655): the row stores the initials.
 */
export default function ConfirmInitials({ value, onChange, error, disabled }: {
  value: string; onChange: (next: string) => void; error?: string; disabled?: boolean;
}) {
  const mine = sessionInitials();
  const name = sessionFullName();
  // A row reopened for edit may carry someone else's initials: the name is only put beside the session's own.
  const who = (initials: string) => (name && initials === mine ? `${name} (${initials})` : initials);
  const confirmed = Boolean(value);
  return (
    <Box>
      <ButtonBase
        disabled={disabled}
        onClick={() => onChange(confirmed ? '' : mine)}
        aria-pressed={confirmed}
        sx={{
          gap: 0.75, px: 1.5, minHeight: 40, borderRadius: '8px', fontSize: 13, fontWeight: 600,
          border: `1px solid ${error ? palette.negative.main : confirmed ? palette.positive['70'] : palette.neutral['20']}`,
          backgroundColor: confirmed ? palette.positive['01'] : palette.solid.white,
          color: confirmed ? palette.positive['70'] : palette.text.primary,
        }}
      >
        {confirmed ? <><MaterialSymbol name="check_circle" size={16} />{who(value)}</> : name ? `Confirm my initials — ${who(mine)}` : `Confirm my initials (${mine || '—'})`}
      </ButtonBase>
      <Typography sx={{ fontSize: 12, mt: 0.5, color: error ? palette.negative.main : palette.text.secondary }}>
        {error ?? (confirmed ? 'Identity confirmed' : 'Click to confirm your identity')}
      </Typography>
    </Box>
  );
}
