import { useState } from 'react';
import { Box, Typography, useMediaQuery, type SxProps, type Theme } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { ConfirmationPopUp, CustomButton, DataTable, Paginator, TruncatedText as ClippedText, type DataTableColumn } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { DATE_FORMAT, formatDate, formatPhone } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import PermissionGate from '../../auth/components/permission-gate';
import { isExpired, type useWaitlist } from '../hooks/use-waitlist';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import WaitlistEntryDialog from './waitlist-entry-dialog';
import WaitlistPriorityBadge from './waitlist-priority-badge';
import { windowFromApi } from '../data/waitlist-time';
import type { WaitlistRow } from '../types';
import { MSG } from '../constants/messages';

const DASH = '—';
const SUB = { fontSize: 12, color: palette.text.secondary } as const;
const shortDate = (iso: string) => dayjs(iso).format(DATE_FORMAT);
const timeLabel = (t: string) => dayjs(`2000-01-01T${t}`).format('h:mm A');

/** `TruncatedText`'s phone stand-in: the same line, never clipped. */
function FullText({ text, sx }: { text: string; sx?: SxProps<Theme> }) {
  return <Box sx={{ ...(sx as object), whiteSpace: 'nowrap' }}>{text}</Box>;
}

interface WaitlistPanelProps {
  waitlist: ReturnType<typeof useWaitlist>;
  searchTerm: string;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}

/**
 * The Wait List tab (design): standing requests, not bookings — what they want
 * and the window they can take it in. Sorted urgent → soon → routine, then
 * longest waiting. Entries are added from the booking form's "Add to wait
 * list", and leave the list when a slot is booked for them.
 */
export default function WaitlistPanel({ waitlist, searchTerm, onError, onSuccess }: WaitlistPanelProps) {
  const [editing, setEditing] = useState<WaitlistRow | null>(null);
  const [removing, setRemoving] = useState<WaitlistRow | null>(null);
  // Phones: the table scrolls sideways, so cells show their whole value instead of an ellipsis.
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  const TruncatedText = phone ? FullText : ClippedText;

  const columns: DataTableColumn<WaitlistRow>[] = [
    {
      // No width: the one auto column soaks up the spare space, so the px Actions column (and its divider) stays tight.
      id: 'patient', label: 'Patient / MRN',
      render: (row) => (
        <Box>
          <TruncatedText
            text={`${row.patient.name}${row.patient.dob ? ` (${formatDate(row.patient.dob)})` : ''}`}
            sx={{ fontSize: 'inherit', fontWeight: 500, color: palette.text.primary }}
          />
          <TruncatedText text={`MRN ${row.patient.mrn}${row.patient.phone ? ` · ${formatPhone(row.patient.phone)}` : ''}`} sx={SUB} />
        </Box>
      ),
    },
    { id: 'activity', label: 'Activity', width: '17%', render: (row) => row.appointment_type?.name ?? DASH },
    { id: 'provider', label: 'Provider', width: '16%', render: (row) => row.provider?.name ?? 'Any provider' },
    {
      id: 'window', label: 'Available', width: '12%',
      render: (row) => {
        // Stored in UTC; shown on the app's clock.
        const window = windowFromApi(row);
        return (
          <Box>
            <TruncatedText text={`${shortDate(window.from)} – ${shortDate(window.to)}`} />
            {(window.start || window.end) && (
              <TruncatedText
                text={`${window.start ? timeLabel(window.start) : 'any'} – ${window.end ? timeLabel(window.end) : 'any'}`}
                sx={SUB}
              />
            )}
          </Box>
        );
      },
    },
    { id: 'priority', label: 'Priority', width: '7%', render: (row) => <WaitlistPriorityBadge priority={row.priority} /> },
    {
      id: 'status', label: 'Status', width: '7%',
      render: (row) =>
        isExpired(row) ? <SettingsToneChip tone="negative" label="Expired" /> : <SettingsToneChip tone="success" label="Waiting" />,
    },
    {
      id: 'waiting', label: 'Waiting', width: '9%',
      render: (row) => (
        <Box>
          <span>{dayjs(row.created_at).fromNow(true)}</span>
          <Typography sx={SUB}>since {shortDate(row.created_at)}</Typography>
        </Box>
      ),
    },
    {
      // Edit + Remove (~155px) + 32px cell padding: narrower and the fixed layout spills them past the edge.
      id: 'actions', label: 'Actions', align: 'center', width: 200,
      render: (row) => (
        <Box sx={{ display: 'inline-flex', gap: 1 }} onClick={(e) => e.stopPropagation()}>
          <PermissionGate permission="schedule.edit_waitlist_entry">
            <CustomButton variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</CustomButton>
          </PermissionGate>
          <PermissionGate permission="schedule.remove_waitlist_entry">
            <CustomButton variant="outline" size="sm" onClick={() => setRemoving(row)}>Remove</CustomButton>
          </PermissionGate>
        </Box>
      ),
    },
  ];

  return (
    <>
      <DataTable
        onRowClick={setEditing}
        columns={columns}
        rows={waitlist.rows}
        getRowKey={(row) => row.uuid}
        loading={waitlist.isLoading}
        // Fits a 1280px screen with the filter rail open (~866px): columns share the width and
        // long values wrap, rather than a fixed floor forcing a sideways scroll. Phones still scroll.
        tableLayout={phone ? 'auto' : 'fixed'}
        minWidth={860}
        fillHeight
        searched={!!searchTerm}
        error={!!waitlist.error}
        footer={
          <Paginator
            page={waitlist.page}
            totalPages={waitlist.totalPages}
            totalRecord={waitlist.totalRows}
            onPageChange={waitlist.handlePageChange}
            onRecordsPerPageChange={waitlist.handleRowsPerPageChange}
            defaultSize={waitlist.rowsPerPage}
          />
        }
      />

      <WaitlistEntryDialog
        entry={editing}
        onClose={() => setEditing(null)}
        onSave={(data) => waitlist.update(editing!.uuid, data).then(() => undefined)}
        onDone={(message) => { setEditing(null); onSuccess(message); }}
        onError={onError}
      />

      <ConfirmationPopUp
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        loading={waitlist.isSaving}
        destructive
        title="Remove Patient?"
        confirmLabel="Remove"
        message="Are you sure you want to remove this patient from the wait list? This action cannot be undone."
        onConfirm={async () => {
          if (!removing) return;
          try {
            await waitlist.remove(removing.uuid);
            setRemoving(null);
            onSuccess(MSG.waitlistRemoved);
          } catch (error) {
            onError(describeApiError(error, 'The entry could not be removed.'));
          }
        }}
      />
    </>
  );
}
