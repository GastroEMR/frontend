import { useEffect, useMemo, useRef, useState } from 'react';
import { Autocomplete, Box, ButtonBase, Typography, createFilterOptions } from '@mui/material';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CustomAutoComplete, CustomButton, CustomCheckbox, CustomDialog, CustomLabel, DialogFooter, LookupDeniedHint, TimePickerField } from '../../../../components/common';
import { customInputStyles } from '../../../../components/common/custom-input/custom-input-styles';
import { RHFDatePicker, RHFDateTimePicker, RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { keepPreviousData } from '@tanstack/react-query';
import { getApiErrorMessage, isForbidden } from '../../../../api/error-message';
import { usePatientsList } from '../../../../sdk/patients';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { useEncountersProcedureLogsLettersDraftRetrieve } from '../../../../sdk/encounters';
import { LetterKindEnum } from '../../../../sdk/schemas';
import { useInventoryMedicationsList } from '../../../../sdk/inventory';
import { formatStrength } from '../../../inventory';
import { useLookupOptions } from '../../hooks/use-lookup-options';
import { palette } from '../../../../theme/palette';
import {
  OTHER_RECIPIENT, buildLogSchema, logLabel, logPlaceholder, doseOptions, isReversal, isVisibleField, logFormValues, logPayload, propofolWarning,
  type LogDay, type LogDef, type LogField, type LogRow,
} from '../../constants/logs';
import { alertSx, chipSx, formErrorSx, helperSx, noteSx } from '../styles';
import ConfirmInitials from './confirm-initials';

interface LogEntryDialogProps {
  def: LogDef;
  open: boolean;
  editing: LogRow | null;
  allergies: readonly string[];
  encounterUuid: string;
  /** The encounter's day — a "not in the future" time is judged on it. */
  day: LogDay;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
  /** After a save; the reversal toast rides on it. */
  onSaved?: (payload: Record<string, unknown>) => void;
}

type Values = Record<string, unknown>;

/**
 * Add / edit one log row (design `#logDrawer`): a centred wide modal, the
 * log's fields in a two-column grid, Cancel and the commit button — "Record"
 * (or the log's own), "Save changes" when editing. A refused submit shows
 * each field's own message under it; the banner is only for a failed save.
 */
export default function LogEntryDialog({ def, open, editing, allergies, encounterUuid, day, onClose, onSubmit, onSaved }: LogEntryDialogProps) {
  const { start } = day;
  const schema = useMemo(() => buildLogSchema(def.fields, { start }), [def, start]);
  const { control, handleSubmit, setValue, setError, getValues } = useForm<Values>({
    resolver: zodResolver(schema), defaultValues: logFormValues(def.fields, editing), mode: 'onTouched',
  });
  const values = useWatch({ control }) as Values;
  const draftKind = def.key === 'letters' && !editing ? String(values.kind ?? '') : '';
  // The recipient goes into the draft's greeting: asked for once typing pauses, not per keystroke.
  const recipient = useDebouncedValue(String((values.recipient === OTHER_RECIPIENT ? values.recipient_other : values.recipient) ?? ''), 400);
  const draft = useEncountersProcedureLogsLettersDraftRetrieve(encounterUuid, { kind: (draftKind || undefined) as LetterKindEnum | undefined, recipient: recipient || undefined }, { query: { enabled: Boolean(draftKind) } });
  // The text the last draft filled in: a new draft replaces it only while the user has not written over it.
  const drafted = useRef({ subject: '', body: '' });
  useEffect(() => {
    const d = draft.data?.data;
    if (!d) return;
    const untouched = (key: 'subject' | 'body') => !String(getValues(key) ?? '').trim() || getValues(key) === drafted.current[key];
    if (untouched('subject')) setValue('subject', d.subject, { shouldDirty: true });
    if (untouched('body')) setValue('body', d.body, { shouldDirty: true });
    drafted.current = { subject: d.subject, body: d.body };
  }, [draft.data, getValues, setValue]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const submit = handleSubmit(async (raw) => {
    setSaveError(null);
    setIsSaving(true);
    const payload = logPayload(def.fields, raw);
    try {
      await onSubmit(payload);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, (field) => (def.fields.some((f) => f.key === field) ? field : null))) {
        setSaveError(getApiErrorMessage(error, 'Could not save this row.'));
      }
      return;
    } finally {
      setIsSaving(false);
    }
    onSaved?.(payload);
    onClose();
    // KAN-2007: a refused submit is shown under each field only — no second "Still needed" summary.
  }, () => setSaveError(null));

  const total = def.total ? def.total.keys.reduce((sum, k) => sum + (values[k] === '' || values[k] === undefined ? 0 : Number(values[k])), 0) : null;

  return (
    <CustomDialog open={open} title={editing ? `Edit — ${def.title}` : def.addLabel} onClose={onClose} width={{ xs: '94vw', md: 832 }}>
      {open && (
        <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', pt: 1 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' } }}>
            {def.fields.filter((f) => !f.hidden && isVisibleField(f, values)).map((f) => (
              // A running total (Aldrete, design) sits between the scores and Staff initials, which takes its own row.
              <Box key={f.key} sx={{ gridColumn: { sm: f.span === 2 || f.type === 'textarea' || (total !== null && f.type === 'initials') ? 'span 2' : 'span 1' }, order: total !== null && f.type === 'initials' ? 2 : 0 }}>
                <Field field={f} control={control} values={values} setValue={(k, v) => setValue(k, v, { shouldDirty: true, shouldValidate: true })} allergies={allergies} />
              </Box>
            ))}
            {def.total && total !== null && (
              <Box role="status" sx={{ gridColumn: { sm: 'span 2' }, order: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, p: 1.5, borderRadius: '8px', backgroundColor: palette.neutral['05'] }}>
                <Box>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: palette.text.primary }}>Total Score:</Typography>
                  <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>Score must be ≥{def.total.threshold} for discharge</Typography>
                </Box>
                <Typography component="span" sx={{ fontSize: 14, fontWeight: 700, px: 1.25, py: 0.25, borderRadius: '999px', backgroundColor: total >= def.total.threshold ? palette.positive['01'] : palette.warning['01'], color: total >= def.total.threshold ? palette.positive['70'] : palette.warning['70'] }}>
                  {total}/{def.total.max}
                </Typography>
              </Box>
            )}
          </Box>
          {saveError && <Typography role="alert" sx={{ ...formErrorSx, mt: 2 }}>{saveError}</Typography>}
          <DialogFooter>
            {(formId) => (
              <>
                <CustomButton variant="outline" onClick={onClose} disabled={isSaving}>Cancel</CustomButton>
                <CustomButton type="submit" form={formId} loading={isSaving}>{editing ? 'Save changes' : def.commitLabel ?? 'Record'}</CustomButton>
              </>
            )}
          </DialogFooter>
        </Box>
      )}
    </CustomDialog>
  );
}

