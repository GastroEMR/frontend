import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Skeleton } from '@mui/material';
import { CustomDrawer, CustomLabel, DrawerFormFooter, LookupDeniedHint } from '../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../components/common/rhf-wrappers';
import { getApiErrorMessage, isForbidden } from '../../../api/error-message';
import dayjs from '../../../lib/dayjs';
import { formatDate, toIsoDate } from '../../../lib/formatters';
import { applyServerFieldErrors } from '../../../lib/form-errors';
import { useComplicationsRetrieve } from '../../../sdk/complications';
import { useEncountersProcedureList } from '../../../sdk/encounters';
import type { ComplicationTypeEnum, SeverityEnum } from '../../../sdk/schemas';
import { COMPLICATION_TYPE_META, SEVERITY_META } from '../constants/complications-constants';
import type { Complication } from '../types';
import { BEFORE_ENCOUNTER_MESSAGE, complicationFormSchema, emptyComplicationForm, ENCOUNTER_TYPES, OTHER_TYPE, type ComplicationFormValues } from './complication-form-schema';

export interface ComplicationFormDrawerProps {
  open: boolean;
  onClose: () => void;
  /** The row being edited. Absent means recording a new one. */
  editing: Complication | null;
  onSubmit: (values: ComplicationFormValues) => Promise<void>;
}

const FIELD_PATHS: Record<string, keyof ComplicationFormValues> = {
  procedure_name: 'procedure', complication_type: 'complicationType', severity: 'severity',
  occurred_on: 'occurredOn', notes: 'notes',
  // An encounter-linked record answers in the encounter log's names.
  type: 'complicationType', type_other: 'otherType',
};

/** Built once at module load — both lists are fixed enums, not fetched options. */
const TYPE_ITEMS = (Object.keys(COMPLICATION_TYPE_META) as ComplicationTypeEnum[]).map((k) => ({ value: k, label: COMPLICATION_TYPE_META[k].label }));
const ENCOUNTER_TYPE_ITEMS = TYPE_ITEMS.filter((item) => ENCOUNTER_TYPES.includes(item.value));
const SEVERITY_ITEMS = (Object.keys(SEVERITY_META) as SeverityEnum[]).map((k) => ({ value: k, label: SEVERITY_META[k].label }));

const toFormValues = (row: Complication): ComplicationFormValues => ({
  encounter: '',
  procedure: row.procedure_name,
  complicationType: row.complication_type,
  otherType: row.other_type ?? '',
  severity: row.severity ?? '',
  occurredOn: row.occurred_on,
  notes: row.notes,
  encounterDate: row.encounter_date ?? '',
});

/** Five fields and a footer, shaped like the form so the wait does not look broken. */
function FormSkeleton() {
  return (
    <Box>
      {[1, 2, 3, 4].map((row) => (
        <Box key={row} sx={{ mb: 2.5 }}>
          <Skeleton variant="text" width={140} height={20} />
          <Skeleton variant="rounded" height={44} />
        </Box>
      ))}
      <Skeleton variant="text" width={60} height={20} />
      <Skeleton variant="rounded" height={120} />
    </Box>
  );
}

/**
 * The fields themselves.
 *
 * Separate from the drawer, and **keyed by the row**, because `CustomDrawer`
 * keeps its children mounted (`keepMounted`) — `useForm` reads `defaultValues`
 * once, so a form living in the drawer shell would keep whatever the page had
 * selected on its first render (nothing) and open every edit blank.
 */
