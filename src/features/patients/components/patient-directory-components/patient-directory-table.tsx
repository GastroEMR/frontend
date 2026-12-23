import type { ReactNode } from 'react';
import { Box, Link, useMediaQuery, type Theme } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { Link as RouterLink } from 'react-router-dom';
import {
  DataTable,
  SortableHeader,
  UserAvatar,
  type DataTableColumn,
} from '../../../../components/common';
import { formatDate, formatPhone } from '../../../../lib/formatters';
import { getPatientsAvatarRetrieveUrl } from '../../../../sdk/patients';
import { COVERAGE_CHIP, PATIENT_STATUS_TONE, PORTAL_ACCESS_TONE } from '../../constants/patient-directory-constants';
import { fullName } from '../../hooks/use-patients-table';
import type { Patient, PatientSortKey, SortDirection } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import { mutedSx, nameCellSx, nameSx } from './patient-directory-styles';

interface PatientDirectoryTableProps {
  rows: Patient[];
  searched: boolean;
  filtered: boolean;
  error: boolean;
  /** Skeleton rows while the page is being fetched. */
  loading?: boolean;
  directionFor: (key: PatientSortKey) => SortDirection | null;
  onToggleSort: (key: PatientSortKey) => void;
  /** Row click and the name link both open the chart. */
  onOpen: (patient: Patient) => void;
  footer: ReactNode;
}

export default function PatientDirectoryTable({
  rows,
  searched,
  filtered,
  error,
  loading,
  directionFor,
  onToggleSort,
  onOpen,
  footer,
}: PatientDirectoryTableProps) {
  // Phones: the table scrolls sideways, so every value shows whole instead of being cut with an ellipsis.
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  const unclipped = phone ? { overflow: 'visible', textOverflow: 'clip' } : {};

  const sortable = (key: PatientSortKey, label: string) => (
    <SortableHeader
      label={label}
      direction={directionFor(key)}
      onToggle={() => onToggleSort(key)}
    />
  );

  const columns: DataTableColumn<Patient>[] = [
    { id: 'mrn', label: sortable('mrn', 'MRN'), width: '8%', render: (p) => p.mrn },
    {
      id: 'name',
      label: sortable('name', 'Patient Name'),
      width: '18%',
      render: (p) => (
        <Box sx={nameCellSx}>
          <UserAvatar
            path={p.avatarUrl ? getPatientsAvatarRetrieveUrl(p.id) : null}
            version={p.avatarUrl}
            firstName={p.firstName}
            lastName={p.lastName}
            size={24}
          />
          {/* A real link, so middle-click opens the chart in a tab. */}
          <Link
            component={RouterLink}
            to={`/patients/${p.id}`}
            underline="hover"
            sx={{ ...(nameSx as object), ...unclipped }}
            onClick={(event) => event.stopPropagation()}
          >
            {p.sex ? `${fullName(p)} (${p.sex})` : fullName(p)}
          </Link>
        </Box>
      ),
    },
    {
      id: 'dob',
      label: sortable('dob', 'Date of Birth'),
      width: '13%',
      render: (p) => (
        <>
          {formatDate(p.dob)}{' '}
          <Box component="span" sx={mutedSx}>({dayjs().diff(p.dob, 'year')})</Box>
        </>
      ),
    },
    {
      id: 'phone',
      label: sortable('phone', 'Contact Details'),
      width: '12%',
      render: (p) => formatPhone(p.phone),
    },
    {
      id: 'lastAppointment',
      label: sortable('lastAppointment', 'Last Appointment'),
      width: '14%',
      render: (p) => formatDate(p.lastAppointment),
    },
    {
      id: 'insurance',
      label: sortable('insurance', 'Insurance'),
      width: '25%',
      render: (p) => {
        // KAN-1726: the payer (when there is one) with the Coverage chip beside it, so a row the
        // Coverage filter returns shows why it matched.
        // KAN-2560: no completed visit yet → just a dash, no chip, whatever onboarding picked.
        const chip = !p.lastAppointment ? undefined : COVERAGE_CHIP[p.coverageStatus];
        if (!chip) return p.insurance === '-' ? '—' : p.insurance; // same dash as Last Appointment
        const payer = p.insurance === '-' || p.insurance === 'Self Pay' ? '' : p.insurance;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            {payer && <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...unclipped }}>{payer}</Box>}
            <PatientToneChip label={chip.label} tone={chip.tone} />
          </Box>
        );
      },
    },
    {
      id: 'status',
      label: sortable('status', 'Status'),
      width: '10%',
      // Read-only here; the status is changed from the chart.
      render: (p) => <PatientToneChip label={p.status} tone={PATIENT_STATUS_TONE[p.status]} />,
    },
    {
      id: 'portal',
      label: 'Portal Access',
      width: '10%',
      render: (p) => <PatientToneChip label={p.portal} tone={PORTAL_ACCESS_TONE[p.portal]} />,
    },
  ];

  return (
    <DataTable<Patient>
      columns={columns}
      rows={rows}
      getRowKey={(p) => p.id}
      onRowClick={onOpen}
      minWidth={1100}
      tableLayout={phone ? 'auto' : 'fixed'}
      fillHeight
      loading={loading}
      searched={searched}
      filtered={filtered}
      error={error}
      footer={footer}
    />
  );
}