function Field({ field: f, control, values, setValue, allergies }: {
  field: LogField; control: ReturnType<typeof useForm<Values>>['control']; values: Values; setValue: (key: string, value: unknown) => void; allergies: readonly string[];
}) {
  const required = f.required || (f.requiredWhenShown && isVisibleField(f, values));
  const label = <CustomLabel label={logLabel(f, values)} isRequired={required} />;
  if (f.key === 'recipient' && values.kind === LetterKindEnum.Clinician) return <>{label}<ClinicianRecipientField field={f} control={control} setValue={setValue} /></>;
  if (f.key === 'recipient' && values.kind === LetterKindEnum.Patient) return <>{label}<PatientRecipientField field={f} control={control} setValue={setValue} /></>;
  switch (f.type) {
    case 'toggle':
      return (
        <Controller name={f.key} control={control} render={({ field: rhf }) => (
          <Box>
            <CustomCheckbox label={f.label} checked={Boolean(rhf.value)} onChange={rhf.onChange} />
            {f.hint && <Typography sx={{ ...helperSx, mt: 0.25, ml: 3.5 }}>{f.hint}</Typography>}
          </Box>
        )} />
      );
    case 'yesno':
      return <>{label}<RHFSelect<Values> enableDeselect={!required} name={f.key} control={control} placeholder="Select" items={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} bgWhite /></>;
    case 'initials':
      return (
        <>{label}<Controller name={f.key} control={control} render={({ field: rhf, fieldState }) => (
          <ConfirmInitials value={String(rhf.value ?? '')} onChange={rhf.onChange} error={fieldState.error?.message} />
        )} /></>
      );
    case 'select':
    case 'dose': {
      // The meds Dose select lists the picked vial's strength, then the drug's own doses (design).
      const options = f.type === 'dose' ? doseOptions(String(values.name ?? ''), String(values.stock_dose ?? '')) : (f.options ?? []);
      const current = String(values[f.key] ?? '');
      const items = options.map((o) => ({ value: o.value, label: o.label }));
      if (current && !items.some((i) => i.value === current)) items.push({ value: current, label: current });
      // A required pick has no "None" row (KAN-2025): the placeholder shows until one is chosen.
      return <>{label}<RHFSelect<Values> name={f.key} control={control} placeholder="Select" items={items} bgWhite searchable={items.length > 8} enableDeselect={!required} /></>;
    }
    case 'textarea':
      return <>{label}<RHFTextArea<Values> name={f.key} control={control} placeholder={logPlaceholder(f)} minRow={f.rows?.[0] ?? 3} maxRow={f.rows?.[1] ?? 8} maxLength={f.max} /></>;
    case 'date':
      return <>{label}<RHFDatePicker<Values> name={f.key} control={control} bgWhite /></>;
    case 'datetime':
      return <>{label}<RHFDateTimePicker<Values> name={f.key} control={control} /></>;
    case 'time':
      return (
        <>{label}<Controller name={f.key} control={control} render={({ field: rhf, fieldState }) => (
          <TimePickerField value={String(rhf.value ?? '')} onChange={rhf.onChange} hasError={Boolean(fieldState.error)} errorMessage={fieldState.error?.message} showClearIcon={false} />
        )} /></>
      );
    case 'combo':
      // Type any figure, or pick one of the usual ones underneath (IV volume); the label carries the unit (KAN-2100).
      return (
        <>{label}<RHFInput<Values> name={f.key} control={control} placeholder={logPlaceholder(f)} isNumeric isDecimal bgWhite />
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.75 }}>
            {(f.suggestions ?? []).map((v) => (
              <ButtonBase key={v} onClick={() => setValue(f.key, v)} aria-pressed={String(values[f.key] ?? '') === v} sx={chipSx(String(values[f.key] ?? '') === v)}>{v}</ButtonBase>
            ))}
          </Box>
        </>
      );
    case 'medication':
      return <MedicationField field={f} control={control} values={values} setValue={setValue} allergies={allergies} />;
    case 'person':
      return <>{label}<PersonField field={f} control={control} current={String(values[f.key] ?? '')} required={Boolean(required)} /></>;
    default:
      return <>{label}<RHFInput<Values> name={f.key} control={control} placeholder={logPlaceholder(f)} isNumeric={f.type === 'number'} isDecimal={f.type === 'number'} maxLength={f.type === 'text' ? f.max : undefined} phone={f.shape === 'phone'} isEmail={f.shape === 'email'} bgWhite />
        {f.type === 'text' && f.max && f.shape !== 'phone' && <Typography aria-live="polite" sx={{ ...helperSx, textAlign: 'right', mt: 0.25 }}>{String(values[f.key] ?? '').length}/{f.max}</Typography>}
      </>;
  }
}

