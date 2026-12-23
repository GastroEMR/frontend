import { useMemo, useState } from 'react';
import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { ConfirmationPopUp, CustomButton, CustomLabel, DataTable, type DataTableColumn } from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { describeApiError } from '../../../../lib/api-error';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import PermissionGate from '../../../auth/components/permission-gate';
import { useItemGate } from '../../../auth/hooks/use-permissions';
import { MedicationDialog, toApiMedication, type Medication } from '../../../inventory';
import type { LogRow } from '../../constants/logs';
import { LOG_PERMISSION } from '../../constants/permissions';
import { useEncounterLog } from '../../hooks/use-encounter-log';
import { badgeToneSx } from '../styles';
import AddMedicationOrdersDialog from './add-medication-orders-dialog';

interface MedicationOrdersProps {
  encounter: EncounterDetail;
  readOnly: boolean;
  onError: (m: string) => void;
  onSuccess: (m: string) => void;
}

/** "2.000" → "2"; the unit has its own column. */
const strengthOf = (v: unknown) => (v == null || v === '' ? '—' : String(Number(v)));
const text = (v: unknown) => (typeof v === 'string' && v ? v : '—');

/** A line as the inventory's form reads a drug; `isActive` is the line's own Active / Discontinued. */
const asMedication = (r: LogRow): Medication => ({
  id: r.uuid, name: String(r.name), strength: r.strength == null ? null : String(r.strength), unit: typeof r.unit === 'string' ? r.unit : '',
  category: typeof r.category === 'string' ? r.category : '', startCount: 0, createdBy: '', isActive: r.status !== 'discontinued',
});

/**
 * The Orders page's medications: only the drugs picked for this patient (`med-orders` log), each Active until
 * discontinued. Add opens a dialog to pick several of the inventory's active drugs at once, Edit changes the patient's copy of a drug; Discontinue / Activate
 * change the patient's line only — the inventory catalogue is never touched from here. The list is the patient's,
 * so it reads the same from any of their encounters.
 */
export default function MedicationOrders({ encounter, readOnly, onError, onSuccess }: MedicationOrdersProps) {
  const log = useEncounterLog(encounter.uuid, 'med-orders');
  const gate = useItemGate();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<LogRow | null>(null);
  const [discontinuing, setDiscontinuing] = useState<LogRow | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = log.rows as LogRow[];
  const onList = useMemo(() => new Set(rows.map((r) => String(r.medication))), [rows]);
  const discontinued = (r: LogRow) => r.status === 'discontinued';

  const setStatus = async (r: LogRow, status: 'active' | 'discontinued') => {
    setBusy(true);
    try {
      await log.edit(r.uuid, { status });
      onSuccess(`${String(r.name)} ${status === 'active' ? 'marked active' : 'discontinued'}.`);
    } catch (error) {
      onError(describeApiError(error, `${String(r.name)} could not be updated.`));
    } finally {
      setBusy(false);
    }
  };

  /** One line per picked drug; a failure stops there so the dialog keeps the picks (those already added drop out of it). */
  const addAll = async (picked: Medication[]) => {
    for (const m of picked) {
      try {
        await log.add({ medication: m.id, status: 'active' });
      } catch (error) {
        throw new Error(describeApiError(error, `${m.name} could not be added.`), { cause: error });
      }
    }
    setAdding(false);
    onSuccess(picked.length === 1 ? `${picked[0].name} added.` : `${picked.length} medications added.`);
  };

  /** Edit: the patient's own copy of the drug (name, strength, unit, category, Active / Discontinued). */
  const saveEdit = async (row: LogRow, values: Parameters<typeof toApiMedication>[0]) => {
    const { name, strength, unit, category } = toApiMedication(values);
    try {
      await log.edit(row.uuid, { name, strength, unit, category, status: values.isActive ? 'active' : 'discontinued' });
      onSuccess(`${name} updated.`);
    } catch (error) {
      onError(describeApiError(error, `${String(row.name)} could not be updated.`));
      throw error; // keeps the dialog open with what was typed
    }
  };

  const columns: DataTableColumn<LogRow>[] = [
    { id: 'name', label: 'Medication Name', render: (r) => <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{String(r.name)}</Typography> },
    { id: 'category', label: 'Category', render: (r) => text(r.category) },
    { id: 'unit', label: 'Unit', render: (r) => text(r.unit) },
    { id: 'strength', label: 'Strength', render: (r) => strengthOf(r.strength) },
    {
      id: 'status', label: 'Status',
      render: (r) => (
        <Typography component="span" sx={badgeToneSx(discontinued(r) ? 'neutral' : 'positive')}>
          {discontinued(r) ? 'Discontinued' : 'Active'}
        </Typography>
      ),
    },
  ];
  if (!readOnly) {
    columns.push({
      id: 'actions', label: 'Action', align: 'right',
      render: (r) => (
        <ActionMenu
          ariaLabel={`Actions for ${String(r.name)}`}
          items={[
            gate({ label: 'Edit', disabled: busy, onClick: () => setEditing(r) }, LOG_PERMISSION['med-orders']),
            // A discontinued drug offers the way back instead.
            discontinued(r)
              ? gate({ label: 'Activate', disabled: busy, onClick: () => void setStatus(r, 'active') }, LOG_PERMISSION['med-orders'])
              : gate({ label: 'Discontinue', color: palette.negative.main, disabled: busy, onClick: () => setDiscontinuing(r) }, LOG_PERMISSION['med-orders']),
          ]}
        />
      ),
    });
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        <CustomLabel label="Medications" />
        {!readOnly && (
          <PermissionGate permission={LOG_PERMISSION['med-orders']}>
            <CustomButton size="sm" icon={<AddIcon sx={{ fontSize: 16 }} />} onClick={() => setAdding(true)}>Add</CustomButton>
          </PermissionGate>
        )}
      </Box>
      <DataTable
        columns={columns} rows={rows} getRowKey={(r) => r.uuid} minWidth={0}
        loading={log.isLoading} error={Boolean(log.error)} skeletonRows={4}
      />
      {adding && <AddMedicationOrdersDialog onList={onList} onClose={() => setAdding(false)} onAdd={addAll} />}
      {/* The inventory's own form, pointed at this patient's line: it saves here, never to the catalogue. */}
      <MedicationDialog
        open={editing !== null} editing={editing && asMedication(editing)} inactiveLabel="Discontinued"
        onClose={() => setEditing(null)} onSubmit={(values) => (editing ? saveEdit(editing, values) : Promise.resolve())}
      />
      <ConfirmationPopUp
        open={discontinuing !== null} onClose={() => setDiscontinuing(null)} loading={busy} destructive
        confirmLabel="Discontinue" title="Discontinue this medication?"
        message={`${String(discontinuing?.name ?? '')} will show as Discontinued for this patient. The inventory is not changed.`}
        onConfirm={() => { if (discontinuing) void setStatus(discontinuing, 'discontinued').then(() => setDiscontinuing(null)); }}
      />
    </Box>
  );
}
