import { Box } from '@mui/material';
import { ConfirmationPopUp, MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';

/** The API's refusal code when the patient has an invoice with the collection agency. */
export const IN_COLLECTIONS_CODE = 'PATIENT_IN_COLLECTIONS';

/** Booking or rescheduling a patient in collections: a popup, not a toast, so it cannot be missed. Staff may still go ahead. */
export default function CollectionBlockDialog({ onProceed, onClose }: { onProceed: () => void; onClose: () => void }) {
  return (
    <ConfirmationPopUp
      open
      title="Patient in Collections"
      message={(
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, textAlign: 'center', py: 0.5 }}>
          <Box sx={{ width: 64, height: 64, borderRadius: '50%', bgcolor: palette.warning['01'], border: `1px solid ${palette.warning['02']}`, display: 'grid', placeItems: 'center' }}>
            <MaterialSymbol name="warning" size={38} color={palette.warning['50']} />
          </Box>
          <span>The account is in collection. Do you still want to schedule an appointment for this patient?</span>
        </Box>
      )}
      confirmLabel="Schedule Anyway"
      cancelLabel="Cancel"
      onConfirm={onProceed}
      onClose={onClose}
    />
  );
}
