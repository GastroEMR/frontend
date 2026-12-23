import { Box, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { usePatientProfile } from '../profile/hooks/use-patient-profile';

/** What a patient reads when an invoice is with the collection agency — no agency name, no internal terms. */
export const COLLECTIONS_NOTICE =
  "Your account has been referred to a collection agency. Appointments can't be booked until the referred balance is paid.";

/** The Billing page's and the dashboard's notice: nothing at all unless the open chart is in collections. */
export default function CollectionsNotice() {
  const { profile } = usePatientProfile();
  if (!profile?.in_collections) return null;
  return (
    <Box
      role="alert"
      sx={{
        display: 'flex', alignItems: 'flex-start', gap: 1.25, p: 1.5, borderRadius: '8px',
        backgroundColor: palette.negative['01'], border: `1px solid ${palette.negative['05']}`,
      }}
    >
      <MaterialSymbol name="info" size={20} color={palette.negative['70']} />
      <Typography sx={{ fontSize: 14, lineHeight: 1.5, color: palette.negative['70'] }}>{COLLECTIONS_NOTICE}</Typography>
    </Box>
  );
}
