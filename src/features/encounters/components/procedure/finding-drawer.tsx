import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, ButtonBase, IconButton, Typography, type SxProps, type Theme } from '@mui/material';
import { CheckboxGroupField, CustomCheckbox, CustomDrawer, CustomInput, CustomLabel, CustomSelect, CustomTextArea, DrawerFormFooter, MaterialSymbol, type MaterialSymbolName } from '../../../../components/common';
import { RHFSelect } from '../../../../components/common/rhf-wrappers';
import { describeApiError } from '../../../../lib/api-error';
import type { ProcedureFinding } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import {
  composeNote, doseTotal, findingDetails, findingFieldChoices, findingFieldShown, findingFieldsOf, sesCdGrade, sesCdScore,
  type FindingField, type FindingValues, type HemostasisInput, type HemostasisMethod, type HemostasisValue, type ReportOptions, type SesCdRow, type SesCdValue,
} from '../../constants/report';
import { FieldError } from '../spec-form/spec-field';
import { chipSx } from '../styles';
import { buildFindingSchema, isRequiredFindingField, type FindingFormValues } from './finding-drawer-schema';
import { SES_CD_TONES, boxedSx, clearButtonSx, detailListSx, groupHeadSx, overlineSx, panelSx, recordedCardSx, sesButtonSx, textActionSx } from './finding-drawer-styles';

interface FindingDrawerProps {
  open: boolean;
  options: ReportOptions;
  /** The hotspot that opened the drawer, or the finding being edited. */
  segment: string;
  editing: ProcedureFinding | null;
  /** What is already recorded at this segment — listed above the form (design). */
  existing: ProcedureFinding[];
  onClose: () => void;
  onSubmit: (data: { segment: string; finding_type: string; values: FindingValues }) => Promise<void>;
  /** Edit / Delete on each recorded finding — left out for a reader who may not write the report. */
  onEditExisting?: (finding: ProcedureFinding) => void;
  onDeleteExisting?: (finding: ProcedureFinding) => void;
}

const GROUP_ICONS: Record<string, { name: MaterialSymbolName; color: string }> = {
  Tattoo: { name: 'sell', color: palette.informative['50'] },
  'Cold Biopsy': { name: 'science', color: palette.informative['50'] },
  Biopsy: { name: 'science', color: palette.informative['50'] },
  Injection: { name: 'syringe', color: palette.informative['50'] },
  'Complication / Additional intervention': { name: 'warning', color: palette.warning['50'] },
};

/** Fields in order, consecutive ones sharing a `panel` gathered into one run (an unpanelled field is a run of its own). */
const panelRuns = (fields: FindingField[]) => fields.reduce<{ panel?: string; fields: FindingField[] }[]>((runs, f) => {
  const last = runs[runs.length - 1];
  if (f.panel && last?.panel === f.panel) last.fields.push(f);
  else runs.push({ panel: f.panel, fields: [f] });
  return runs;
}, []);

/** A hidden follow-up's answer (or one the type no longer serves) is dropped; a procedure note never touched saves the text it shows. */
const cleanValues = (fields: FindingField[], values: FindingValues): FindingValues => {
  const ids = new Set(fields.map((f) => f.id));
  const out = Object.fromEntries(Object.entries(values).filter(([k]) => ids.has(k))) as FindingValues;
  for (const f of fields) {
    if (!findingFieldShown(f, out)) delete out[f.id];
    else if (f.compose && out[f.id] === undefined) out[f.id] = composeNote(f, out);
  }
  return out;
};

/**
 * A segment's findings (design `#findingsDrawer`, "{Segment} — Findings"):
 * what is already recorded there, then a finding type and that type's own
 * fields as the server serves them (with its Intervention panel), then "Add Finding".
 * Editing keeps the segment select, so a finding recorded at the wrong place can move.
 */
