import { Box, Typography } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { ACTIONS_COLUMN_WIDTH, DataTable, Paginator, PillTabs, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { DATE_FORMAT, formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import type { CareTypeEnum, EncounterHistory, EncounterTriage } from '../../../../sdk/schemas';
import { CareTypeChip, clinicTime, EncounterStatusChip } from '../../../schedule';
import { BLANK } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientProcedureEncounters, usePatientVisitNotes } from '../../hooks/use-patient-visit-notes';
import type { ChartPatient } from '../../types';
import { Clip, ModuleFrame } from './chart-primitives';
import { chartTableSx } from './patient-chart-styles';

const SUB = { fontSize: 12, color: palette.text.secondary } as const;

type VisitNotesTab = 'clinic' | 'procedures';

/**
 * Visit Notes: every encounter written for this patient, signed or not, in two
 * tabs — clinic visit notes, and procedure-day encounters (`/visit-notes/procedures`).
 * A row opens the encounter; its Back returns here (the tab rides in the path),
 * not to the Scheduler.
 */
export default function VisitNotesModule({ patient }: { patient: ChartPatient }) {
  const navigate = useNavigate();
  // The encounter pages read `from` to come back here rather than to the Scheduler.
  const from = { state: { from: useLocation().pathname } };
  const tab: VisitNotesTab = useParams<{ tab: string }>().tab === 'procedures' ? 'procedures' : 'clinic';
  const clinicPaging = useChartPage();
  const procedurePaging = useChartPage();
  const list = usePatientVisitNotes(patient.uuid, clinicPaging.params);
  const procedures = usePatientProcedureEncounters(patient.uuid, procedurePaging.params);
  const view = (row: EncounterTriage) => navigate(`/encounters/visit/${row.visit.uuid}/summary`, from);
  // The procedure page takes the appointment; it reopens the encounter on its current step (read-only once closed).
  const openProcedure = (row: EncounterHistory) => navigate(`/encounters/${row.appointment}`, from);

  const tabs = (
    <PillTabs
      value={tab}
      options={[
        { value: 'clinic', label: `Visit Notes (${list.count})` },
        { value: 'procedures', label: `Procedures (${procedures.count})` },
      ]}
      onChange={(next) => navigate(`/patients/${patient.uuid}/visit-notes${next === 'procedures' ? '/procedures' : ''}`)}
      ariaLabel="Visit note tabs"
      variant="track"
    />
  );

  const procedureColumns: DataTableColumn<EncounterHistory>[] = [
    {
      id: 'when',
      label: 'Procedure Date & Time',
      cellSx: { whiteSpace: 'nowrap' },
      render: (row) => {
        const start = clinicTime(row.start_datetime, row.timezone);
        return (
          <Box>
            <Typography sx={{ fontSize: 'inherit', fontWeight: 500 }}>{start.format(DATE_FORMAT)}</Typography>
            <Typography sx={SUB}>{start.format('hh:mm A')}</Typography>
          </Box>
        );
      },
    },
    { id: 'provider', label: 'Provider', render: (row) => <Typography sx={{ fontSize: 'inherit', fontWeight: 600 }}>{row.provider_name || BLANK}</Typography> },
    { id: 'procedure', label: 'Procedure', render: (row) => (row.procedure_name ? <Clip text={row.procedure_name} maxWidth={240} /> : BLANK) },
    {
      id: 'report',
      label: 'Report Signed',
      render: (row) => {
        const signed = row.reports.find((report) => report.signed_at);
        return signed ? (
          <Box>
            <Typography sx={{ fontSize: 'inherit' }}>{formatDate(signed.signed_at)}</Typography>
            {signed.signed_name && <Typography sx={SUB}>{signed.signed_name}</Typography>}
          </Box>
        ) : BLANK;
      },
    },
    { id: 'closed', label: 'Closed', render: (row) => (row.closed_at ? formatDate(row.closed_at) : BLANK) },
    {
      id: 'status',
      label: 'Status',
      render: (row) => <EncounterStatusChip signed={row.status === 'closed'} label={row.status === 'closed' ? 'Closed' : 'Open'} />,
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'right',
      width: ACTIONS_COLUMN_WIDTH,
      render: (row) => (
        <ActionMenu
          ariaLabel="Procedure encounter actions"
          items={[
            row.status === 'closed' || patient.locked
              ? { label: 'View Encounter', icon: <VisibilityOutlinedIcon />, onClick: () => openProcedure(row) }
              : { label: 'Continue Encounter', icon: <EditOutlinedIcon />, onClick: () => openProcedure(row) },
          ]}
        />
      ),
    },
  ];

  if (tab === 'procedures') {
    return (
      <ModuleFrame title="Visit Notes" hideTitle tabs={tabs}>
        <Box sx={chartTableSx}>
          <DataTable<EncounterHistory>
            fillHeight
            columns={procedureColumns}
            rows={procedures.rows}
            getRowKey={(row) => row.uuid}
            loading={procedures.isLoading}
            minWidth={1100}
            onRowClick={openProcedure}
            footerWhenEmpty
            footer={
              <Paginator
                page={procedurePaging.page}
                totalPages={Math.ceil(procedures.count / procedurePaging.rowsPerPage)}
                totalRecord={procedures.count}
                defaultSize={procedurePaging.rowsPerPage}
                onPageChange={procedurePaging.handlePageChange}
                onRecordsPerPageChange={procedurePaging.handleRowsPerPageChange}
              />
            }
          />
        </Box>
      </ModuleFrame>
    );
  }

  const columns: DataTableColumn<EncounterTriage>[] = [
    {
      id: 'when',
      label: 'Visit Date & Time',
      cellSx: { whiteSpace: 'nowrap' },
      render: (row) => {
        const start = clinicTime(row.visit.start_datetime, row.visit.timezone);
        return (
          <Box>
            <Typography sx={{ fontSize: 'inherit', fontWeight: 500 }}>{start.format(DATE_FORMAT)}</Typography>
            <Typography sx={SUB}>{start.format('hh:mm A')}</Typography>
          </Box>
        );
      },
    },
    {
      id: 'provider',
      label: 'Provider',
      render: (row) => (
        <Box>
          <Typography sx={{ fontSize: 'inherit', fontWeight: 600 }}>{row.visit.provider.name}</Typography>
          {row.visit.provider.specialty && <Typography sx={SUB}>{row.visit.provider.specialty}</Typography>}
        </Box>
      ),
    },
    {
      id: 'type',
      label: 'Type',
      render: (row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: row.visit.appointment_type?.color_code || palette.neutral['20'] }} />
          <Clip text={row.visit.appointment_type?.name ?? BLANK} maxWidth={200} />
        </Box>
      ),
    },
    // Care Type as the Appointments list shows it, so like-named visits tell apart (KAN-2040).
    { id: 'care_type', label: 'Care Type', render: (row) => (row.visit.care_type ? <CareTypeChip careType={row.visit.care_type as CareTypeEnum} /> : BLANK) },
    { id: 'form', label: 'Note Type', render: (row) => (row.form_name ? <Clip text={row.form_name} maxWidth={200} /> : BLANK) },
    {
      id: 'signed',
      label: 'Signed',
      render: (row) =>
        row.signed_at ? (
          <Box>
            <Typography sx={{ fontSize: 'inherit' }}>{formatDate(row.signed_at)}</Typography>
            {row.signed_name && <Typography sx={SUB}>{row.signed_name}</Typography>}
          </Box>
        ) : BLANK,
    },
    { id: 'status', label: 'Status', render: (row) => <EncounterStatusChip signed={row.status === 'signed'} /> },
    {
      id: 'actions',
      label: 'Actions',
      align: 'right',
      width: ACTIONS_COLUMN_WIDTH,
      render: (row) => (
        <ActionMenu
          ariaLabel="Visit note actions"
          items={[
            { label: 'View Encounter', icon: <VisibilityOutlinedIcon />, onClick: () => view(row) },
            ...(row.status === 'signed' || patient.locked
              ? []
              : [{ label: 'Continue Encounter', icon: <EditOutlinedIcon />, onClick: () => navigate(`/encounters/visit/${row.visit.uuid}`, from) }]),
          ]}
        />
      ),
    },
  ];

  return (
    <ModuleFrame title="Visit Notes" hideTitle tabs={tabs}>
      <Box sx={chartTableSx}>
        <DataTable<EncounterTriage>
          fillHeight
          columns={columns}
          rows={list.rows}
          getRowKey={(row) => row.uuid}
          loading={list.isLoading}
          minWidth={1100}
          onRowClick={view}
          footerWhenEmpty
          footer={
            <Paginator
              page={clinicPaging.page}
              totalPages={Math.ceil(list.count / clinicPaging.rowsPerPage)}
              totalRecord={list.count}
              defaultSize={clinicPaging.rowsPerPage}
              onPageChange={clinicPaging.handlePageChange}
              onRecordsPerPageChange={clinicPaging.handleRowsPerPageChange}
            />
          }
        />
      </Box>
    </ModuleFrame>
  );
}
