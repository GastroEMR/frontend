import { useEffect, useMemo, useState } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import dayjs from '../../../../lib/dayjs';
import { Controller, useFormContext } from 'react-hook-form';
import { isForbidden } from '../../../../api/error-message';
import { CheckboxGroupField, CustomButton, CustomCheckbox, CustomInput, DataTable, type DataTableColumn, LookupDeniedHint, MaterialSymbol, TimePickerField } from '../../../../components/common';
import { usePatientsAllergiesList } from '../../../../sdk/patients';
import type { PatientAllergy } from '../../../../sdk/schemas';
import { useSettingsMasterInstrumentsList } from '../../../../sdk/settings-master-instruments';
import { formatDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { getSession } from '../../../auth/auth-storage';
import { chipsStillInText } from '../../data/checklist-rules';
import { fieldsOf, isRequired, isVisible } from '../../data/spec-values';
import type { DocSpec, DocValues, SpecField, SpecOption } from '../../types';
import { formatSignedAt } from '../../data/format';
import SpecForm, { type WidgetProps } from '../spec-form/spec-form';
import { FieldLabel } from '../spec-form/spec-field';
import { CHECKS_COLUMN, chipSx, fieldLabelSx } from '../styles';

// Same columns, in the same order and names, as the patient chart's Allergies tab (KAN-2601).
const ALLERGY_LABELS = [['Allergies', 'allergen'], ['Type', 'allergy_type'], ['Severity', 'severity'], ['Reaction', 'reaction'], ['Onset Date', 'onset_date'], ['Status', 'status']] as const;
const allergyValue = (a: PatientAllergy, k: (typeof ALLERGY_LABELS)[number][1]) => (k === 'onset_date' ? (a[k] ? formatDate(a[k]) : '') : a[k] ?? '');
/** A chart allergy's filled values with their labels, blanks skipped. */
const allergyPairs = (a: PatientAllergy) => ALLERGY_LABELS.flatMap(([label, k]) => { const v = allergyValue(a, k); return v ? [[label, v] as const] : []; });
const ALLERGY_COLUMNS: DataTableColumn<PatientAllergy>[] = ALLERGY_LABELS.map(([label, k]) => ({
  id: k, label, render: (a) => <Box component="span" sx={{ overflowWrap: 'anywhere', fontWeight: k === 'allergen' ? 600 : undefined }}>{allergyValue(a, k) || '—'}</Box>,
}));

/** The sheet's own props; the form comes from `DocumentStep`'s `FormProvider`. */
interface PreCheckSheetProps {
  spec: DocSpec;
  disabled: boolean;
  /** Who signed, once filed — the stamp shows them instead of the session. */
  signedName?: string | null;
  signedAt?: string | null;
  /** Required keys still blank after a blocked Update checklist. */
  missing?: ReadonlySet<string>;
  /** The patient's date of birth — the anticoagulant's date last taken is never before it. */
  dob?: string | null;
  /** Whose chart allergies are listed under the allergy review. */
  patientUuid: string;
}

/**
 * Step 1, the RN's pre-procedure sheet: the generic renderer plus the
 * controls the paper form draws its own way — the time-in-room stamp, the
 * allergy review, the NPO choice with the
 * GLP-1 extended-fast tick, the IV quick-select chips that compose the
 * `ivDetails` line, and the staff-initials stamp.
 */
export default function PreCheckSheet({ spec, disabled, signedName, signedAt, missing, dob, patientUuid }: PreCheckSheetProps) {
  const chartAllergies = usePatientsAllergiesList(patientUuid, { status: 'Active', page_size: 10 });
  const form = useFormContext<DocValues>();
  const { control } = form;
  const setValue = (key: string, value: unknown) => form.setValue(key, value, { shouldDirty: true });
  // The instrument master is read only when a field lists it (`source`).
  const needsInstruments = fieldsOf(spec).some((f) => f.source === 'instruments');
  const instruments = useSettingsMasterInstrumentsList({ status: 1, page_size: 200 }, { query: { enabled: needsInstruments } });
  const sources = useMemo<Record<string, SpecOption[]>>(
    // "<name> - <serial>": names repeat across scopes, so the serial keeps each option (and the saved answer) unique.
    () => ({
      instruments: (instruments.data?.data.results ?? []).map((i) => {
        const label = i.serial_number ? `${i.name} - ${i.serial_number}` : i.name;
        return { value: label, label };
      }),
    }),
    [instruments.data],
  );
  const fieldByKey = useMemo(() => new Map(spec.sections.flatMap((s) => s.fields).map((f) => [f.key, f])), [spec]);
  const field = (key: string) => fieldByKey.get(key) as SpecField;
  const [editingTime, setEditingTime] = useState<string | null>(null);

  // File the chart's active allergies with the checklist; a signed sheet keeps what it was signed with.
  // The latest 10 (the API lists newest first).
  // KAN-2601: each allergy as labelled pairs (Allergen: … | Type: … | …), on screen and in the filed lines the print shows.
  const onChart = (chartAllergies.data?.data.results ?? []).slice(0, 10);
  const onChartLines = onChart.map((a) => allergyPairs(a).map(([label, value]) => `${label}: ${value}`).join(' | '));
  const onChartKey = chartAllergies.isSuccess ? onChartLines.join('\n') : null;
  const savedLines = form.watch('chartAllergies');
  useEffect(() => {
    if (disabled || onChartKey === null) return;
    if (Array.isArray(savedLines) && savedLines.join('\n') === onChartKey) return;
    form.setValue('chartAllergies', onChartLines, { shouldDirty: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, onChartKey, savedLines]);

  const stamp = (values: DocValues, next: string) => {
    const audit = Array.isArray(values.timeInRoomAudit) ? values.timeInRoomAudit : [];
    if (values.timeInRoom && next && next !== values.timeInRoom) setValue('timeInRoomAudit', [...audit, { from: values.timeInRoom, to: next, at: new Date().toISOString(), by: getSession()?.full_name ?? '' }]);
    setValue('timeInRoom', next);
  };

  const hm = (t: unknown) => dayjs(`2000-01-01T${String(t)}`).format('h:mm A');
  const timeInRoom = ({ values }: WidgetProps) => {
    const audit = Array.isArray(values.timeInRoomAudit) ? (values.timeInRoomAudit as { from: string; to: string; at: string; by?: string }[]) : [];
    const last = audit[audit.length - 1];
    return (
      // One row, whatever state it is in: the time (and the last correction) on the left, the controls on the right.
      <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', minHeight: 36 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            Time In Room: <Box component="b" sx={{ color: palette.text.primary }}>{values.timeInRoom ? hm(values.timeInRoom) : 'Not recorded'}</Box>
          </Typography>
          {values.timeInRoom ? <MaterialSymbol name="schedule" size={16} color={palette.text.secondary} /> : null}
          {last && (
            <Typography sx={{ fontSize: 11.5, color: palette.text.secondary }}>
              · corrected from {hm(last.from)} by {last.by || 'staff'} at {dayjs(last.at).format('h:mm A')}
            </Typography>
          )}
        </Box>
        {!disabled && (
          <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}>
            {editingTime === null ? (
              <>
                <CustomButton variant="outline" size="sm" onClick={() => stamp(values, dayjs().format('HH:mm'))}>Record Time</CustomButton>
                {Boolean(values.timeInRoom) && <IconButton size="small" aria-label="Edit recorded time" onClick={() => setEditingTime(String(values.timeInRoom))}><MaterialSymbol name="edit" size={16} /></IconButton>}
              </>
            ) : (
              <>
                <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>Corrected time</Typography>
                <Box sx={{ width: 160 }}>
                  <TimePickerField value={editingTime} showClearIcon={false} onChange={setEditingTime} />
                </Box>
                <CustomButton variant="outline" size="sm" onClick={() => setEditingTime(null)}>Cancel</CustomButton>
                <CustomButton size="sm" disabled={!editingTime} onClick={() => { stamp(values, editingTime); setEditingTime(null); }}>Save</CustomButton>
              </>
            )}
          </Box>
        )}
      </Box>
    );
  };

  const allergyChecks = ({ values }: WidgetProps) => {
    const f = field('allergyChecks');
    const chosen = Array.isArray(values.allergyChecks) ? (values.allergyChecks as string[]) : [];
    // Independent ticks: NKDA is no known DRUG allergies, so Soy / Egg (food) can sit beside it.
    return (
      <Box>
        <CheckboxGroupField
          value={chosen} disabled={disabled} aria-label={f.label} minColumn={CHECKS_COLUMN}
          options={(f.options ?? []).map((o) => ({ code: o.value, label: o.label }))}
          onChange={(next) => setValue('allergyChecks', next)}
        />
        {/* The chart's active allergies, read-only — never copied into the answers. */}
        <Box sx={{ mt: 1.5 }}>
          <Typography sx={fieldLabelSx}>Allergies on chart</Typography>
          {isForbidden(chartAllergies.error) ? <LookupDeniedHint thing="the patient's allergies" />
            : chartAllergies.isPending || onChart.length ? (
              // KAN-2601: a table, one allergy per row; long values wrap, never cut off.
              <DataTable columns={ALLERGY_COLUMNS} rows={onChart} getRowKey={(a) => a.uuid} minWidth={0} loading={chartAllergies.isPending} skeletonRows={3} />
            ) : <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>None recorded</Typography>}
        </Box>
      </Box>
    );
  };

  const npoChoice = ({ values, missing: blank }: WidgetProps) => {
    const f = field('npoStatus');
    const other = field('npoOtherText');
    const extended = field('npoExtended');
    return (
      <Box>
        <FieldLabel field={f} />
        <Controller name="npoStatus" control={control} render={({ field: rhf }) => (
          <Box role="group" aria-label={f.label} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {/* KAN-2004: any number of options together; none ticked leaves NPO blank (required). */}
            {(f.options ?? []).map((o) => {
              const chosen = Array.isArray(rhf.value) ? (rhf.value as string[]) : [];
              return (
                <CustomCheckbox key={o.value} label={o.label} size="sm" checked={chosen.includes(o.value)} disabled={disabled}
                  onChange={(on) => rhf.onChange(on ? [...chosen, o.value] : chosen.filter((v) => v !== o.value))} />
              );
            })}
          </Box>
        )} />
        {isVisible(other, values) && (
          <Controller name="npoOtherText" control={control} render={({ field: rhf }) => (
            <Box sx={{ mt: 0.75, maxWidth: 420 }}>
              <CustomInput name="npoOtherText" placeholder={other.placeholder ?? other.label} value={String(rhf.value ?? '')} disableField={disabled} bgWhite onChange={(e) => rhf.onChange(e.target.value)} onBlur={rhf.onBlur} ariaLabel={other.label} hasError={Boolean(blank?.has('npoOtherText'))} />
            </Box>
          )} />
        )}
        {/* The extended fast is asked only while the spec requires it (a GLP-1 weight-loss drug). */}
        {isRequired(extended, values, spec) && <Controller name="npoExtended" control={control} render={({ field: rhf }) => (
          <Box sx={{ mt: 0.5 }}>
            <CustomCheckbox label={extended.label} checked={Boolean(rhf.value)} disabled={disabled} onChange={rhf.onChange} />
          </Box>
        )} />}
      </Box>
    );
  };

  const ivAccess = ({ values, missing: blank }: WidgetProps) => {
    const lists = ['ivGauge', 'ivSite', 'ivTrials'] as const;
    const details = field('ivDetails');
    const compose = (next: Record<string, string[]>) => {
      const head = [next.ivGauge.join(' / '), next.ivSite.join(', ')].filter(Boolean).join(' ');
      return [head, next.ivTrials.join(', ')].filter(Boolean).join(' - ');
    };
    const chosen = (key: string, from: DocValues) => (Array.isArray(from[key]) ? (from[key] as string[]) : []);
    // Read from the form at the click, not the render's copy: two quick clicks must both land.
    const toggle = (key: (typeof lists)[number], option: string) => {
      const now = form.getValues();
      const current: Record<string, string[]> = Object.fromEntries(lists.map((k) => [k, chosen(k, now)]));
      current[key] = current[key].includes(option) ? current[key].filter((v) => v !== option) : [...current[key], option];
      setValue(key, current[key]);
      setValue('ivDetails', compose(current));
    };
    // Typing the line by hand drops only the chips it no longer names (KAN-1852).
    const clearChips = (text = '') => lists.forEach((k) => {
      const was = chosen(k, form.getValues());
      const kept = chipsStillInText(text, was);
      if (kept.length !== was.length) setValue(k, kept);
    });
    return (
      <Box>
        <FieldLabel field={details} />
        {lists.map((key) => (
          <Box key={key} sx={{ mb: 1 }}>
            <Typography sx={fieldLabelSx}>Quick Select - {field(key).label}</Typography>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {(field(key).options ?? []).map((o) => {
                const on = Array.isArray(values[key]) && (values[key] as string[]).includes(o.value);
                return <ButtonBase key={o.value} disabled={disabled} aria-pressed={on} onClick={() => toggle(key, o.value)} sx={chipSx(on, disabled)}>{o.label}</ButtonBase>;
              })}
            </Box>
          </Box>
        ))}
        <Controller name="ivDetails" control={control} render={({ field: rhf }) => (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ flex: 1 }}>
              <CustomInput
                name="ivDetails" placeholder="Type manually or use quick select buttons above (e.g., 22G Left AC - 1 trial)" value={String(rhf.value ?? '')} disableField={disabled} bgWhite ariaLabel={details.label} hasError={Boolean(blank?.has('ivDetails'))}
                onChange={(e) => { rhf.onChange(e.target.value); clearChips(e.target.value); }} onBlur={rhf.onBlur}
              />
            </Box>
            {!disabled && <IconButton size="small" aria-label="Clear IV details" onClick={() => { rhf.onChange(''); clearChips(); }}><MaterialSymbol name="close" size={18} /></IconButton>}
          </Box>
        )} />
      </Box>
    );
  };

  /** Design: read-only — the initials come from the signed-in user, never typed. */
  const staffInitials = ({ values }: WidgetProps) => {
    const who = signedName || getSession()?.full_name || '';
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 12.5, color: palette.text.secondary, flexWrap: 'wrap' }}>
        <MaterialSymbol name="person" size={16} />
        <Typography component="strong" sx={{ fontSize: 13.5, fontWeight: 700, color: palette.text.primary }}>{String(values.initials || '—')}</Typography>
        <span>({signedName ? 'Signed by' : 'Auto-filled from'} {who || 'the signed-in user'})</span>
        {signedAt && <span>Completed {formatSignedAt(signedAt)}</span>}
      </Box>
    );
  };

  return (
    <>
      <SpecForm
        spec={spec} disabled={disabled} sources={sources} missing={missing} dob={dob}
        widgets={{ 'time-in-room': timeInRoom, 'allergy-checks': allergyChecks, 'npo-choice': npoChoice, 'iv-access': ivAccess, 'staff-initials': staffInitials }}
      />
    </>
  );
}