/** The practice's active staff and providers by name; typing instead when the directory is refused (403). */
function PersonField({ field: f, control, current, required }: { field: LogField; control: ReturnType<typeof useForm<Values>>['control']; current: string; required: boolean }) {
  const people = useLookupOptions('people');
  if (people.denied) return <RHFInput<Values> name={f.key} control={control} placeholder={`Enter ${f.label.toLowerCase()}`} maxLength={f.max} bgWhite />;
  const items = people.options.map((o) => ({ value: o.value, label: o.value }));
  // An older row holds initials, not a listed name — keep it pickable so the edit shows it.
  if (current && !items.some((i) => i.value === current)) items.push({ value: current, label: current });
  return <RHFSelect<Values> enableDeselect={!required} name={f.key} control={control} placeholder="Select" items={items} bgWhite searchable={items.length > 8} />;
}

const filterRecipients = createFilterOptions<string>();

type RecipientProps = { field: LogField; control: ReturnType<typeof useForm<Values>>['control']; setValue: (key: string, value: unknown) => void };

/**
 * Fills `key` (Email / Fax number) with the picked recipient's on file. Leaving them for another name
 * clears it again — unless it was typed over — so one recipient's address never rides along to the next.
 */
function useContactFill({ control, setValue }: RecipientProps, key: string) {
  const current = String(useWatch({ control, name: key }) ?? '');
  const filled = useRef('');
  return (onFile: string) => {
    const next = onFile || (current === filled.current ? '' : current);
    if (next !== current) setValue(key, next);
    filled.current = onFile;
  };
}

