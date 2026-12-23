import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import {
  ConfirmationPopUp, CustomSearchFilter, DataTable, type DataTableColumn,
} from '../../../../components/common';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { describeApiError } from '../../../../lib/api-error';
import {
  MedicationDialog, fromApiMedication, toApiMedication, type Medication as InventoryMedication,
} from '../../../inventory';
import {
  getInventoryCountSheetListQueryKey, getInventoryMedicationsListQueryKey, useInventoryMedicationsCreate, useInventoryMedicationsDestroy, useInventoryMedicationsList, useInventoryMedicationsPartialUpdate,
} from '../../../../sdk/inventory';
import type { Medication } from '../../../../sdk/schemas';
import Action from '../row-action';
import { badgeToneSx, sectionCardSx, sectionTitleSx } from '../styles';
import { medicationCategoryLabel } from './add-medication-schema';

const dash = (v: string | null | undefined) => v || '—';

/** One column per Add Medication popup field, in the popup's order. */
const COLUMNS: DataTableColumn<Medication>[] = [
  { id: 'name', label: 'Medication Name', render: (m) => m.name },
  { id: 'strength', label: 'Strength', render: (m) => (m.strength == null ? '—' : String(Number(m.strength))) },
  { id: 'unit', label: 'Unit', render: (m) => dash(m.unit) },
  {
    id: 'category', label: 'Category',
    render: (m) => (m.category
      ? <Typography component="span" sx={badgeToneSx('neutral')}>{medicationCategoryLabel(m.category)}</Typography>
      : '—'),
  },
];

/**
 * Intra's Medication inventory tab (design): the practice's cart, searchable,
 * with "Add medication" into it. The cart is practice-wide — there is no
 * per-encounter list, so the design's "Remove from this encounter" is not
 * offered (ponytail: needs a per-encounter cart table if the practice wants it).
 */
export default function MedInventoryTab({ onSuccess, onError, addSignal = 0 }: {
  onSuccess: (m: string) => void;
  onError: (m: string) => void;
  /** Bump to open "Add medication" from the doc head's button (beside Print). */
  addSignal?: number;
}) {
  const [search, setSearch] = useState('');
  // The cart is asked once typing pauses, not per keystroke.
  const debounced = useDebouncedValue(search, 300);
  // Same pattern as LogPane: open until the bump is acknowledged on close.
  const [seenSignal, setSeenSignal] = useState(addSignal);
  const adding = addSignal !== seenSignal;
  // Held already converted: the dialog reseeds its form whenever `editing` changes identity.
  const [editing, setEditing] = useState<InventoryMedication | null>(null);
  const close = () => { setSeenSignal(addSignal); setEditing(null); };
  const [deleting, setDeleting] = useState<Medication | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const destroy = useInventoryMedicationsDestroy();
  const create = useInventoryMedicationsCreate();
  const update = useInventoryMedicationsPartialUpdate();
  const list = useInventoryMedicationsList({ search: debounced || undefined, page_size: 100, status: 1 });
  const rows = list.data?.data.results ?? [];
  const columns: DataTableColumn<Medication>[] = [...COLUMNS, {
    id: 'actions', label: 'Action', align: 'right',
    render: (m) => (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, whiteSpace: 'nowrap' }}>
        <Action label="Edit" icon="edit" onClick={() => setEditing(fromApiMedication(m))} />
        <Action label="Remove" icon="delete" danger onClick={() => { setDeleteError(null); setDeleting(m); }} />
      </Box>
    ),
  }];
  return (
    <Box component="section" sx={sectionCardSx}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, flexWrap: 'wrap' }}>
        <Typography component="h3" sx={sectionTitleSx}>Medication inventory</Typography>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ width: { xs: '100%', sm: 260 } }}>
          <CustomSearchFilter textData={{ placeholder: 'Search medications…' }} onSearch={setSearch} width="100%" />
        </Box>
      </Box>
      <DataTable
        columns={columns} rows={rows} getRowKey={(m) => m.uuid} loading={list.isPending}
        searched={!!search}
      />
      {/* Same Add/Edit popup as Inventory → count sheet, so a drug is managed the same way everywhere. */}
      <MedicationDialog
        open={adding || editing !== null} onClose={close} editing={editing}
        onSubmit={async (values) => {
          try {
            const data = toApiMedication(values);
            if (editing) await update.mutateAsync({ uuid: editing.id, data });
            else await create.mutateAsync({ data });
            await queryClient.invalidateQueries({ queryKey: getInventoryMedicationsListQueryKey() });
            await queryClient.invalidateQueries({ queryKey: getInventoryCountSheetListQueryKey() });
            onSuccess(editing ? 'Medication updated successfully.' : 'Medication added successfully.');
          } catch (e) {
            // Rethrown so the dialog stays open with the values intact.
            onError(describeApiError(e, 'The medication could not be saved.'));
            throw e;
          }
        }}
      />
      <ConfirmationPopUp
        open={deleting !== null} onClose={() => setDeleting(null)} loading={destroy.isPending} destructive
        title="Delete Medication?" confirmLabel="Delete" errorMessage={deleteError}
        message="Are you sure you want to delete this medication? Counts already filed against it are not affected."
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await destroy.mutateAsync({ uuid: deleting.uuid });
            await queryClient.invalidateQueries({ queryKey: getInventoryMedicationsListQueryKey() });
            setDeleting(null);
            onSuccess('Medication deleted successfully.');
          } catch (e) {
            // A drug already counted cannot be removed — the server's sentence stays in the dialog.
            setDeleteError(describeApiError(e, `${deleting.name} could not be deleted.`));
          }
        }}
      />
    </Box>
  );
}
