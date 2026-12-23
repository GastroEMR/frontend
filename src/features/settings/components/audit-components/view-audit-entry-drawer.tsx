import { Box, Typography } from '@mui/material';
import { formatDateTime } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  AUDIT_CATEGORY_META,
  AUDIT_OUTCOME_META,
} from '../../constants/audit-constants/audit-constants';
import type { AuditEntry } from '../../types';
import MasterDetailDrawer, { DetailRow, DetailSection } from '../settings-detail-drawer';
import SettingsToneChip from '../settings-tone-chip';

export interface ViewAuditEntryDrawerProps {
  /** The entry being read. `null` closes the drawer. */
  entry: AuditEntry | null;
  onClose: () => void;
}

/** One logged action, read-only — nobody can change the record after the fact. */
export default function ViewAuditEntryDrawer({ entry, onClose }: ViewAuditEntryDrawerProps) {
  return (
    <MasterDetailDrawer open={entry !== null} title="Audit Entry" onClose={onClose}>
      {/* `CustomDrawer` keeps its children mounted, so the body is guarded by
          the record — without it the fields blank out mid-animation. */}
      {entry && (
        <Box>
          <Box sx={{ pt: 0.5, pb: 1.5 }}>
            <Typography sx={{ fontSize: 18, fontWeight: 600, color: palette.text.primary }}>
              {entry.event}
            </Typography>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary, mb: 1 }}>
              {formatDateTime(entry.timestamp)}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <SettingsToneChip
                label={AUDIT_CATEGORY_META[entry.category].label}
                tone={AUDIT_CATEGORY_META[entry.category].tone}
              />
              <SettingsToneChip
                label={AUDIT_OUTCOME_META[entry.outcome].label}
                tone={AUDIT_OUTCOME_META[entry.outcome].tone}
              />
            </Box>
          </Box>

          <DetailSection title="Who">
            <DetailRow label="User">{`${entry.user_name} (${entry.user_login})`}</DetailRow>
            <DetailRow label="Role">{entry.role}</DetailRow>
            <DetailRow label="Source">{entry.source}</DetailRow>
            <DetailRow label="IP Address">{entry.ip_address}</DetailRow>
          </DetailSection>

          <DetailSection title="What">
            <DetailRow label="Resource">{entry.resource}</DetailRow>
            <DetailRow label="Patient">{entry.patient_name}</DetailRow>
            <DetailRow label="MRN">{entry.mrn}</DetailRow>
            {/* The error body on a failure, otherwise the event as a full sentence with its IDs. */}
            <DetailRow label="Event">{entry.details}</DetailRow>
          </DetailSection>
        </Box>
      )}
    </MasterDetailDrawer>
  );
}
