import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { useBackTo } from '../hooks/use-back-to';
import { InvoiceEditPage } from '../components/invoice/invoice-form';
import InvoiceView from '../components/invoice/invoice-view';

/**
 * `/billing/invoices/:uuid` — one invoice as a document (View); `…/edit` is the form on it.
 * A page that saved and came here (Add, Edit) hands over its message once.
 */
export default function InvoiceDetailPage({ edit = false }: { edit?: boolean }) {
  const { uuid = '' } = useParams<{ uuid: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { showSuccess, showError, snackbar } = useSnackbar();
  const toast = (location.state as { toast?: string } | null)?.toast;
  const { keep } = useBackTo('');
  useEffect(() => {
    if (!toast) return;
    showSuccess(toast);
    navigate(location.pathname, { replace: true, state: keep ?? null });
  }, [toast, showSuccess, navigate, location.pathname, keep]);

  const view = `/billing/invoices/${uuid}`;
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, minHeight: '100%' }}>
      {edit ? (
        <InvoiceEditPage
          key={uuid}
          uuid={uuid}
          onClose={() => navigate(view, { state: keep })}
          // Saved: back to the invoice, the message carried there.
          success={(message) => navigate(view, { replace: true, state: { toast: message, ...keep } })}
        />
      ) : (
        <InvoiceView key={uuid} uuid={uuid} success={showSuccess} error={showError} />
      )}
      {snackbar}
    </Box>
  );
}
