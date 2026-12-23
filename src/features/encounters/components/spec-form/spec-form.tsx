import { useEffect, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { Controller, useFormContext, useWatch, type Control } from 'react-hook-form';
import { msg } from '../../../../lib/field-schemas';
import { palette } from '../../../../theme/palette';
import { emptyValue, fieldsOf, fillParagraph, isBlank, isVisible } from '../../data/spec-values';
import type { DocSpec, DocValues, SpecField as Field, SpecOption, SpecSection } from '../../types';
import { fieldLabelSx, sectionCardSx, sectionTitleSx } from '../styles';
import SpecField, { FieldError } from './spec-field';

export interface WidgetProps {
  field: Field;
  values: DocValues;
  control: Control<DocValues>;
  disabled: boolean;
  /** Required keys left blank after a blocked sign: a widget reddens its own inputs (the message is printed under it). */
  missing?: ReadonlySet<string>;
}

/** The spec to render; the form itself comes from the surrounding `FormProvider`. */
export interface SpecFormProps {
  spec: DocSpec;
  disabled?: boolean;
  /** A renderer per `widget` hint, for the sheet's custom controls; unlisted widgets render generically. */
  widgets?: Record<string, (props: WidgetProps) => ReactNode>;
  /** Options for `source` fields, by source name. */
  sources?: Record<string, SpecOption[]>;
  /** Extra cards after the spec's sections (a signature card). */
  after?: ReactNode;
  /** Buttons on a card's title line (session "Set as default / Use as default"). */
  sectionActions?: (section: SpecSection) => ReactNode;
  /** Required keys still blank after a blocked sign — marked red until answered. */
  missing?: ReadonlySet<string>;
  /** The patient's date of birth, the floor of a `past_only` date. */
  dob?: string | null;
}

/**
 * A field's grid span. Between the rails a laptop leaves little room, so a wide section
 * (3–4 columns) lays out two across until the screen is large.
 */
const spanOf = (section: SpecSection, field: Field) => ({
  md: `span ${Math.min(field.span ?? 1, section.columns, 2)}`,
  lg: `span ${Math.min(field.span ?? 1, section.columns)}`,
});

const requiredMessage = (field: Field) => (
  field.all_required || field.required_options?.length ? `Tick every required item in ${field.label.toLowerCase()}.`
    : field.type === 'select' || field.type === 'radio' ? msg.select(field.label) : msg.required(field.label));

/**
 * Renders a server spec as a form: sections as cards with a green-barred
 * title, fields in each section's grid, hidden until their `show_when`
 * parent says otherwise. A `compact` section lays its one answer on the
 * title line. One renderer for every document, so a new question is a spec
 * edit only.
 */
export default function SpecForm({ spec, disabled = false, widgets = {}, sources = {}, after, sectionActions, missing, dob }: SpecFormProps) {
  const { control, setValue } = useFormContext<DocValues>();
  const values = useWatch({ control }) as DocValues;

  // A field that hides (Diabetes → No hides Taking insulin) drops its answer, so it comes back blank
  // and anything it shows in turn (Insulin pump) hides and clears on the next pass. Keyed on the hidden
  // answers themselves, so it runs only when one is left to clear (`withoutHidden` clears them again at save).
  const stale = disabled ? '' : fieldsOf(spec).filter((f) => f.show_when && !isVisible(f, values) && !isBlank(values[f.key])).map((f) => f.key).join(',');
  useEffect(() => {
    for (const key of stale ? stale.split(',') : []) {
      const field = fieldsOf(spec).find((f) => f.key === key);
      if (field) setValue(key, emptyValue(field), { shouldDirty: true });
    }
  }, [stale, spec, setValue]);
  // A widget owns several keys; render it once, on its first field.
  const seen = new Set<string>();

  const cell = (section: SpecSection, field: Field, visible: Field[]) => {
    const name = field.widget;
    const widget = name ? widgets[name] : undefined;
    if (name && widget) {
      if (seen.has(name)) return null;
      seen.add(name);
      // A widget owns several keys; each one it leaves blank gets its line under it.
      const blank = visible.filter((f) => f.widget === name && missing?.has(f.key));
      return (
        <Box key={name} data-missing={blank.length ? '' : undefined} sx={{ gridColumn: spanOf(section, field) }}>
          {widget({ field, values, control, disabled, missing })}
          {blank.map((f) => <FieldError key={f.key} message={requiredMessage(f)} />)}
        </Box>
      );
    }
    const topless = field.label_hidden || field.type === 'check';
    // A full-row field has nothing beside it, so it never needs lining up.
    const besideLabel = topless && (field.span ?? 1) < section.columns && visible.some((f) => f !== field && !f.label_hidden && !f.widget && f.type !== 'check' && (f.span ?? 1) < section.columns);
    return (
      <Box key={field.key} data-missing={missing?.has(field.key) ? '' : undefined} sx={{ gridColumn: spanOf(section, field) }}>
        {/* A field with no label on top — an unlabelled select, a checkbox — beside a labelled one (sedation
            history + "Specify other", Last Blood Sugar + Taking insulin) sits level with that field's input. */}
        {besideLabel && (
          <Typography aria-hidden sx={{ ...fieldLabelSx, visibility: 'hidden' }}>&nbsp;</Typography>
        )}
        <Box sx={besideLabel && field.type === 'check' ? { minHeight: 40, display: 'flex', alignItems: 'center' } : undefined}>
          <Controller
            name={field.key} control={control}
            render={({ field: rhf, fieldState }) => (
              <SpecField field={field} value={rhf.value} onChange={rhf.onChange} onBlur={rhf.onBlur} error={fieldState.error?.message ?? (missing?.has(field.key) ? requiredMessage(field) : undefined)} disabled={disabled || Boolean(field.derived)} sourceOptions={field.source ? sources[field.source] : undefined} dob={dob} />
            )}
          />
        </Box>
      </Box>
    );
  };

  return (
    <Box>
      {spec.sections.map((section) => {
        const visible = section.fields.filter((f) => !f.hidden && isVisible(f, values));
        const compact = Boolean(section.compact) && visible.length <= 1;
        return (
          <Box key={section.id} component="section" sx={{ ...sectionCardSx, ...(compact ? { display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: { xs: 1, sm: 3 }, flexWrap: 'wrap' } : {}) }} data-section={section.id}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: compact ? 0 : section.note ? 0.5 : 1.25 }}>
              <Typography component="h3" sx={sectionTitleSx}>{section.title}</Typography>
              {sectionActions?.(section)}
            </Box>
            {section.note && !compact && <Typography sx={{ fontSize: section.paragraphs ? 11.5 : 12, color: palette.text.secondary, mb: section.paragraphs ? 0.5 : 1.25 }}>{section.note}</Typography>}
            {/* Consent text, spaced like the procedure consent quote (ConsentQuote): each paragraph set off above, none trailing. */}
            {section.paragraphs?.map((text, i) => (
              <Typography key={i} sx={{ fontSize: 13, lineHeight: 1.65, color: palette.text.primary, mt: 0.75 }}>
                {fillParagraph(text, values)}
              </Typography>
            ))}
            {compact ? (
              <Box sx={{ flex: 1, minWidth: 0 }}>{visible.map((f) => cell(section, f, visible))}</Box>
            ) : (
              <Box sx={{ display: 'grid', gap: '12px 16px', gridTemplateColumns: { xs: '1fr', md: `repeat(${Math.min(section.columns, 2)}, minmax(0, 1fr))`, lg: `repeat(${section.columns}, minmax(0, 1fr))` } }}>
                {visible.map((f) => cell(section, f, visible))}
              </Box>
            )}
          </Box>
        );
      })}
      {after}
    </Box>
  );
}
