import { Box, Skeleton, Typography } from '@mui/material';
import { useState } from 'react';
import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { describeApiError } from '../../../lib/api-error';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { getSchedulingAppointmentsTriageFormRetrieveQueryKey, schedulingVisitNotesSignDestroy } from '../../../sdk/scheduling-triage';
import WithdrawSignatureDialog from '../../encounters/components/visit-note/withdraw-signature-dialog';
import dayjs from '../../../lib/dayjs';
import {
  DataTable, MaterialSymbol, Paginator, PillTabs, SortableHeader, TruncatedText, UserAvatar,
  type DataTableColumn,
} from '../../../components/common';
import { DATE_FORMAT, TIME_FORMAT, formatDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { ActionMenu, type ActionMenuItem } from '../../../components/common/action-menu';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import type { PermissionRequirement } from '../../navbar/nav-items';
import type { CareTypeEnum, EncounterWorklistRow } from '../../../sdk/schemas';
import { clinicTime } from '../data/clinic-time';
import type { EncounterSortKey, EncounterTab, useEncountersTable } from '../hooks/use-encounters-table';
import CareTypeChip from './care-type-chip';

const DASH = '—';

const SEX_SHORT: Record<string, string> = { FEMALE: 'F', MALE: 'M', INTERSEX: 'I' };

/** Unsigned (grey) / Signed (green) — a pill readable at a glance down the column. `label` renames it (Open / Closed). */
export function EncounterStatusChip({ signed, label }: { signed: boolean; label?: string }) {
  const tone = signed
    ? { text: palette.positive['70'], fill: palette.positive['01'], ring: palette.positive['05'] }
    : { text: palette.neutral['70'], fill: palette.neutral['05'], ring: palette.neutral['20'] };
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex', alignItems: 'center',
        px: 1.25, py: 0.375, borderRadius: '999px', fontSize: 12, fontWeight: 600, lineHeight: 1.4, whiteSpace: 'nowrap',
        color: tone.text, backgroundColor: tone.fill, border: `1px solid ${tone.ring}`,
      }}
    >
      {label ?? (signed ? 'Signed' : 'Unsigned')}
    </Box>
  );
}

function columns(
  open: (row: EncounterWorklistRow) => void,
  unlock: (row: EncounterWorklistRow) => void,
  can: (required?: PermissionRequirement) => boolean,
  encounters: ReturnType<typeof useEncountersTable>,
): DataTableColumn<EncounterWorklistRow>[] {
  const sortable = (label: string, key: EncounterSortKey) => (
    <SortableHeader label={label} direction={encounters.directionFor(key)} onToggle={() => encounters.toggleSort(key)} />
  );
  return [
    {
      id: 'patient',
      label: sortable('Patient Name', 'patient'),
      width: '16%',
      render: (row) => {
        const [first, ...rest] = row.visit.patient.name.split(' ');
        const age = row.visit.patient.dob ? dayjs().diff(row.visit.patient.dob, 'year') : null;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            <UserAvatar firstName={first} lastName={rest.join(' ')} size={28} />
            <Box sx={{ minWidth: 0 }}>
              <TruncatedText text={row.visit.patient.name} sx={{ fontSize: 13.5, fontWeight: 500, color: palette.primary['80'] }} />
              <TruncatedText
                text={[row.visit.patient.dob && formatDate(row.visit.patient.dob), age !== null && `${age} yrs`, SEX_SHORT[row.visit.patient.sex] ?? row.visit.patient.sex]
                  .filter(Boolean).join(' · ')}
                sx={{ fontSize: 11.5, color: palette.text.secondary }}
              />
            </Box>
          </Box>
        );
      },
    },
    {
      id: 'type',
      label: 'Appointment Type',
      width: '11%',
      render: (row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <Box
            component="span"
            sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: row.visit.appointment_type?.color_code || palette.neutral['20'] }}
          />
          <Box sx={{ minWidth: 0 }}>
            <TruncatedText text={row.visit.appointment_type?.name ?? DASH} sx={{ fontSize: 13.5, color: palette.text.primary }} />
          </Box>
        </Box>
      ),
    },
    {
      id: 'care',
      label: 'Care Type',
      width: '9%',
      render: (row) => (row.visit.care_type ? <CareTypeChip careType={row.visit.care_type as CareTypeEnum} /> : DASH),
    },
    {
      id: 'service',
      label: sortable('Date of Service', 'start_datetime'),
      width: '9%',
      render: (row) => {
        const start = clinicTime(row.visit.start_datetime, row.visit.timezone);
        return (
          <Box>
            <TruncatedText text={start.format(DATE_FORMAT)} sx={{ fontSize: 13.5, color: palette.text.primary }} />
            <TruncatedText text={start.format(TIME_FORMAT)} sx={{ fontSize: 11.5, color: palette.text.secondary }} />
          </Box>
        );
      },
    },
    { id: 'form', label: sortable('Note Type', 'form_name'), width: '10%', render: (row) => row.note_type || DASH },
    { id: 'updated', label: sortable('Updated', 'updated_at'), width: '9%', render: (row) => formatDate(row.updated_at) },
    {
      id: 'provider',
      label: sortable('Provider Name', 'provider'),
      width: '12%',
      render: (row) => (
        <Box sx={{ minWidth: 0 }}>
          <TruncatedText text={row.visit.provider.name} sx={{ fontSize: 13.5, color: palette.text.primary }} />
          <TruncatedText text={row.visit.provider.specialty} sx={{ fontSize: 11.5, color: palette.text.secondary }} />
        </Box>
      ),
    },
    // px, not %: the chip doesn't wrap, so a shrinking column clips it with an ellipsis.
    { id: 'status', label: 'Status', width: 120, render: (row) => <EncounterStatusChip signed={row.status === 'signed'} /> },
    {
      id: 'actions',
      label: 'Actions',
      align: 'center',
      width: 80,
      render: (row) => {
        const signed = row.status === 'signed';
        // A signed visit note can be unlocked for amendment; a procedure's reports are unlocked in the encounter.
        const candidates: (ActionMenuItem | false)[] = [
          can(['encounters.create_visit_note', 'schedule.view_encounters']) && {
            label: signed ? 'View Note' : 'Open Encounter',
            icon: <MaterialSymbol name={signed ? 'visibility' : 'edit'} size={18} />,
            onClick: () => open(row),
          },
          signed && row.kind !== 'procedure' && can('encounters.unlock_note') && {
            label: 'Unlock & Edit',
            icon: <LockOpenOutlinedIcon />,
            onClick: () => unlock(row),
          },
        ];
        const items = candidates.filter((item): item is ActionMenuItem => item !== false);
        return (
          <Box component="span" onClick={(e) => e.stopPropagation()}>
            {items.length > 0 && <ActionMenu ariaLabel={`Actions for ${row.visit.patient.name}`} items={items} />}
          </Box>
        );
      },
    },
  ];
}

