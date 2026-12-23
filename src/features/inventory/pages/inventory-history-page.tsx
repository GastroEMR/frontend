import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DataTable,
  Paginator,
  listPageSx,
  listTableRegionSx,
  listToolbarSx,
  type DataTableColumn,
} from '../../../components/common';
import { useInventoryMedicationsRetrieve, useInventoryMedicationsTracksList } from '../../../sdk/inventory';
import { formatDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { formatStrength } from '../constants/inventory-constants';
import { fromApiCountLine } from '../hooks/inventory-use-count-sheet';
import { fromApiMedication } from '../hooks/inventory-use-medications';
import { useState } from 'react';
import { DEFAULT_ROWS_PER_PAGE } from '../../settings';
import type { CountSheetRow } from '../types';

const numericCellSx = { fontVariantNumeric: 'tabular-nums' as const };

/** A signed figure, so short and over read differently. */
const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/**
 * One medication's count history, newest first.
 *
 * This is what answers "when did this drawer last fail to balance" without
 * opening twelve sheets. Read-only on purpose: a filed line is corrected on the
 * next day's sheet, never rewritten here.
 */
export default function InventoryHistoryPage() {
  const navigate = useNavigate();
  const { uuid = '' } = useParams<{ uuid: string }>();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);

  const medicationQuery = useInventoryMedicationsRetrieve(uuid);
  const tracksQuery = useInventoryMedicationsTracksList(uuid, {
    page: page + 1,
    page_size: rowsPerPage,
  });

  const medication = medicationQuery.data ? fromApiMedication(medicationQuery.data.data) : null;
  const rows = (tracksQuery.data?.data.results ?? []).map(fromApiCountLine);
  const totalRows = tracksQuery.data?.data.count ?? 0;

  const columns: DataTableColumn<CountSheetRow>[] = [
    {
      id: 'countDate',
      label: 'Date',
      width: '12%',
      cellSx: numericCellSx,
      render: (row) => formatDate(row.countDate),
    },
    { id: 'start', label: 'Start', width: '8%', align: 'right', cellSx: numericCellSx, render: (row) => row.startCount ?? '—' },
    { id: 'added', label: 'Added', width: '8%', align: 'right', cellSx: numericCellSx, render: (row) => row.added },
    { id: 'given', label: 'Given', width: '8%', align: 'right', cellSx: numericCellSx, render: (row) => row.given },
    { id: 'givenBy', label: 'Given By', width: '13%', cellSx: { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }, render: (row) => row.givenBy || '—' },
    { id: 'wasted', label: 'Wasted', width: '8%', align: 'right', cellSx: numericCellSx, render: (row) => row.wasted },
    { id: 'witness', label: 'Witness', width: '13%', cellSx: { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }, render: (row) => row.witness || '—' },
    { id: 'end', label: 'End', width: '8%', align: 'right', cellSx: numericCellSx, render: (row) => row.endCount ?? '—' },
    {
      id: 'discrepancy',
      label: 'Discrepancy',
      width: '10%',
      align: 'right',
      cellSx: numericCellSx,
      render: (row) =>
        row.discrepancy === null ? (
          '—'
        ) : (
          <Typography
            component="span"
            sx={{
              fontSize: 14,
              fontWeight: row.discrepancy === 0 ? 400 : 600,
              color: row.discrepancy === 0 ? palette.text.primary : palette.warning['70'],
            }}
          >
            {signed(row.discrepancy)}
          </Typography>
        ),
    },
    {
      id: 'note',
      label: 'Note',
      width: '12%',
      cellSx: { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' },
      render: (row) => row.note || '—',
    },
  ];

  return (
    <Box sx={listPageSx}>
      <Box sx={listToolbarSx}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <IconButton
            aria-label="Back to inventory"
            onClick={() => navigate('/inventory')}
            sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: 16, sm: 18 },
                fontWeight: 600,
                color: palette.text.primary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {medicationQuery.isLoading ? <Skeleton variant="text" width={180} /> : medication ? medication.name : 'Medication'}
            </Typography>
            {medicationQuery.isLoading ? (
              <Skeleton variant="text" width={140} sx={{ fontSize: 13, mt: 0.25 }} />
            ) : medication ? (
              <Typography sx={{ fontSize: 13, color: palette.text.secondary, mt: 0.25 }}>
                {formatStrength(medication.strength, medication.unit)} ·{' '}
                {medication.startCount} on the shelf
              </Typography>
            ) : null}
          </Box>
        </Box>
      </Box>

      <Box sx={listTableRegionSx}>
        <DataTable<CountSheetRow>
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id ?? row.countDate}
          loading={tracksQuery.isLoading}
          tableLayout="fixed"
          minWidth={1100}
          fillHeight
          error={tracksQuery.isError}
          footer={
            <Paginator
              page={page}
              totalPages={Math.ceil(totalRows / rowsPerPage)}
              totalRecord={totalRows}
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
