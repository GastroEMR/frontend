import { useState } from 'react';
import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { mutator } from '../../../api/sdk-mutator';
import {
  CustomButton,
  CustomLabel,
  DataTable,
  Paginator,
  TimePickerField,
  listPageSx,
  listTableRegionSx,
  type DataTableColumn,
} from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { formatTime } from '../../../lib/formatters';
import { useInventoryMedicationsRetrieve } from '../../../sdk/inventory';
import { palette } from '../../../theme/palette';
import { DEFAULT_ROWS_PER_PAGE } from '../../settings';
import { formatStrength } from '../constants/inventory-constants';
import { fromApiMedication } from '../hooks/inventory-use-medications';

/** One procedure dose of the drug — `GET /inventory/medications/{uuid}/administrations/`. */
interface Administration {
  uuid: string;
  given_at: string;
  patient_uuid: string;
  patient_name: string;
  dose: string;
  /** Units recorded as Given (KAN-2605); null on a row older than the field (one dose). */
  given_count: number | null;
  given_by: string;
  wasted: boolean;
  waste_amount: string;
  waste_reason: string;
  waste_witness: string;
}

// ponytail: hand-written fetch; swap for the orval hook after the next `npm run sdk:gen`.
const useAdministrations = (medicationId: string, date: string) =>
  useQuery({
    queryKey: [`/api/inventory/medications/${medicationId}/administrations/`, { date }],
    queryFn: () =>
      mutator<{ data: Administration[] }>(
        `/api/inventory/medications/${medicationId}/administrations/?date=${date}`,
      ),
    enabled: !!medicationId,
  });

const dash = (value: string) => value || '—';
const clipSx = { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

const COLUMNS: DataTableColumn<Administration>[] = [
  { id: 'time', label: 'Time', width: '9%', render: (a) => formatTime(a.given_at) },
  {
    id: 'patient',
    label: 'Patient',
    width: '15%',
    cellSx: clipSx,
    render: (a) => (
      <Typography
        component={Link}
        to={`/patients/${a.patient_uuid}`}
        noWrap
        sx={{ fontSize: 14, color: palette.primary['80'], textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
      >
        {a.patient_name}
      </Typography>
    ),
  },
  { id: 'quantity', label: 'Quantity', width: '10%', render: (a) => dash(a.dose) },
  // The units recorded as Given (KAN-2605); a row older than the field was one dose.
  { id: 'givenCount', label: 'Given Count', width: '10%', render: (a) => a.given_count ?? 1 },
  { id: 'givenBy', label: 'Given By', width: '15%', cellSx: clipSx, render: (a) => dash(a.given_by) },
  { id: 'wastedCount', label: 'Wasted Count', width: '11%', render: (a) => (a.wasted ? dash(a.waste_amount) : '—') },
  { id: 'witness', label: 'Witness', width: '13%', cellSx: clipSx, render: (a) => (a.wasted ? dash(a.waste_witness) : '—') },
  { id: 'reason', label: 'Reason', width: '17%', cellSx: clipSx, render: (a) => (a.wasted ? dash(a.waste_reason) : '—') },
];

/**
 * The patients behind one count line: every procedure dose of the drug on the
 * sheet's date (`?date=`, default today), from the encounters' Medication
 * administered logs. Opened from the drug's name on the count sheet.
 */
export default function InventoryMedicationLogPage() {
  const navigate = useNavigate();
  const { uuid = '' } = useParams<{ uuid: string }>();
  const [searchParams] = useSearchParams();
  const date = searchParams.get('date') ?? dayjs().format('YYYY-MM-DD');

  const [time, setTime] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  const medicationQuery = useInventoryMedicationsRetrieve(uuid);
  const medication = medicationQuery.data ? fromApiMedication(medicationQuery.data.data) : null;
  const query = useAdministrations(uuid, date);

  // From the picked time onward; unpaged on the server, so filtered and paged here.
  const all = (query.data?.data ?? []).filter((a) => !time || a.given_at.slice(0, 5) >= time);
  const rows = all.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  return (
    <Box sx={listPageSx}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <IconButton
          aria-label="Back to inventory"
          onClick={() => navigate('/inventory')}
          sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
        >
          <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
        </IconButton>
        <Typography
          component="h1"
          sx={{ fontSize: { xs: 16, sm: 20 }, fontWeight: 600, color: palette.text.primary, minWidth: 0 }}
        >
          {medicationQuery.isLoading
            ? <Skeleton variant="text" width={220} />
            : medication
            ? `${medication.name} ${formatStrength(medication.strength, medication.unit)}`
            : 'Medication'}
        </Typography>
      </Box>

      <Box sx={{ alignSelf: { xs: 'flex-start', sm: 'flex-end' } }}>
        <CustomLabel label="Time" />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TimePickerField
            value={time}
            onChange={(next) => {
              setTime(next);
              setPage(0);
            }}
            width="160px"
            fontSize="14px"
            showClearIcon={false}
          />
          <CustomButton variant="text" disabled={!time} onClick={() => setTime('')}>
            Clear
          </CustomButton>
        </Box>
      </Box>

      <Box sx={listTableRegionSx}>
        <DataTable<Administration>
          columns={COLUMNS.filter((c) => c.id !== 'quantity')} // hidden for now; DataTable rescales the widths
          rows={rows}
          getRowKey={(a) => a.uuid}
          loading={query.isLoading}
          error={query.isError}
          filtered={!!time}
          tableLayout="fixed"
          minWidth={1000}
          fillHeight
          footer={
            <Paginator
              page={page}
              totalPages={Math.ceil(all.length / rowsPerPage)}
              totalRecord={all.length}
              defaultSize={rowsPerPage}
              onPageChange={(_event, next) => setPage(next)}
              onRecordsPerPageChange={(next) => {
                setRowsPerPage(next);
                setPage(0);
              }}
            />
          }
        />
      </Box>
    </Box>
  );
}
