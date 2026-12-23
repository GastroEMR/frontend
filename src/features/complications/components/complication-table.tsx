import type { ChangeEvent } from 'react';
// MUI's tooltip, not the `title` attribute: `title` is the browser's own black
// bubble, while this one picks up the theme's light styling (see `MuiTooltip`
// in `src/theme/index.ts`) — the same tooltip the code masters' tables use.
import { Tooltip, useMediaQuery, useTheme } from '@mui/material';
import {
  ACTIONS_COLUMN_WIDTH,
  DataTable,
  MaterialSymbol,
  Paginator,
  SortableHeader,
  type DataTableColumn,
  type SortDirection,
} from '../../../components/common';
import { ActionMenu } from '../../../components/common/action-menu';
import { clipText } from '../../../lib/formatters';
import { useItemGate } from '../../auth/hooks/use-permissions';
import { palette } from '../../../theme/palette';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { COMPLICATION_TYPE_META, formatOccurredOn, SEVERITY_META } from '../constants/complications-constants';
import type { Complication, ComplicationSortKey } from '../types';

export interface ComplicationTableProps {
  rows: Complication[];
  page: number;
  totalPages: number;
  totalRows: number;
  rowsPerPage: number;
  loading: boolean;
  searched?: boolean;
  filtered?: boolean;
  error?: boolean;
  directionFor: (key: ComplicationSortKey) => SortDirection | null;
  onToggleSort: (key: ComplicationSortKey) => void;
  onPageChange: (event: ChangeEvent<unknown> | null, page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  onView: (row: Complication) => void;
  onEdit: (row: Complication) => void;
  onDelete: (row: Complication) => void;
}

const ellipsis = { maxWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } as const;

/**
 * Patient and Physician come only on a row mirrored from an encounter; a row
 * typed here links to no case, so there is nobody to name — a dash.
 */
const NOT_LINKED = '—';

/** The log: one row per complication, newest first. */
export default function ComplicationTable(props: ComplicationTableProps) {
  const { directionFor, onToggleSort } = props;
  const gate = useItemGate();
  const isPhone = useMediaQuery(useTheme().breakpoints.down('sm'));

  // `tableLayout="fixed"` distributes by width, so every column declares one.
  const columns: DataTableColumn<Complication>[] = [
    {
      id: 'date', width: 130,
      label: <SortableHeader label="Date" direction={directionFor('occurred_on')} onToggle={() => onToggleSort('occurred_on')} />,
      render: (row) => formatOccurredOn(row.occurred_on),
    },
    { id: 'patient', label: 'Patient', width: '14%', cellSx: ellipsis, render: (row) => row.patient_name || NOT_LINKED },
    { id: 'procedure', label: 'Procedure', width: '14%', cellSx: ellipsis, render: (row) => row.procedure_name },
    { id: 'provider', label: 'Provider', width: '14%', cellSx: ellipsis, render: (row) => row.physician_name || NOT_LINKED },
    {
      id: 'type', label: 'Complication', width: '18%',
      // "Other" says nothing on its own — what it was rides in the tooltip.
      render: (row) => {
        const chip = <SettingsToneChip label={COMPLICATION_TYPE_META[row.complication_type].label} tone={COMPLICATION_TYPE_META[row.complication_type].tone} outlined />;
        return row.other_type ? (
          <Tooltip title={row.other_type} placement="top-start" enterDelay={400}>
            <span>{chip}</span>
          </Tooltip>
        ) : chip;
      },
    },
    {
      id: 'severity', label: 'Severity', width: 120,
      // Blank on the API when nobody graded it; the read type says otherwise.
      render: (row) => (row.severity && SEVERITY_META[row.severity] ? <SettingsToneChip label={SEVERITY_META[row.severity].label} tone={SEVERITY_META[row.severity].tone} outlined /> : '—'),
    },
    {
      id: 'notes', label: 'Notes', width: '22%', cellSx: ellipsis,
      render: (row) => (row.notes ? (
        <Tooltip title={row.notes} placement="top-start" enterDelay={400}>
          <span>{clipText(row.notes, 60)}</span>
        </Tooltip>
      ) : '—'),
    },
    {
      id: 'actions', label: 'Action', width: ACTIONS_COLUMN_WIDTH, align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${COMPLICATION_TYPE_META[row.complication_type].label} · ${row.procedure_name}`}
          items={[
            { label: 'View', icon: <MaterialSymbol name="visibility" size={16} />, onClick: () => props.onView(row) },
            // A row mirrored from an encounter is edited / deleted through that encounter's log (KAN-1959).
            gate({ label: 'Edit', icon: <MaterialSymbol name="edit" size={16} />, onClick: () => props.onEdit(row) }, 'complications.edit_complication'),
            gate({ label: 'Delete', icon: <MaterialSymbol name="delete" size={16} />, color: palette.negative.main, onClick: () => props.onDelete(row) }, 'complications.delete_complication'),
          ]}
        />
      ),
    },
  ];

  return (
    <DataTable<Complication>
      columns={columns}
      compactPhone
      rows={props.rows}
      getRowKey={(row) => row.uuid}
      loading={props.loading}
      tableLayout="fixed"
      minWidth={isPhone ? 0 : 1100}
      fillHeight
      searched={props.searched}
      filtered={props.filtered}
      error={props.error}
      footer={
        <Paginator
          page={props.page}
          totalPages={props.totalPages}
          totalRecord={props.totalRows}
          defaultSize={props.rowsPerPage}
          onPageChange={props.onPageChange}
          onRecordsPerPageChange={props.onRowsPerPageChange}
        />
      }
    />
  );
}
