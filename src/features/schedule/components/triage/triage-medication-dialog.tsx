import { useMemo, useState } from 'react';
import { Box, IconButton } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomInput, CustomSelect, MaterialSymbol, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { useInventoryMedicationsList } from '../../../../sdk/inventory';
import { palette } from '../../../../theme/palette';
import { TRIAGE_DOSES, TRIAGE_FREQUENCIES, TRIAGE_OTHER, type TriageMedication } from '../../constants/triage';
import { medFormSx, summaryTableSx, summaryWrapSx } from './triage-styles';

const EMPTY: TriageMedication = { medication: null, name: '', dose: '', frequency: '' };

interface PickOption { value: string; label: string }

const plain = (values: string[]): PickOption[] => values.map((value) => ({ value, label: value }));

/** A picker whose last row turns it into a text box. Picked from the list the
 *  value is the answer; under "Other" the value is whatever is typed, which is
 *  what keeps one fact from being recorded four ways. */
function PickOrType({
  label,
  placeholder,
  freePlaceholder,
  options,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  freePlaceholder: string;
  options: PickOption[];
  value: string;
  /** `typed` is true while the field is the "Other" text box. */
  onChange: (value: string, typed: boolean) => void;
}) {
  const [typing, setTyping] = useState(false);

  if (typing) {
    return (
      <CustomInput
        name={label}
        ariaLabel={label}
        placeholder={freePlaceholder}
        value={value}
        onChange={(e) => onChange(e.target.value, true)}
      />
    );
  }
  return (
    <CustomSelect
      name={label}
      ariaLabel={label}
      placeholder={placeholder}
      value={options.some((option) => option.value === value) ? value : ''}
      items={[...options, { value: TRIAGE_OTHER, label: 'Other' }]}
      enableDeselect={false}
      onChange={(e) => {
        if (e.target.value === TRIAGE_OTHER) { setTyping(true); onChange('', true); return; }
        onChange(e.target.value, false);
      }}
    />
  );
}

/**
 * Current Medication (design: the drawer's second window).
 *
 * The list lives here and only here — one place for a row to be read and
 * removed, so the drawer can never disagree with the window about what has
 * been recorded. What the drawer shows while this is shut is the count and
 * the names.
 *
 * The three answers are picked rather than typed: a name typed at a keyboard
 * from memory is how "Pantoprazole 40 mg" gets recorded as "pantoprazol 40"
 * and stops matching anything. Names come from the practice's medication
 * catalogue; ponytail: the patient's own active list is the better first
 * group and lands with the triage endpoints.
 */
export default function TriageMedicationDialog({
  medications,
  onClose,
  onSave,
}: {
  medications: TriageMedication[];
  onClose: () => void;
  onSave: (medications: TriageMedication[]) => void;
}) {
  const [rows, setRows] = useState(medications);
  const [entry, setEntry] = useState(EMPTY);

  const catalogue = useInventoryMedicationsList({ status: 1, page_size: 200, ordering: 'name' });
  // Keyed by the catalogue uuid, so a picked drug carries its id to the triage.
  const names = useMemo(
    () => (catalogue.data?.data.results ?? []).map((medication) => ({ value: medication.uuid, label: medication.name })),
    [catalogue.data],
  );

  // A medication picked but not yet Added still counts — Done keeps it rather
  // than dropping what is plainly on the screen.
  const withEntry = (list: TriageMedication[]) =>
    entry.name.trim() ? [...list, { ...entry, name: entry.name.trim() }] : list;

  const add = () => {
    if (!entry.name.trim()) return;
    setRows(withEntry);
    setEntry(EMPTY);
  };

  return (
    <CustomDialog title="Current Medication" open onClose={onClose} width="46rem" overFlow="hidden" sx={compactDialogSx}>
      <Box sx={compactDialogBodySx}>
        {/* Keyed on the row count: adding a medication puts the three fields
            back to pickers, including one that was switched to free text. */}
        <Box sx={medFormSx} key={rows.length}>
          <PickOrType
            label="Medication name"
            placeholder="Select"
            freePlaceholder="Type the medication name"
            options={names}
            value={entry.medication ?? entry.name}
            onChange={(value, typed) => setEntry((current) => (typed
              ? { ...current, medication: null, name: value }
              : { ...current, medication: value, name: names.find((option) => option.value === value)?.label ?? '' }))}
          />
          <PickOrType
            label="Dose"
            placeholder="Select"
            freePlaceholder="Type the dose"
            options={plain(TRIAGE_DOSES)}
            value={entry.dose}
            onChange={(dose) => setEntry((current) => ({ ...current, dose }))}
          />
          <PickOrType
            label="Frequency"
            placeholder="Select"
            freePlaceholder="Type the frequency"
            options={plain(TRIAGE_FREQUENCIES)}
            value={entry.frequency}
            onChange={(frequency) => setEntry((current) => ({ ...current, frequency }))}
          />
          <CustomButton variant="outline" disabled={!entry.name.trim()} onClick={add}>Add</CustomButton>
        </Box>

        {rows.length > 0 && (
          <Box sx={{ ...summaryWrapSx, mt: 2.5 }}>
            <Box component="table" sx={summaryTableSx}>
              <thead>
                <tr>
                  <th scope="col">Medication</th>
                  <th scope="col">Dose</th>
                  <th scope="col">Frequency</th>
                  <th scope="col" aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {rows.map((medication, index) => (
                  <tr key={`${medication.name}-${index}`}>
                    <th scope="row">{medication.name}</th>
                    <td>{medication.dose || '—'}</td>
                    <td>{medication.frequency || '—'}</td>
                    <td width="1">
                      <IconButton
                        size="small"
                        aria-label={`Remove ${medication.name}`}
                        onClick={() => setRows((current) => current.filter((_, at) => at !== index))}
                      >
                        <MaterialSymbol name="close" size={16} color={palette.text.secondary} />
                      </IconButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Box>
          </Box>
        )}
      </Box>
      <Box sx={compactDialogFooterSx}>
        <CustomButton variant="primary" onClick={() => onSave(withEntry(rows))}>Done</CustomButton>
      </Box>
    </CustomDialog>
  );
}
