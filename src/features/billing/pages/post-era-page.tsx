import { useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { useSnackbar } from '../../../hooks/use-snackbar';
import PostEra from '../components/remits/post-era';

/** `/billing/remits/:uuid/claims/:claimUuid/post` — Post ERA for one claim on a remit. */
export default function PostEraPage() {
  const { uuid = '', claimUuid = '' } = useParams<{ uuid: string; claimUuid: string }>();
  const { showSuccess, showError, snackbar } = useSnackbar();
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, minHeight: '100%' }}>
      <PostEra key={claimUuid} uuid={uuid} claimUuid={claimUuid} success={showSuccess} error={showError} />
      {snackbar}
    </Box>
  );
}