function ComplicationForm({
  row,
  onClose,
  onSubmit,
}: {
  row: Complication | null;
  onClose: () => void;
  onSubmit: (values: ComplicationFormValues) => Promise<void>;
}) {
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { control, handleSubmit, setError, setValue } = useForm<ComplicationFormValues>({
    resolver: zodResolver(complicationFormSchema),
    defaultValues: row ? toFormValues(row) : emptyComplicationForm(),
    mode: 'onTouched',
  });
  const complicationType = useWatch({ control, name: 'complicationType' });
  const encounter = useWatch({ control, name: 'encounter' });
  const encounterDate = useWatch({ control, name: 'encounterDate' });
  // Tied to an encounter — picked here, or an edited row mirrored from one: its procedure is the case's,
  // its types the encounter log's, and its date no earlier than the case (KAN-1959).
  const tied = Boolean(encounter || row?.linked);
  // Only a new record picks an encounter. Open encounters only — a closed one refuses every write.
  // ponytail: 200 open encounters max, switch to a server-searched picker if a practice keeps more open
  const encounters = useEncountersProcedureList({ status: 'open', page_size: 200 }, { query: { enabled: !row } });
  const encounterList = encounters.data?.data.results ?? [];
  const encounterItems = encounterList.map((e) => ({
    value: e.uuid,
    label: `${e.patient_name} - ${e.procedure_name} - ${formatDate(e.start_datetime)} - ${e.provider_name}`,
  }));
  // A picked encounter brings its procedure (shown locked) and its day; clearing the pick clears both.
  const picked = encounterList.find((e) => e.uuid === encounter);
  const pickedProcedure = picked?.procedure_name ?? '';
  const pickedDate = picked ? toIsoDate(dayjs(picked.start_datetime)) : '';
  useEffect(() => {
    if (row) return;
    setValue('procedure', pickedProcedure, { shouldValidate: Boolean(pickedProcedure) });
    setValue('encounterDate', pickedDate);
  }, [row, pickedProcedure, pickedDate, setValue]);

  const submit = handleSubmit(async (values) => {
    setSaveError(null);
    setIsSaving(true);
    try {
      await onSubmit(values);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, (field) => FIELD_PATHS[field] ?? null)) {
        setSaveError(getApiErrorMessage(error, 'Could not save this complication.'));
      }
      return;
    } finally {
      setIsSaving(false);
    }
    onClose();
  });

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Box sx={{ flex: 1 }}>
        {!row && (
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Procedure Encounter" />
            <RHFSelect<ComplicationFormValues>
              name="encounter"
              control={control}
              placeholder="Select"
              items={encounterItems}
              searchable
              searchPlaceholder="Search patient, procedure or provider"
              enableDeselect
              bgWhite
            />
            {isForbidden(encounters.error) && <LookupDeniedHint thing="procedure encounters" />}
          </Box>
        )}

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Procedure" isRequired />
          <RHFInput<ComplicationFormValues> name="procedure" control={control} placeholder="e.g. Colonoscopy" maxLength={120} disableField={tied} bgWhite />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Complication Type" isRequired />
          <RHFSelect<ComplicationFormValues> enableDeselect={false} name="complicationType" control={control} placeholder="Select" items={tied ? ENCOUNTER_TYPE_ITEMS : TYPE_ITEMS} bgWhite />
        </Box>

        {complicationType === OTHER_TYPE && (
          <Box sx={{ mb: 2.5 }}>
            <CustomLabel label="Other Complication Type" isRequired />
            <RHFInput<ComplicationFormValues> name="otherType" control={control} placeholder="Name the complication" maxLength={120} bgWhite />
          </Box>
        )}

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Severity" />
          <RHFSelect<ComplicationFormValues> name="severity" control={control} placeholder="Select" items={SEVERITY_ITEMS} enableDeselect bgWhite />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Date of Occurrence" isRequired />
          <RHFDatePicker<ComplicationFormValues> name="occurredOn" control={control} disableFuture minDate={encounterDate ? dayjs(encounterDate) : undefined} minDateMessage={BEFORE_ENCOUNTER_MESSAGE} bgWhite />
        </Box>

        <Box sx={{ mb: 2.5 }}>
          <CustomLabel label="Notes" />
          <RHFTextArea<ComplicationFormValues> name="notes" control={control} placeholder="Describe the complication, treatment, and outcome…" minRow={5} maxRow={10} disableResize />
        </Box>
      </Box>

      <DrawerFormFooter error={saveError} isSaving={isSaving} saveLabel={row ? 'Save Changes' : 'Record Complication'} onCancel={onClose} sticky />
    </Box>
  );
}

/**
 * Record / Edit form for one complication.
 *
 * **Record** fetches only the open procedure encounters: picking one records
 * the complication in that encounter's log (mirrored back here), otherwise the
 * row is typed here with a free-text procedure.
 * **Edit** reads the row back by uuid first, so the form opens on what the
 * server currently holds rather than on the copy the table happened to cache.
 */
export default function ComplicationFormDrawer({ open, onClose, editing, onSubmit }: ComplicationFormDrawerProps) {
  const uuid = editing?.uuid;
  const detail = useComplicationsRetrieve(uuid ?? '', { query: { enabled: open && Boolean(uuid) } });
  // The fields are built from what came back, so the fetch has to settle first
  // — handing the form the table's cached copy and swapping it afterwards does
  // nothing, because `useForm` reads its defaults once. A failed fetch falls
  // back to that copy rather than opening blank.
  const isLoadingRow = Boolean(uuid) && detail.isPending;
  const row = detail.data?.data ?? editing ?? null;

  return (
    <CustomDrawer open={open} title={editing ? 'Edit Complication' : 'Record Complication'} onClose={onClose} drawerWidth={{ xs: '100vw', sm: '460px', md: '520px' }}>
      {open && (isLoadingRow ? (
        <FormSkeleton />
      ) : (
        <ComplicationForm key={row?.uuid ?? 'new'} row={row} onClose={onClose} onSubmit={onSubmit} />
      ))}
    </CustomDrawer>
  );
}