export default function FindingDrawer({ open, options, segment: initialSegment, editing, existing, onClose, onSubmit, onEditExisting, onDeleteExisting }: FindingDrawerProps) {
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => buildFindingSchema(options), [options]);
  const { control, handleSubmit, setValue, formState } = useForm<FindingFormValues>({
    resolver: zodResolver(schema), mode: 'onTouched',
    defaultValues: { segment: editing?.segment ?? initialSegment, finding_type: editing?.finding_type ?? '', values: (editing?.values as FindingValues | undefined) ?? {} },
  });
  const segment = useWatch({ control, name: 'segment' });
  const type = useWatch({ control, name: 'finding_type' });
  const watched = useWatch({ control, name: 'values' });
  const values = useMemo(() => (watched ?? {}) as FindingValues, [watched]);
  const fields = findingFieldsOf(options, type);
  // Checked against the cleaned answers, so a follow-up hides with its hidden parent (no removal method → no Resection).
  const shown = useMemo(() => {
    const visible = cleanValues(fields, values);
    return fields.filter((f) => findingFieldShown(f, visible));
  }, [fields, values]);
  const groups = [...new Set(shown.flatMap((f) => (f.group ? [f.group] : [])))];

  const submit = handleSubmit(async (data) => {
    setError(null);
    try { await onSubmit({ segment: data.segment, finding_type: data.finding_type, values: cleanValues(findingFieldsOf(options, data.finding_type), data.values as FindingValues) }); onClose(); }
    catch (e) { setError(describeApiError(e, 'Could not save this finding.')); }
  });

  const render = (f: FindingField) => <FindingValueField key={f.id} field={f} options={options} control={control} values={values} required={isRequiredFindingField(type, f)} />;

  return (
    <CustomDrawer open={open} title={`${options.segments.find((s) => s.id === segment)?.label ?? 'Segment'} — Findings`} onClose={onClose} drawerWidth={{ xs: '100vw', sm: '520px', md: '640px' }}>
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, pb: 2 }}>
          {existing.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pb: 2, borderBottom: `1px solid ${palette.neutral['10']}` }}>
              <Typography sx={overlineSx}>Recorded here ({existing.length})</Typography>
              {existing.map((f) => (
                <RecordedFinding
                  key={f.uuid} finding={f} options={options} label={options.finding_types.find((t) => t.id === f.finding_type)?.label ?? f.finding_type}
                  onEdit={onEditExisting && (() => onEditExisting(f))} onDelete={onDeleteExisting && (() => onDeleteExisting(f))}
                />
              ))}
            </Box>
          )}
          {editing && <Box><CustomLabel label="Segment" isRequired /><RHFSelect<FindingFormValues> name="segment" control={control} placeholder="Select" items={options.segments.map((s) => ({ value: s.id, label: s.label }))} bgWhite enableDeselect={false} /></Box>}
          <Box>
            <CustomLabel label="Finding type" isRequired />
            <Controller name="finding_type" control={control} render={({ field, fieldState }) => (
              <CustomSelect
                name="finding_type" placeholder="Select" value={field.value} items={options.finding_types.map((t) => ({ value: t.id, label: t.label }))} bgWhite enableDeselect={false}
                hasError={Boolean(fieldState.error)} errorMessage={fieldState.error?.message}
                // A new type starts from a clean slate — the last type's answers do not carry over.
                onChange={(e) => { field.onChange(e.target.value); setValue('values', {}); }}
              />
            )} />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
            {panelRuns(shown.filter((f) => !f.group)).map((run) => (run.panel ? (
              <Box key={run.fields[0].id} sx={{ ...panelSx, gridColumn: '1 / -1' }}>
                <Typography sx={overlineSx}>{run.panel}</Typography>
                {run.fields.map(render)}
              </Box>
            ) : run.fields.map((f) => (
              <Box key={f.id} sx={{ gridColumn: f.half ? 'span 1' : '1 / -1', ...(f.indent && { ml: 2, pl: 2, borderLeft: `2px solid ${palette.neutral['10']}` }) }}>{render(f)}</Box>
            ))))}
          </Box>
          {groups.length > 0 && (
            <Box sx={{ ...panelSx, p: 2, gap: 2.5 }}>
              <Typography sx={{ ...overlineSx, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <MaterialSymbol name="stethoscope" size={16} />Intervention
              </Typography>
              {groups.map((g) => (
                <Box key={g} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Typography sx={groupHeadSx}>
                    {GROUP_ICONS[g] && <MaterialSymbol name={GROUP_ICONS[g].name} size={16} sx={{ color: GROUP_ICONS[g].color }} />}{g}
                  </Typography>
                  {shown.filter((f) => f.group === g).map(render)}
                </Box>
              ))}
            </Box>
          )}
        </Box>
        <DrawerFormFooter error={error} isSaving={formState.isSubmitting} saveLabel={editing ? 'Save changes' : 'Add Finding'} onCancel={onClose} />
      </Box>
    </CustomDrawer>
  );
}

