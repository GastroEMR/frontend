import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import {
  EdgeScroller,
  PillTabs,
  listPageSx,
  listTableRegionSx,
  listToolbarActionsSx,
  listToolbarSx,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import { palette } from '../../../theme/palette';
import Appeals from '../components/appeals/appeals';
import ArManagement from '../components/ar-management/ar-management';
import type { BillingTabProps } from '../components/billing-tab-props';
import CancelledAppointments from '../components/cancelled-appointments/cancelled-appointments';
import Claims from '../components/claims/claims';
import InvoiceTab from '../components/invoice/invoice';
import PatientCollection from '../components/patient-collection/patient-collection';
import Remits from '../components/remits/remits';
import UnbilledEncounters from '../components/unbilled-encounters/unbilled-encounters';

/* Left to right as the money moves: the encounter not yet billed, the claim
   sent to the payer, the remittance back on it, the invoice for what the payer
   left on the patient, and what is still outstanding across both. */
const TABS = [
  { value: 'unbilled', label: 'Unbilled Encounters', Component: UnbilledEncounters, permission: 'billing.view_unbilled' },
  { value: 'claims', label: 'Claims', Component: Claims, permission: 'billing.view_claims' },
  { value: 'remits', label: 'Remits', Component: Remits, permission: 'billing.view_remits' },
  { value: 'appeals', label: 'Denials & Appeals', Component: Appeals, permission: 'billing.view_claims' },
  { value: 'invoice', label: 'Invoice', Component: InvoiceTab, permission: 'billing.view_invoices' },
  { value: 'cancelled', label: 'Cancelled Appointments', Component: CancelledAppointments, permission: 'billing.view_invoices' },
  { value: 'ar', label: 'AR Management', Component: ArManagement, permission: 'billing.view_ar' },
  { value: 'collection', label: 'Patient Collection', Component: PatientCollection, permission: 'billing.view_patient_account' },
] as const satisfies readonly { value: string; label: string; Component: (props: BillingTabProps) => React.ReactNode; permission: string }[];

type BillingTab = (typeof TABS)[number]['value'];

/**
 * Billing — one worklist following a claim from the encounter to the money.
 *
 * The page owns the tab strip and an empty slot right of it; each tab renders
 * its own search, buttons and filter funnel into that slot (`BillingToolbar`),
 * because which of them exist depends on the tab and on what it has ticked.
 * The open tab lives in `?tab=` so a refresh or a shared link lands on it.
 * Every tab runs on the API (`/api/billing/…`); a tab the role cannot read is
 * not offered.
 */
export default function BillingMainPage() {
  const [params, setParams] = useSearchParams();
  const [actionsEl, setActionsEl] = useState<HTMLElement | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  // A page that saved and came back here (Add Invoice) hands over its message once.
  const location = useLocation();
  const navigate = useNavigate();
  const toast = (location.state as { toast?: string } | null)?.toast;
  useEffect(() => {
    if (!toast) return;
    showSuccess(toast);
    navigate({ search: location.search }, { replace: true, state: null });
  }, [toast, showSuccess, navigate, location.search]);

  // A tab the role cannot read is not offered (the nav item needs any one of them to open Billing at all).
  const can = usePermissionCheck();
  const tabs = TABS.filter((t) => can(t.permission));
  const active = tabs.find((t) => t.value === params.get('tab')) ?? tabs[0] ?? TABS[0];
  const openTab = (tab: string) => setParams({ tab }, { replace: true });

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        {/* Six tabs don't fit a phone or a narrow tablet: they scroll sideways
            behind edge chevrons, each label kept on one line. Idle labels are
            darker here than the shared track's grey, as the design has them. */}
        <EdgeScroller
          sx={{ flex: { xs: '1 1 100%', lg: '0 1 auto' }, minWidth: 0 }}
          contentSx={{ display: 'flex', '& .MuiToggleButton-root:not(.Mui-selected)': { whiteSpace: 'nowrap', color: palette.neutral['80'] }, '& .MuiToggleButton-root': { whiteSpace: 'nowrap' } }}
          fadeColor={palette.background.page}
          aria-label="Billing sections"
        >
          <PillTabs<BillingTab>
            value={active.value}
            options={tabs}
            onChange={openTab}
            ariaLabel="Billing sections"
          />
        </EdgeScroller>
        <Box ref={setActionsEl} sx={listToolbarActionsSx} />
      </Box>

      {/* On a phone the page scrolls instead, so the table keeps room for rows. */}
      <Box sx={{ ...(listTableRegionSx as object), mt: 2, minHeight: { xs: 560, md: 0 } }}>
        <active.Component
          key={active.value}
          actionsEl={actionsEl}
          success={showSuccess}
          error={showError}
          openTab={openTab}
        />
      </Box>

      {snackbar}
    </Box>
  );
}
