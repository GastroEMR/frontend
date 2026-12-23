import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton } from '../../../components/common';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { PRINT_PROCEDURE_FORMS } from '../constants/permissions';
import { badgeSx } from './styles';

interface DocFrameProps {
  /** The step's label. */
  title: string;
  /** The document or substep, shown after a divider. */
  subtitle?: string;
  role?: string;
  busy?: boolean;
  /** The PDF being built, if any — its button shows the spinner. */
  pdfAction?: 'print' | 'view' | 'download' | null;
  /** The green action at the head of a log (Record time, Add specimen…). */
  primary?: ReactNode;
  onPrint?: () => void;
  onView?: () => void;
  onDownload?: () => void;
  /** Buttons after Download PDF, on the same row (the checklist's Set / Use / Preview Default). */
  trailing?: ReactNode;
  /** A substep strip under the header row. */
  tabs?: ReactNode;
  alerts?: ReactNode;
  children: ReactNode;
  /** Footer hint on the left ("Checklist complete — nothing left to answer."). */
  hint?: ReactNode;
  actions?: ReactNode;
}

/** The working document's frame (design `encv__doc`): head row, optional tabs, alerts, body, footer. */
export default function DocFrame({ title, subtitle, role, busy, pdfAction, primary, onPrint, onView, onDownload, trailing, tabs, alerts, children, hint, actions }: DocFrameProps) {
  return (
    // A region, not `main`: the app layout already renders the page's one `main` landmark.
    <Box component="section" aria-label={title} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <Box sx={{ px: 1.5, pt: 1.25, pb: tabs ? 0 : 1.25, borderBottom: tabs ? 0 : `1px solid ${palette.neutral['10']}` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary, lineHeight: 1.3 }}>{title}</Typography>
            {subtitle && subtitle !== title && (
              <Typography sx={{ fontSize: 12, color: palette.text.secondary, pl: 1, borderLeft: `1px solid ${palette.neutral['20']}` }}>{subtitle}</Typography>
            )}
          </Box>
          {/* Phones: two even columns instead of ragged wrapping (three is too tight for "Download PDF"). */}
          <Box
            sx={{
              display: { xs: 'grid', sm: 'flex' },
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))' },
              alignItems: 'center',
              gap: 0.75,
              flexWrap: 'wrap',
              width: { xs: '100%', sm: 'auto' },
              '& button': { width: { xs: '100%', sm: 'auto' } },
            }}
          >
            {primary}
            {/* While a PDF is built the clicked button spins; the other two wait, so a second click cannot start a second build. */}
            {onPrint && <PermissionGate permission={PRINT_PROCEDURE_FORMS}><CustomButton variant="outline" size="sm" disabled={busy} loading={pdfAction === 'print'} onClick={onPrint}>Print</CustomButton></PermissionGate>}
            {onView && <PermissionGate permission={PRINT_PROCEDURE_FORMS}><CustomButton variant="outline" size="sm" disabled={busy} loading={pdfAction === 'view'} onClick={onView}>View PDF</CustomButton></PermissionGate>}
            {onDownload && <PermissionGate permission={PRINT_PROCEDURE_FORMS}><CustomButton variant="outline" size="sm" disabled={busy} loading={pdfAction === 'download'} onClick={onDownload}>Download PDF</CustomButton></PermissionGate>}
            {trailing}
            {role && <Typography component="span" sx={{ ...(badgeSx as object), gridColumn: '1 / -1', justifySelf: 'start' }}>{role}</Typography>}
          </Box>
        </Box>
        {tabs && <Box sx={{ pt: 1, pb: 1.25, overflowX: 'auto' }}>{tabs}</Box>}
      </Box>
      {tabs && <Box sx={{ borderBottom: `1px solid ${palette.neutral['10']}` }} />}
      {alerts}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 1.5 }}>{children}</Box>
      {(hint || actions) && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', px: 1.5, py: 1, borderTop: `1px solid ${palette.neutral['10']}` }}>
          <Box sx={{ fontSize: 12, color: palette.text.secondary, minWidth: 0 }}>{hint}</Box>
          {/* Equal columns, so the footer's buttons (Reschedule · Update checklist) share one width. */}
          <Box sx={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: 1, width: { xs: '100%', sm: 'auto' }, '& > * > button': { width: '100%' } }}>{actions}</Box>
        </Box>
      )}
    </Box>
  );
}
