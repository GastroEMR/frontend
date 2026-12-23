import { ButtonBase, useMediaQuery, useTheme } from '@mui/material';
import { DataTable, Paginator, type DataTableColumn } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  useAppointmentAvailabilityTable,
  type ProviderFilter,
} from '../../hooks/appointment-hooks/appointment-use-availability-table';
import type { ProviderAvailability } from '../../types';
import { SortableHeader } from '../../../../components/common';

export interface AppointmentAvailabilityTableProps {
  /** Search text, owned by the page so one search box can serve every tab. */
  query: string;
  providerFilter: ProviderFilter;
  /** Opens a provider's own availability screen. */
  onSelect: (provider: ProviderAvailability) => void;
}

/**
 * Counts are zero-padded to two digits.
 *
 * Not decoration: the column is a list of small numbers read down the page, and
 * a fixed width means 2 and 11 line up on their units rather than the eye having
 * to re-find the column on every row.
 */
const padCount = (value: number) => String(value).padStart(2, '0');

/** Availability list — one row per provider, searched, sorted and paged by the API. */
export default function AppointmentAvailabilityTable({
  query,
  providerFilter,
  onSelect,
}: AppointmentAvailabilityTableProps) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const {
    rowsPerPage,
    visibleRows,
    totalRows,
    totalPages,
    page,
    isLoading,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
  } = useAppointmentAvailabilityTable(query, providerFilter);

  const columns: DataTableColumn<ProviderAvailability>[] = [
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Name"
          direction={directionFor('name')}
          onToggle={() => handleToggleSort('name')}
        />
      ),
      width: '20%',
      render: (row) => (
        // A link, not plain text: the row's point is getting to that provider's
        // own availability, and the name is what a user aims at.
        <ButtonBase
          onClick={() => onSelect(row)}
          sx={{
            font: 'inherit',
            fontWeight: 500,
            color: palette.primary['80'],
            borderRadius: '4px',
            px: 0.5,
            mx: -0.5,
            '&:hover': { textDecoration: 'underline' },
            '&.Mui-focusVisible': {
              outline: `2px solid ${palette.primary.main}`,
              outlineOffset: '-2px',
            },
          }}
        >
          {row.name}
        </ButtonBase>
      ),
    },
    {
      id: 'availabilitySlots',
      label: 'Availability Slots',
      width: '24%',
      align: 'center',
      // Not sortable: a column holding two distinct values is not an order
      // anyone reads a roster in, and the design marks only two columns sortable.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => padCount(row.availabilitySlots),
    },
    {
      id: 'blockDays',
      label: 'Block Days',
      width: '20%',
      align: 'center',
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => padCount(row.blockDays),
    },
    {
      id: 'lastUpdatedOn',
      label: (
        <SortableHeader
          label="Last Updated On"
          direction={directionFor('lastUpdatedOn')}
          onToggle={() => handleToggleSort('lastUpdatedOn')}
        />
      ),
      width: '18%',
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.lastUpdatedOn),
    },
    {
      id: 'updatedBy',
      label: 'Updated By',
      width: '18%',
      // The staff member who changed the setting, which is not the provider the
      // row is about — worth keeping the two columns visibly apart.
      render: (row) => row.updatedBy || '—',
    },
  ];

  return (
    <DataTable<ProviderAvailability>
      compactPhone
      columns={columns}
      rows={visibleRows}
      loading={isLoading}
      getRowKey={(row) => row.id}
      tableLayout="fixed"
      minWidth={isBelowSm ? 0 : 900}
      // Fills the page and pins the paginator, so the rows scroll between a
      // fixed header and a fixed footer instead of moving the page.
      fillHeight
      searched={!!query}
      filtered={providerFilter.length > 0}
      footer={
        <Paginator
          page={page}
          totalPages={totalPages}
          totalRecord={totalRows}
          defaultSize={rowsPerPage}
          onPageChange={handlePageChange}
          onRecordsPerPageChange={handleRowsPerPageChange}
        />
      }
    />
  );
}