/** A finding already recorded at this segment: its type and sentence, with every answer under "Show details", plus Edit / Delete (KAN-2033). */
function RecordedFinding({ finding, label, options, onEdit, onDelete }: {
  finding: ProcedureFinding; label: string; options: ReportOptions; onEdit?: () => void; onDelete?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const details = findingDetails(finding.finding_type, (finding.values ?? {}) as FindingValues, options);
  return (
    <Box sx={recordedCardSx}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>{label}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {details.length > 0 && (
            <ButtonBase aria-expanded={open} onClick={() => setOpen(!open)} sx={{ ...textActionSx, color: palette.primary.main }}>
              {open ? 'Hide details' : 'Show details'}
            </ButtonBase>
          )}
          {onEdit && <IconButton size="small" aria-label={`Edit ${label} finding`} onClick={onEdit}><MaterialSymbol name="edit" size={18} /></IconButton>}
          {onDelete && <IconButton size="small" aria-label={`Delete ${label} finding`} onClick={onDelete}><MaterialSymbol name="delete" size={18} /></IconButton>}
        </Box>
      </Box>
      <Typography sx={{ mt: 0.5, fontSize: 12.5, color: palette.neutral['60'] }}>{finding.narrative}</Typography>
      {open && <FindingDetailList details={details} sx={{ mt: 1, pt: 1, borderTop: `1px solid ${palette.neutral['10']}` }} />}
    </Box>
  );
}

/** A finding's answered fields as label / value rows (`findingDetails`) — the drawer's "Show details" and the report's Findings list (KAN-2035). */
export function FindingDetailList({ details, sx }: { details: [string, string][]; sx?: SxProps<Theme> }) {
  return (
    <Box component="dl" sx={[detailListSx, ...(Array.isArray(sx) ? sx : [sx])]}>
      {details.map(([k, v]) => [
        <Typography key={`${k}-k`} component="dt" sx={{ fontSize: 12.5, color: palette.neutral['60'] }}>{k}</Typography>,
        <Typography key={`${k}-v`} component="dd" sx={{ m: 0, fontSize: 12.5, color: palette.text.primary, whiteSpace: 'pre-wrap' }}>{v}</Typography>,
      ])}
    </Box>
  );
}

/** One of a finding type's own answers, bound to `values.<id>` in the drawer's form, with its zod message under it. */
function FindingValueField({ field: f, options, control, values, required = false }: { field: FindingField; options: ReportOptions; control: Control<FindingFormValues>; values: FindingValues; required?: boolean }) {
  return (
    <Controller
      name={`values.${f.id}`} control={control}
      render={({ field, fieldState }) => {
        const value = field.value as unknown;
        const set = field.onChange;
        const error = fieldState.error?.message;
        const below = error ? <FieldError message={error} /> : null;
        const opts = findingFieldChoices(f, value);
        switch (f.kind) {
          case 'text':
          case 'number':
            return (
              <Box><CustomLabel label={f.label} />
                <CustomInput name={f.id} placeholder={f.placeholder ?? ''} value={String(value ?? '')} isNumeric={f.kind === 'number'} isDecimal={f.kind === 'number' && f.integer === false}
                  hasError={Boolean(error)} errorMessage={error} onChange={(e) => set(e.target.value)} onBlur={field.onBlur} bgWhite />
              </Box>
            );
          case 'range': {
            const r = (value as { from?: string; to?: string } | undefined) ?? {};
            return (
              <Box><CustomLabel label={f.label} isRequired={required} /><Box sx={{ display: 'flex', gap: 1 }}>
                <CustomInput name={`${f.id}-from`} placeholder="From" value={r.from ?? ''} isNumeric isDecimal hasError={Boolean(error)} onChange={(e) => set({ ...r, from: e.target.value })} onBlur={field.onBlur} bgWhite ariaLabel={`${f.label} from`} />
                <CustomInput name={`${f.id}-to`} placeholder="To" value={r.to ?? ''} isNumeric isDecimal hasError={Boolean(error)} onChange={(e) => set({ ...r, to: e.target.value })} onBlur={field.onBlur} bgWhite ariaLabel={`${f.label} to`} />
              </Box>{below}</Box>
            );
          }
          case 'select':
            return (
              <Box><CustomLabel label={f.label} /><Box sx={{ display: 'flex', gap: 0.75, alignItems: 'flex-start' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <CustomSelect name={f.id} placeholder="Select" value={String(value ?? '')} items={opts.map((o) => ({ value: o, label: o }))} onChange={(e) => set(e.target.value)} bgWhite searchable={opts.length > 8} />
                </Box>
                {f.clearable && Boolean(value) && (
                  <ButtonBase title={`Clear ${f.label.toLowerCase()}`} aria-label={`Clear ${f.label.toLowerCase()}`} onClick={() => set('')} sx={clearButtonSx}>
                    <MaterialSymbol name="close" size={16} />
                  </ButtonBase>
                )}
              </Box></Box>
            );
          case 'segmented':
            return (
              <Box><CustomLabel label={f.label} /><Box role="group" aria-label={f.label} sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                {opts.map((o) => <ButtonBase key={o} aria-pressed={value === o} onClick={() => set(value === o ? '' : o)} sx={chipSx(value === o)}>{o}</ButtonBase>)}
              </Box></Box>
            );
          case 'checks':
            // One per line in a bordered box, like the hemostasis checklist (design).
            return (
              <Box><CustomLabel label={f.label} />
                <Box sx={{ ...boxedSx, px: 1.25, py: 1 }}>
                  <CheckboxGroupField value={Array.isArray(value) ? (value as string[]) : []} onChange={set} options={opts.map((o) => ({ code: o, label: o }))} aria-label={f.label} minColumn="100%" />
                </Box>
              </Box>
            );
          case 'check':
            return <CustomCheckbox label={f.label} checked={Boolean(value)} onChange={set} />;
          case 'textarea':
            return <Box>{!f.label_hidden && <CustomLabel label={f.label} isRequired={required} />}<CustomTextArea disableResize name={f.id} placeholder={f.placeholder ?? ''} value={String(value ?? '')} minRow={3} onChange={(e) => set(e.target.value)} hasError={Boolean(error)} errorMessage={error} /></Box>;
          case 'dose': {
            const d = (value as { count?: string; volume?: string } | undefined) ?? {};
            return (
              <Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
                  <Box><CustomLabel label="No. of injections" /><CustomInput name={`${f.id}-count`} placeholder="e.g. 3" value={d.count ?? ''} isNumeric hasError={Boolean(error)} onChange={(e) => set({ ...d, count: e.target.value })} onBlur={field.onBlur} bgWhite /></Box>
                  <Box><CustomLabel label="Vol / injection (mL)" /><CustomInput name={`${f.id}-volume`} placeholder="e.g. 1" value={d.volume ?? ''} isDecimal hasError={Boolean(error)} onChange={(e) => set({ ...d, volume: e.target.value })} onBlur={field.onBlur} bgWhite /></Box>
                  <Box><CustomLabel label="Total vol (mL) — auto" /><CustomInput name={`${f.id}-total`} placeholder="auto" value={doseTotal(d)} disableField onChange={() => undefined} bgWhite /></Box>
                </Box>
                {below}
              </Box>
            );
          }
          case 'sescd':
            return <SesCdField label={f.label} rows={options.ses_cd_rows} value={(value as SesCdValue | undefined) ?? {}} onChange={set} />;
          case 'hemostasis':
            return <HemostasisField label={f.label} alert={f.alert} methods={f.methods ?? options.hemostasis_methods} outcomes={options.hemostasis_outcomes} value={(value as HemostasisValue | undefined) ?? {}} onChange={set} />;
          case 'note': {
            // Untouched, the note reads its composed text; Regenerate rewrites it after the answers change.
            const text = value === undefined ? composeNote(f, values) : String(value);
            return (
              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <CustomLabel label={f.label} />
                  <ButtonBase onClick={() => set(composeNote(f, values))} sx={textActionSx}>
                    <MaterialSymbol name="restart_alt" size={16} />Regenerate
                  </ButtonBase>
                </Box>
                <CustomTextArea disableResize name={f.id} placeholder={f.placeholder ?? ''} value={text} minRow={3} onChange={(e) => set(e.target.value)} />
              </Box>
            );
          }
          default:
            return <></>;
        }
      }}
    />
  );
}

/** "Hemostasis / management method": a checklist where each ticked method opens its own inputs and Outcome (design). */
function HemostasisField({ label, alert, methods, outcomes, value, onChange }: {
  label: string; alert?: boolean; methods: HemostasisMethod[]; outcomes: string[]; value: HemostasisValue; onChange: (v: HemostasisValue) => void;
}) {
  const toggle = (method: string, on: boolean) => {
    const next = { ...value };
    if (on) next[method] = {};
    else delete next[method];
    onChange(next);
  };
  const setInput = (method: string, id: string, v: string) => onChange({ ...value, [method]: { ...value[method], [id]: v } });
  const input = (method: string, i: HemostasisInput) => {
    const entry = value[method];
    const name = `hemostasis-${method}-${i.id}`;
    const set = (v: string) => setInput(method, i.id, v);
    switch (i.kind) {
      case 'select':
        return <CustomSelect name={name} placeholder="Select" value={entry[i.id] ?? ''} items={(i.options ?? []).map((o) => ({ value: o, label: o }))} onChange={(e) => set(e.target.value)} bgWhite />;
      case 'total':
        return <CustomInput name={name} placeholder="auto" value={doseTotal(entry)} disableField onChange={() => undefined} bgWhite />;
      case 'textarea':
        return <CustomTextArea disableResize name={name} placeholder={i.placeholder ?? ''} value={entry[i.id] ?? ''} minRow={3} onChange={(e) => set(e.target.value)} />;
      default:
        return <CustomInput name={name} placeholder={i.placeholder ?? ''} value={entry[i.id] ?? ''} isNumeric={i.kind === 'number'} isDecimal={i.kind === 'decimal'} onChange={(e) => set(e.target.value)} bgWhite />;
    }
  };
  return (
    <Box>
      {alert ? (
        <Typography sx={{ ...groupHeadSx, mb: 1 }}>
          <MaterialSymbol name="warning" size={16} sx={{ color: palette.negative.main }} />{label}
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <CustomLabel label={label} />
          {Object.keys(value).length > 0 && <ButtonBase onClick={() => onChange({})} sx={{ ...textActionSx, mb: 1 }}>Clear all</ButtonBase>}
        </Box>
      )}
      <Box sx={{ ...boxedSx, py: 0.5 }}>
        {methods.map((m) => {
          const entry = value[m.label];
          // A textarea spans the row; the rest sit three across when they come in threes (an injection's dose), else two.
          const short = m.inputs.filter((i) => i.kind !== 'textarea').length;
          const cols = short % 3 === 0 ? 3 : Math.min(short, 2);
          return (
            <Box key={m.label} sx={{ px: 1.25, py: 0.5 }}>
              <CustomCheckbox label={m.label} checked={Boolean(entry)} onChange={(on) => toggle(m.label, on)} />
              {entry && (m.inputs.length > 0 || m.outcome) && (
                <Box sx={{ ml: 3, mt: 0.75, mb: 1, p: 1.25, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  {m.inputs.length > 0 && (
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: `repeat(${Math.max(cols, 1)}, minmax(0, 1fr))` }, gap: 1 }}>
                      {m.inputs.map((i) => <Box key={i.id} sx={i.kind === 'textarea' ? { gridColumn: '1 / -1' } : undefined}><CustomLabel label={i.label} />{input(m.label, i)}</Box>)}
                    </Box>
                  )}
                  {m.outcome && (
                    <Box><CustomLabel label="Outcome" /><Box role="group" aria-label="Outcome" sx={{ display: 'flex', gap: 0.75 }}>
                      {outcomes.map((o) => (
                        <ButtonBase key={o} aria-pressed={entry.outcome === o} onClick={() => setInput(m.label, 'outcome', entry.outcome === o ? '' : o)} sx={chipSx(entry.outcome === o)}>{o}</ButtonBase>
                      ))}
                    </Box>
                    </Box>
                  )}
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

/** "Crohn's Disease — SES-CD Score" (design): four rows of 0–3 buttons, the segment's total and its grade below. */
function SesCdField({ label, rows, value, onChange }: { label: string; rows: SesCdRow[]; value: SesCdValue; onChange: (v: SesCdValue) => void }) {
  const pick = (row: string, score: number) => {
    const next = { ...value };
    if (next[row] === score) delete next[row];
    else next[row] = score;
    onChange(next);
  };
  const score = sesCdScore(value, rows);
  const grade = sesCdGrade(score);
  const tone = SES_CD_TONES[grade];
  return (
    <Box>
      <CustomLabel label={label} />
      <Box sx={{ ...boxedSx, overflow: 'hidden' }}>
        {rows.map((r) => (
          <Box key={r.id} sx={{ p: 1, '&:not(:last-of-type)': { borderBottom: `1px solid ${palette.neutral['10']}` } }}>
            <Typography sx={{ mb: 0.5, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>{r.label}</Typography>
            <Box role="group" aria-label={r.label} sx={{ display: 'flex', gap: 0.5 }}>
              {r.options.map((o, i) => (
                <ButtonBase key={o} title={o} aria-pressed={value[r.id] === i} onClick={() => pick(r.id, i)} sx={sesButtonSx(value[r.id] === i)}>
                  <Typography component="span" sx={{ fontSize: 12, fontWeight: 700 }}>{i}</Typography>
                  <Typography component="span" sx={{ fontSize: 10, lineHeight: 1.2, textAlign: 'center' }}>{o}</Typography>
                </ButtonBase>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: 1, px: 1.5, py: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderRadius: '8px', border: `1px solid ${tone.border}`, backgroundColor: tone.bg, color: tone.color }}>
        <Typography sx={{ fontSize: 12, fontWeight: 600 }}>Segment SES-CD score: {score} / 12</Typography>
        <Typography sx={{ fontSize: 12, fontWeight: 700 }}>{grade}</Typography>
      </Box>
      <Typography sx={{ mt: 0.75, fontSize: 12, color: palette.neutral['60'] }}>Total SES-CD = sum of all scored segments. Click a button again to deselect.</Typography>
    </Box>
  );
}
