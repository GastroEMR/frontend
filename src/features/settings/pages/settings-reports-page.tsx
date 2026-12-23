import { useState, type ReactNode } from 'react';
import { Box, IconButton } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { EdgeScroller, PillTabs } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import ComplicationsPage from '../../complications/pages/complications-page';
import { requiredFor } from '../../navbar/nav-items';
import { ReportActionsSlot } from '../../reports/components/report-actions-slot';
import TimeReportPage from '../../reports/pages/time-report-page';
import { TaskWorkspace } from '../../tasks';
import AuditLogPage from './audit-log-page';

/** Change request #43: the reports reached from Settings, one tab each. */
const TABS = [
  { value: 'time-reports', label: 'Time Reports' },
  { value: 'recall-reports', label: 'Recall Reports' },
  { value: 'audit-logs', label: 'Audit Logs' },
  { value: 'complications', label: 'Complications' },
] as const;
type Tab = (typeof TABS)[number]['value'];

const pageSx = { px: 2, py: 2, display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 } as const;
const toolbarSx = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexShrink: 0, mb: 1.5 } as const;
// A full row on a phone with its buttons kept right where they wrap under the search.
const actionsSx = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 1,
  minWidth: 0,
  flex: { xs: '1 1 100%', sm: '0 1 auto' },
} as const;
const bodySx = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } as const;

/**
 * Settings → Reports: Time Reports, Recall Reports and Audit Logs behind one tab strip, like Practice. Each tab is
 * the existing screen — the Time Report without the Reports rail, Task Management's recalls alone, the audit log —
 * so nothing is duplicated. A tab the role cannot open is left off (the same codes as its link on the card).
 */
export default function SettingsReportsPage() {
  const navigate = useNavigate();
  const { tab } = useParams<{ tab: string }>();
  const can = usePermissionCheck();
  const tabs = TABS.filter((t) => can(requiredFor(`/settings/reports/${t.value}`)));
  // The Time Report's controls portal into this toolbar, as they do into the Reports page head.
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  const active = tabs.find((t) => t.value === tab);
  if (!active) return <Navigate to={tabs.length ? `/settings/reports/${tabs[0].value}` : '/settings'} replace />;

  const head: ReactNode = (
    // A row of its own below md so the four tabs scroll (with edge chevrons) instead of the last one being cut off.
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: { xs: '1 1 100%', md: '0 1 auto' } }}>
      <IconButton aria-label="Back to settings" onClick={() => navigate('/settings')} sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}>
        <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
      </IconButton>
      <EdgeScroller sx={{ flex: '1 1 auto', minWidth: 0 }} contentSx={{ display: 'flex' }} fadeColor={palette.neutral['05']} aria-label="Reports">
        <PillTabs<Tab>
          value={active.value}
          options={tabs}
          onChange={(next) => navigate(`/settings/reports/${next}`)}
          ariaLabel="Reports"
          variant="segmented"
        />
      </EdgeScroller>
    </Box>
  );

  if (active.value === 'audit-logs') return <AuditLogPage head={head} />;
  if (active.value === 'complications') return <ComplicationsPage head={head} />;

  if (active.value === 'recall-reports') {
    return (
      <TaskWorkspace
        only="recalls"
        frame={({ actions, body }) => (
          <Box sx={pageSx}>
            <Box sx={toolbarSx}>
              {head}
              <Box
                sx={{
                  ...actionsSx,
                  // Phones: Filters and Add Recall split the row under the search
                  // edge to edge. Every wrapper down to the <button> (Badge,
                  // PermissionGate, CustomButton's div) widens too.
                  '@media (max-width:599.95px)': {
                    '& > :not(:first-child)': { flex: '1 1 0' },
                    '& > :not(:first-child) *:has(button), & > :not(:first-child) button': { width: '100%' },
                  },
                }}
              >
                {actions}
              </Box>
            </Box>
            <Box sx={bodySx}>{body}</Box>
          </Box>
        )}
      />
    );
  }

  return (
    <ReportActionsSlot.Provider value={slot}>
      <Box sx={pageSx}>
        {/* Screen-only, like the Reports page head: the Time Report prints its own sheet. */}
        <Box sx={toolbarSx} data-no-print>
          {head}
          <Box ref={setSlot} sx={actionsSx} />
        </Box>
        <Box sx={bodySx}>
          <TimeReportPage />
        </Box>
      </Box>
    </ReportActionsSlot.Provider>
  );
}
