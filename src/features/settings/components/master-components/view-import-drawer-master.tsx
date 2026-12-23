import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';
import type { ImportBatch } from '../../../../sdk/schemas';
import MasterDetailDrawer, { DetailRow, DetailSection } from '../settings-detail-drawer';
import StatusChip from './master-status-chip';
import DownloadImportErrorsButton from './download-import-errors-button';
import { formatDateTime } from '../../../../lib/formatters';

export interface ViewImportDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  batch: ImportBatch | null;
  onClose: () => void;
}

/** The portal's one date-time format. */
const formatTimestamp = formatDateTime;

/**
 * Read-only detail view for a single import.
 *
 * No Edit action: the history is a log of what the upload endpoint did, not a
 * record set. The reason this exists at all is the failure message — the list
 * column clips it, and the whole sentence is exactly what the user needs when an
 * import is refused.
 */
export default function ViewImportDrawerMaster({ batch, onClose }: ViewImportDrawerProps) {
  return (
    <MasterDetailDrawer open={batch !== null} title="Import Details" onClose={onClose}>
      {batch && (
        <>
          <DetailSection title="File">
            <DetailRow label="File Name">
              <Box component="span" sx={{ fontWeight: 600, color: palette.primary['80'] }}>
                {batch.file_name}
              </Box>
            </DetailRow>

            {/* The backend's own label — the raw enum is never shown. */}
            <DetailRow label="Entity">{batch.entity_display}</DetailRow>

            <DetailRow label="Initiated">{formatTimestamp(batch.created_at)}</DetailRow>

            {/* Absent while an import is still being read, which is the one
                state where the difference is worth seeing. */}
            <DetailRow label="Completed">
              {batch.completed_at ? formatTimestamp(batch.completed_at) : ''}
            </DetailRow>

            {/* Already a display string from the API — full name, falling back
                to email, and empty if the account was since deleted. */}
            <DetailRow label="Uploaded By">{batch.user_name}</DetailRow>
          </DetailSection>

          <DetailSection title="Outcome">
            <DetailRow label="Status">
              <StatusChip status={batch.status} />
            </DetailRow>

            <DetailRow label="Total Records">{batch.total_records.toLocaleString()}</DetailRow>

            {/* Both counts are zero on a rejected import — the endpoint applies
                nothing at all — so they are still worth showing: they are the
                proof that nothing landed. */}
            <DetailRow label="Added">{batch.created_count.toLocaleString()}</DetailRow>

            <DetailRow label="Updated">{batch.updated_count.toLocaleString()}</DetailRow>

            {batch.failed_count > 0 && <DetailRow label="Failed">{batch.failed_count.toLocaleString()}</DetailRow>}

            {/* Rendered verbatim. The API's message already names the offending
                row and already ends with "Nothing was applied." — paraphrasing
                it would only get in the way. */}
            <DetailRow label="Message">
              {batch.message ? (
                <Typography
                  sx={{
                    fontSize: 14,
                    lineHeight: 1.6,
                    color: batch.status === 'FAIL' ? palette.negative.main : batch.status === 'PARTIAL' ? palette.warning['70'] : palette.text.primary,
                  }}
                >
                  {batch.message}
                </Typography>
              ) : (
                ''
              )}
            </DetailRow>

            {(batch.status === 'FAIL' || batch.status === 'PARTIAL') && (
              <DetailRow label="Failed Rows">
                <DownloadImportErrorsButton batch={batch} />
              </DetailRow>
            )}
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