/** A clinician note's recipient: the clinicians master's active rows (`useLookupOptions`); picking one fills their fax on file. */
function ClinicianRecipientField(props: RecipientProps) {
  const clinicians = useLookupOptions('clinicians');
  const fillFax = useContactFill(props, 'fax_to');
  return (
    <RecipientField
      {...props} noun="clinician" names={clinicians.options.map((o) => o.value)} loading={clinicians.loading} denied={clinicians.denied}
      onPick={(name) => fillFax(clinicians.options.find((o) => o.value === name)?.fax ?? '')}
    />
  );
}

/** A patient note's recipient: the practice's active patients, searched on the server as typed; picking one fills their email on file. */
function PatientRecipientField(props: RecipientProps) {
  const typed = String(useWatch({ control: props.control, name: props.field.key }) ?? '');
  const fillEmail = useContactFill(props, 'email_to');
  const search = useDebouncedValue(typed === OTHER_RECIPIENT ? '' : typed.trim(), 300);
  const patients = usePatientsList({ search: search || undefined, status: 'ACTIVE', page_size: 50 },{ query: { placeholderData: keepPreviousData } });
  const rows = patients.data?.data.results ?? [];
  const fullName = (p: (typeof rows)[number]) => `${p.first_name} ${p.last_name}`;
  return (
    <RecipientField
      {...props} noun="patient" names={rows.map(fullName)} loading={patients.isFetching} denied={isForbidden(patients.error)}
      onPick={(name) => fillEmail(rows.find((p) => fullName(p) === name)?.email ?? '')}
    />
  );
}

/**
 * Pick a `noun` from `names`, type any name, or pick "Other" — the field then holds "Other" and the
 * `recipient_other` field takes the name. `onPick` hears the listed name picked, or null otherwise.
 */