const TABS = [
  { value: 'unsigned' as EncounterTab, label: 'Unsigned' },
  { value: 'signed' as EncounterTab, label: 'Signed' },
];

/**
 * Encounters (design `screens/scheduler.html?tab=visit-notes`) — every visit
 * note and procedure encounter the practice has, split by whether it has been signed.
 *
 * A note opens the editor while it is a draft and the filed copy once signed —
 * the same two screens Save & Sign moves between; a procedure opens its encounter.
 */
export default function EncountersPanel({ encounters }: { encounters: ReturnType<typeof useEncountersTable> }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showError, showSuccess, snackbar } = useSnackbar();
  const can = usePermissionCheck();
  // `from` carries the tab (`?tab=signed`), so the back arrow returns to it (KAN-1927).
  const open = (row: EncounterWorklistRow) => {
    const state = { state: { from: location.pathname + location.search } };
    if (row.kind === 'procedure') navigate(`/encounters/${row.visit.uuid}`, state);
    else navigate(`/encounters/visit/${row.visit.uuid}${row.status === 'signed' ? '/summary' : ''}`, state);
  };
  // Unlock & Edit: withdraw the signature (reason kept in the audit log), then open the draft in the editor.
  const [unlocking, setUnlocking] = useState<EncounterWorklistRow | null>(null);
  const withdraw = useMutation({
    mutationFn: ({ uuid, reason }: { uuid: string; reason: string }) => schedulingVisitNotesSignDestroy(uuid, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    }),
  });
  const onUnlock = async (reason: string) => {
    if (!unlocking) return false;
    try {
      await withdraw.mutateAsync({ uuid: unlocking.uuid, reason });
    } catch (error) {
      showError(describeApiError(error, 'The note could not be unlocked.'));
      return false;
    }
    showSuccess('Note unlocked — you can now edit it.');
    queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).includes('/encounters') });
    // KAN-2508: drop the cached signed note so the editor loads the draft (Save & Sign), not the signed copy (Withdraw).
    queryClient.removeQueries({ queryKey: getSchedulingAppointmentsTriageFormRetrieveQueryKey(unlocking.visit.uuid) });
    navigate(`/encounters/visit/${unlocking.visit.uuid}`, { state: { from: location.pathname + location.search } });
    return true;
  };

  return (
    <>
      <Box sx={{ pb: 1.5 }}>
        <PillTabs value={encounters.tab} options={TABS} onChange={encounters.setTab} ariaLabel="Encounter signature state" />
      </Box>
      <DataTable<EncounterWorklistRow>
        fillHeight
        columns={columns(open, setUnlocking, can, encounters)}
        rows={encounters.rows}
        getRowKey={(row) => row.key}
        loading={encounters.isLoading}
        // Nine columns don't fit under ~1240px without every value ellipsized; below that the
        // table scrolls sideways (Actions stays pinned) rather than clipping the data.
        tableLayout="fixed"
        minWidth={1240}
        onRowClick={open}
        error={Boolean(encounters.errorMessage)}
        footer={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Typography sx={{ fontSize: 12.5, color: palette.text.secondary, flexShrink: 0 }}>
              {encounters.countsLoading
                ? <Skeleton width={200} />
                : `${encounters.unsigned} awaiting signature · ${encounters.signed} signed`}
            </Typography>
            {/* Phone: cancel the pager's own side padding so its count and rows-per-page fit on one row, aligned with the summary. */}
            <Box sx={{ flex: 1, minWidth: 240, mx: { xs: -1.5, sm: 0 } }}>
              <Paginator
                page={encounters.page}
                totalPages={Math.max(1, Math.ceil(encounters.total / encounters.pageSize))}
                totalRecord={encounters.total}
                defaultSize={encounters.pageSize}
                onPageChange={(_, next) => encounters.setPage(next)}
                onRecordsPerPageChange={encounters.setPageSize}
                rowsPerPageOptions={[10, 25, 50, 100]}
              />
            </Box>
          </Box>
        }
      />
      {unlocking && (
        <WithdrawSignatureDialog
          signedName={unlocking.visit.provider.name}
          isSaving={withdraw.isPending}
          onClose={() => setUnlocking(null)}
          onWithdraw={onUnlock}
        />
      )}
      {snackbar}
    </>
  );
}
