import { useState } from 'react';
import { Box, Tooltip, useMediaQuery, useTheme } from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import {
  ACTIONS_COLUMN_WIDTH,
  ConfirmationPopUp,
  DataTable,
  MaterialSymbol,
  Paginator,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  usePatientFlags,
  useOtherFlagNames,
} from '../../hooks/provider-hooks/provider-use-patient-flags';
import type { PatientFlag } from '../../types';
import { SortableHeader } from '../../../../components/common';
import { TruncatedText } from '../../../../components/common';
import PatientFlagDrawer from './patient-flag-drawer';
import { useItemGate } from '../../../auth/hooks/use-permissions';

export interface ProviderPatientFlagTabProps {
  /** Whether the page's Add New Patient Flag button has opened the drawer. */
  isCreateOpen: boolean;
  onCloseCreate: () => void;
}

/**
 * The Patient Flag tab: the list, and the drawer that creates and edits.
 *
 * Same arrangement as the Appointment Status tab — the Add button lives in the
 * page toolbar beside the tabs, so the page owns whether the drawer is open and
 * hands that down.
 */
export default function ProviderPatientFlagTab({
  isCreateOpen,
  onCloseCreate,
}: ProviderPatientFlagTabProps) {
  const gate = useItemGate();
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));

  const {
    visibleRows,
    page,
    totalPages,
    totalRows,
    rowsPerPage,
    isLoading,
    directionFor,
    handleToggleSort,
    handlePageChange,
    handleRowsPerPageChange,
    handleSubmit,
    handleDelete,
  } = usePatientFlags();

  const [editing, setEditing] = useState<PatientFlag | null>(null);
  const [deleting, setDeleting] = useState<PatientFlag | null>(null);

  const isDrawerOpen = isCreateOpen || editing !== null;

  const closeDrawer = () => {
    setEditing(null);
    onCloseCreate();
  };

  /* Every *other* flag's name, so editing one does not trip the duplicate check
   * over its own. Fetched whole rather than read off the current page — the
   * name that clashes may be sitting on page three. */
  const otherNames = useOtherFlagNames(editing?.id);

  const columns: DataTableColumn<PatientFlag>[] = [
    {
      id: 'name',
      label: (
        <SortableHeader
          label="Flag Name"
          direction={directionFor('name')}
          onToggle={() => handleToggleSort('name')}
        />
      ),
      width: '28%',
      cellSx: { maxWidth: 0 },
      render: (row) => <TruncatedText text={row.name} />,
    },
    {
      id: 'description',
      label: 'Description',
      width: '26%',
      cellSx: { maxWidth: 0 },
      // What the flag asks of whoever reads it — the reason the row exists;
      // clipped to one line like the name, with the rest in its tooltip.
      render: (row) =>
        row.description ? (
          <TruncatedText text={row.description} />
        ) : (
          <Box component="span" sx={{ color: palette.text.disabled }}>
            —
          </Box>
        ),
    },
    {
      id: 'color',
      label: 'Color',
      width: '10%',
      // The fill on its own: a flag carries one colour, and the name is already
      // in the column to its left.
      render: (row) => (
        <Tooltip title={row.color}>
          <Box
            component="span"
            aria-label={`Colour ${row.color}`}
            sx={{
              display: 'inline-block',
              width: 34,
              height: 18,
              borderRadius: '3px',
              backgroundColor: row.color,
              boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
            }}
          />
        </Tooltip>
      ),
    },
    {
      id: 'updatedDate',
      label: (
        <SortableHeader
          label="Updated Date"
          direction={directionFor('updatedDate')}
          onToggle={() => handleToggleSort('updatedDate')}
        />
      ),
      width: '13%',
      // Tabular figures so the dates line up on their separators down the column.
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.updatedDate),
    },
    {
      id: 'createdDate',
      label: (
        <SortableHeader
          label="Created Date"
          direction={directionFor('createdDate')}
          onToggle={() => handleToggleSort('createdDate')}
        />
      ),
      width: '13%',
      cellSx: { fontVariantNumeric: 'tabular-nums' },
      render: (row) => formatDate(row.createdDate),
    },
    {
      id: 'actions',
      label: 'Action',
      width: ACTIONS_COLUMN_WIDTH,
      align: 'right',
      render: (row) => (
        <ActionMenu
          ariaLabel={`Actions for ${row.name}`}
          items={[
            gate({ label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => setEditing(row) }, 'settings.manage_patient_flags'),
            gate({
              label: 'Delete',
              icon: <MaterialSymbol name="delete" size={16} />,
              color: palette.negative.main,
              onClick: () => setDeleting(row),
            }, 'settings.manage_patient_flags'),
          ]}
        />
      ),
    },
  ];

  return (
    <Box sx={{ height: '100%', minHeight: 0 }}>
      <DataTable<PatientFlag>
        columns={columns}
        rows={visibleRows}
        getRowKey={(row) => row.id}
        tableLayout="fixed"
        minWidth={isBelowSm ? 0 : 860}
        fillHeight
        loading={isLoading}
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

      {/* Keyed by the record so opening a different flag remounts the form with
          fresh defaults — and by open/closed for a new one, or the drawer
          (which stays mounted) would reopen on whatever was typed last time. */}
      <PatientFlagDrawer
        key={editing?.id ?? (isCreateOpen ? 'new' : 'closed')}
        open={isDrawerOpen}
        onClose={closeDrawer}
        editing={editing}
        existingNames={otherNames}
        onSubmit={(draft) => handleSubmit(draft, editing?.id ?? null)}
      />

      <ConfirmationPopUp
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void handleDelete(deleting.id);
          setDeleting(null);
        }}
        destructive
        confirmLabel="Delete"
        title="Delete Flag?"
        message="Are you sure you want to delete this flag? It will be removed from every patient carrying it."
      />
    </Box>
  );
}
