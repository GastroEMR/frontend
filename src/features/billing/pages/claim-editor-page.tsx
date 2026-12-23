import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { useSnackbar } from '../../../hooks/use-snackbar';
import ClaimEditor, { ClaimCreator } from '../components/claims/claim-editor';
import { useBackTo } from '../hooks/use-back-to';

/** `/billing/claims/:uuid` — one claim, edited on a page of its own (W7); `new?appointment=` is Create Claim. */
export default function ClaimEditorPage() {
  const { uuid = '' } = useParams<{ uuid: string }>();
  const navigate = useNavigate();
  const { showSuccess, showError, snackbar } = useSnackbar();
  const [params] = useSearchParams();
  const appointment = params.get('appointment');
  const back = useBackTo('/billing?tab=claims');

  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, minHeight: '100%' }}>
      {uuid === 'new' && appointment ? (
        <ClaimCreator
          appointment={appointment}
          onBack={() => navigate('/billing?tab=unbilled')}
          onCreated={(created, message) => { showSuccess(message); navigate(`/billing/claims/${created}`, { replace: true }); }}
        />
      ) : (
        <ClaimEditor uuid={uuid} onBack={() => navigate(back.to)} onSaved={showSuccess} onError={showError} />
      )}
      {snackbar}
    </Box>
  );
}
