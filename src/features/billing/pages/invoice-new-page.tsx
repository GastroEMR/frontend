import { useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { InvoicePage } from '../components/invoice/invoice-form';

/**
 * `/billing/invoices/new` — Add Invoice on a page of its own; `?appointment=` is Generate Invoice's
 * review of that visit. Saving opens the new invoice's page, its message carried there.
 */
export default function InvoiceNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const appointment = params.get('appointment');
  const cancelled = params.get('cancelled');
  const saved = useRef('');
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, minHeight: '100%' }}>
      <InvoicePage
        appointment={appointment}
        cancelled={cancelled}
        onClose={() => navigate(`/billing?tab=${cancelled ? 'cancelled' : appointment ? 'unbilled' : 'invoice'}`)}
        onCreated={([uuid]) => navigate(`/billing/invoices/${uuid}`, { replace: true, state: { toast: saved.current } })}
        success={(message) => { saved.current = message; }}
      />
    </Box>
  );
}