function RecipientField({ field: f, control, noun, names, loading, denied, onPick }: RecipientProps & { noun: string; names: string[]; loading: boolean; denied: boolean; onPick?: (name: string | null) => void }) {
  const options = [...new Set(names)];
  return (
    <Controller name={f.key} control={control} render={({ field: rhf, fieldState }) => {
      const value = String(rhf.value ?? '');
      const other = value === OTHER_RECIPIENT;
      return (
        <Box>
          <Autocomplete
            freeSolo options={options} loading={loading} value={value} inputValue={value}
            // "Other" always ends the list, whatever is typed; while it is the pick, the whole list shows.
            filterOptions={(opts, state) => [...filterRecipients(opts, { ...state, inputValue: other ? '' : state.inputValue }), OTHER_RECIPIENT]}
            onInputChange={(_, text, reason) => { rhf.onChange(text.slice(0, f.max)); if (reason === 'input') onPick?.(null); }}
            onChange={(_, next) => onPick?.(next === OTHER_RECIPIENT ? null : next)}
            renderInput={(params) => (
              <Box ref={params.InputProps.ref} sx={{ ...customInputStyles.textFieldRoot, ...(fieldState.error && customInputStyles.textFieldError) }}>
                <Box component="input" {...params.inputProps} onBlur={(e) => { params.inputProps.onBlur?.(e as never); rhf.onBlur(); }} placeholder="Select" maxLength={f.max} sx={customInputStyles.textFieldInput} />
              </Box>
            )}
          />
          {fieldState.error && <Typography role="alert" sx={{ ...formErrorSx, fontSize: 12, mt: 0.5 }}>{fieldState.error.message}</Typography>}
          {denied && <LookupDeniedHint thing={`${noun}s`} />}
          {!other && f.max && <Typography aria-live="polite" sx={{ ...helperSx, textAlign: 'right', mt: 0.25 }}>{value.length}/{f.max}</Typography>}
        </Box>
      );
    }} />
  );
}

const TYPED = 'typed-name';

/** Autocomplete over the practice's cart, free text allowed; quick doses per drug; the two warnings. */
function MedicationField({ control, values, setValue, allergies }: {
  field: LogField; control: ReturnType<typeof useForm<Values>>['control']; values: Values; setValue: (key: string, value: unknown) => void; allergies: readonly string[];
}) {
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 250);
  const list = useInventoryMedicationsList({ search: debounced || undefined, page_size: 200, status: 1, ordering: 'name' });
  const rows = list.data?.data.results ?? [];
  const name = String(values.name ?? '');
  // An edited row shows its drug straight away: the cart row by uuid, or a typed name under a stand-in key until retyped.
  const [initial] = useState(() => (name ? { key: String(values.medication || TYPED), value: name } : null));
  const pickedKey = String(values.medication || (initial?.key === TYPED && name === initial.value ? TYPED : ''));
  const options = rows.map((m) => ({ key: m.uuid, value: `${m.name} ${formatStrength(m.strength, m.unit)}`.trim() }));
  const onCart = rows.some((m) => m.name === name);
  const warning = propofolWarning(name, allergies);
  const pick = (m: (typeof rows)[number]) => {
    // `stock_dose` is form-only (not a field, so never sent): it keeps the Dose select to this vial.
    const stockDose = m.strength ? formatStrength(m.strength, m.unit) : '';
    setValue('medication', m.uuid); setValue('name', m.name); setValue('stock_dose', stockDose);
    if (m.route) setValue('route', m.route);
  };

  return (
    <Box>
      <CustomLabel label="Medication" isRequired />
      <Controller name="name" control={control} render={({ fieldState }) => (
        <CustomAutoComplete
          ariaLabel="Medication" placeholder="Select" options={options} loading={list.isPending}
          value={pickedKey} initialOption={initial}
          onInputChange={(text) => { setSearch(text); setValue('name', text); setValue('medication', ''); setValue('stock_dose', ''); }}
          onChange={(key) => { const m = rows.find((r) => r.uuid === key); if (m) pick(m); else if (key !== TYPED) setValue('medication', key); }}
          hasError={Boolean(fieldState.error)} errorMessage={fieldState.error?.message}
        />
      )} />
      {name && !onCart && !list.isPending && (
        <Typography sx={{ ...helperSx, mt: 0.5 }}>Not on this cart — it will be recorded exactly as typed.</Typography>
      )}
      {warning && (
        <Typography role="alert" sx={{ ...alertSx, mt: 1 }}>{warning}</Typography>
      )}
      {isReversal(name) && (
        <Typography role="note" sx={{ ...noteSx, mt: 1 }}>
          Reversal agents flag a sedation event. Administering flumazenil or naloxone is reported in quality metrics.
        </Typography>
      )}
    </Box>
  );
}
