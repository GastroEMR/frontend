import { useMemo, useState, type FormEvent } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomDialog, CustomLabel, CustomMultiSelect } from '../../../../components/common';
import { useInventoryMedicationsList } from '../../../../sdk/inventory';
import { palette } from '../../../../theme/palette';
import { fromApiMedication, type Medication } from '../../../inventory';

interface AddMedicationOrdersDialogProps {
  /** Inventory drugs already on the patient's list — left out of the picker, never added twice. */
  onList: ReadonlySet<string>;
  onClose: () => void;
  /** Adds the picked drugs; throws to keep the dialog open with the picks. */
  onAdd: (picked: Medication[]) => Promise<void>;
}

/** The picker matches a pick by its label, so a drug's label carries its strength: two strengths of one drug stay apart. */
const labelOf = (m: Medication) => {
  const strength = m.strength == null || m.strength === '' ? '' : `${Number(m.strength)} ${m.unit}`.trim();
  return [m.name, strength && `(${strength})`].filter(Boolean).join(' ');
};

/**
 * Pick one or more of the inventory's active drugs for the patient's medication orders. Reads the inventory
 * only — nothing here changes the catalogue. Mounted only while open, so it always starts with no picks.
 */
export default function AddMedicationOrdersDialog({ onList, onClose, onAdd }: AddMedicationOrdersDialogProps) {
  // `page_size: 200` is the API's max page — the whole active catalogue in one read, no paging.
  const catalogue = useInventoryMedicationsList({ status: 1, page_size: 200, ordering: 'name' });
  const available = useMemo(
    () => (catalogue.data?.data.results ?? []).map(fromApiMedication).filter((m) => !onList.has(m.id)),
    [catalogue.data, onList],
  );
  const options = useMemo(() => available.map((m) => ({ key: m.id, value: labelOf(m) })), [available]);
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!picked.length) return;
    setSaving(true);
    setError(null);
    try {
      await onAdd(available.filter((m) => picked.includes(m.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The medications could not be added.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomDialog
      title="Add medications" open onClose={() => !saving && onClose()} width={{ xs: '100%', sm: 520 }}
      formProps={{ onSubmit: (e) => void submit(e), noValidate: true }}
      actions={(
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <CustomButton variant="outline" disabled={saving} onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" loading={saving} disabled={!picked.length}>
            {picked.length ? `Add ${picked.length} medication${picked.length === 1 ? '' : 's'}` : 'Add medications'}
          </CustomButton>
        </Box>
      )}
    >
      <CustomLabel label="Medications" />
      {catalogue.isPending
        ? <Skeleton variant="rectangular" height={40} sx={{ borderRadius: '8px' }} />
        : (
          <CustomMultiSelect
            options={options} value={picked} onChange={setPicked} disabled={saving}
            placeholder="Select"
          />
        )}
      {error && <Typography role="alert" sx={{ mt: 1.5, fontSize: 13, color: palette.negative.main }}>{error}</Typography>}
    </CustomDialog>
  );
}
