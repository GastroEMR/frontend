import { useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { useSnackbar } from '../../../hooks/use-snackbar';
import RemitDetails from '../components/remits/remit-details';

/** `/billing/remits/:uuid` — one remit (ERA) on a page of its own, posted from here. */
export default function RemitDetailsPage() {
  const { uuid = '' } = useParams<{ uuid: string }>();
  const { showSuccess, showError, snackbar } = useSnackbar();
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, minHeight: '100%' }}>
      <RemitDetails key={uuid} uuid={uuid} success={showSuccess} error={showError} />
      {snackbar}
    </Box>
  );
}
