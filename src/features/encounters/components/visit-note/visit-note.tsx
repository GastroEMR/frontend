import { useState, type ReactNode } from 'react';
import { Autocomplete, Box, ButtonBase, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  ConfirmationPopUp, CustomButton, CustomInput, CustomMultiSelect, CustomSelect, CustomTextArea, DatePickerField, LookupDeniedHint,
  MacroTextArea, MaterialSymbol, RadioGroupField, TimePickerField,
} from '../../../../components/common';
import { customInputStyles } from '../../../../components/common/custom-input/custom-input-styles';
import { columnLabel } from '../../../../lib/note-layout';
import { palette } from '../../../../theme/palette';
import { hiddenScrollbarSx } from '../../../../theme/scrollbar';
import PermissionGate from '../../../auth/components/permission-gate';
import { ACCESS_DENIED_TOOLTIP, useCan } from '../../../auth/hooks/use-permissions';
import {
  emptySections,
  isLookup,
  isTableValue,
  type VisitNoteFacts,
  type VisitNoteField,
  type VisitNoteTemplate,
  type VisitNoteValue,
} from '../../constants/visit-note-templates';
import { displayAutoValue, joinLookupValue, NOTE_DATE, parseNoteDate, splitLookupValue } from '../../data/note-values';
import { formatSignedAt, signerLabel } from '../../data/format';
import { useLookupOptions } from '../../hooks/use-lookup-options';
import { chipSx, fieldLabelSx, sectionCardSx, sectionTitleSx } from '../styles';
import LookupField, { ExtraLines } from './lookup-field';
import { oneLineSx, signedLineSx } from './visit-note-styles';

/** A section's questions, two to a row on anything wider than a phone. */
const fieldGridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 } as const;

const blankRow = (columns: string[]) => columns.map(() => '');

/** The rows a flowsheet holds, squared off to its columns. */
const tableRows = (value: VisitNoteValue | undefined, columns: string[]) =>
  (isTableValue(value) ? value : []).map((row) => columns.map((_, i) => row[i] ?? ''));

const rowHasData = (row: string[]) => row.some((cell) => cell.trim() !== '');

/**
 * A flowsheet: one line per observation, under the headings the template's
 * table declares.
 *
 * Lines are added on purpose rather than appearing under the last one — a
 * blank row that grows itself reads as an unfinished entry on a note somebody
 * is about to sign. Removing a line that holds readings asks first, because
 * there is no undo on a note.
 */
function FlowsheetTable({ field, value, readOnly, onChange }: {
  field: VisitNoteField; value: VisitNoteValue | undefined; readOnly: boolean; onChange: (value: VisitNoteValue) => void;
}) {
  const columns = field.columns ?? [];
  // The medication tables pick from the inventory; one list serves every table on the screen.
  const meds = useLookupOptions(!readOnly && columns.includes('medication') ? 'medications' : undefined);
  const stored = tableRows(value, columns);
  // A flowsheet opens with a line to write on; further lines are asked for.
  // The blank one is not an answer — nothing empty is saved or counted.
  const rows = !readOnly && stored.length === 0 ? [blankRow(columns)] : stored;
  const [confirming, setConfirming] = useState<number | null>(null);

  const visible = readOnly ? rows.filter(rowHasData) : rows;
  const setCell = (rowIndex: number, cellIndex: number, cell: string) => {
    const next = rows.map((row) => [...row]);
    next[rowIndex][cellIndex] = cell;
    onChange(next);
  };
  const removeRow = (rowIndex: number) => onChange(rows.filter((_, index) => index !== rowIndex));

  if (readOnly && visible.length === 0) {
    return <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>—</Typography>;
  }

  // KAN-1905: each column keeps room for its control; a table wider than the sheet scrolls sideways
  // inside its frame instead of crushing the inputs to a few pixels each.
  const track = `${columns.map((column) => (column === 'time' ? 'minmax(175px, 1fr)' : 'minmax(120px, 1fr)')).join(' ')}${readOnly ? '' : ' 44px'}`;

  return (
    <Box>
      {meds.denied && <LookupDeniedHint thing="the medication list" />}
      <Box sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', overflowX: 'auto' }}>
        <Box sx={{ minWidth: 'fit-content' }}>
        <Box
          sx={{
            display: 'grid', gridTemplateColumns: track, gap: 0.75, px: 1, py: 0.75,
            backgroundColor: palette.neutral['05'], borderBottom: `1px solid ${palette.neutral['10']}`,
          }}
        >
          {columns.map((column) => (
            <Typography key={column} sx={{ fontSize: 11.5, fontWeight: 600, color: palette.text.secondary }}>
              {columnLabel(column)}
            </Typography>
          ))}
          {!readOnly && <span />}
        </Box>
        {visible.map((row, rowIndex) => (
          <Box
            key={rowIndex}
            sx={{
              display: 'grid', gridTemplateColumns: track, gap: 0.75, px: 1, py: 0.5, alignItems: 'center',
              borderBottom: rowIndex < visible.length - 1 ? `1px solid ${palette.neutral['05']}` : 'none',
            }}
          >
            {columns.map((column, cellIndex) => {
              const text = row[cellIndex] ?? '';
              const name = `${field.key}-${rowIndex}-${column}`;
              const ariaLabel = `${columnLabel(column)}, row ${rowIndex + 1}`;
              if (readOnly) {
                return <Typography key={column} sx={{ fontSize: 13, color: palette.text.primary }}>{text || '—'}</Typography>;
              }
              // A time is picked, as everywhere else; an older free-typed one ("10am") stays a text box so it is not lost.
              if (column === 'time' && (text === '' || /^\d{2}:\d{2}$/.test(text))) {
                return <TimePickerField key={column} value={text} onChange={(time) => setCell(rowIndex, cellIndex, time)} fontSize="14px" showClearIcon={false} />;
              }
              const input = (
                <CustomInput
                  key={column}
                  name={name}
                  ariaLabel={ariaLabel}
                  placeholder=""
                  value={text}
                  onChange={(e) => setCell(rowIndex, cellIndex, e.target.value)}
                />
              );
              if (column !== 'medication' || meds.denied) return input;
              // One box, the row's height: the inventory is offered as it is typed, and a medication it does not list is kept as typed.
              return (
                <Autocomplete
                  key={column}
                  freeSolo
                  openOnFocus
                  options={meds.options.map((option) => option.value)}
                  loading={meds.loading}
                  value={text}
                  inputValue={text}
                  onInputChange={(_, next) => { if (next !== text) setCell(rowIndex, cellIndex, next); }}
                  renderInput={(params) => (
                    // A label, so a click on the arrow lands in the box and opens the list like the selects beside it.
                    <Box component="label" ref={params.InputProps.ref} sx={{ ...customInputStyles.textFieldRoot, cursor: 'text' }}>
                      <Box component="input" {...params.inputProps} name={name} aria-label={ariaLabel} placeholder="Select" sx={customInputStyles.textFieldInput} />
                      <ArrowDropDownIcon sx={{ color: palette.text.secondary, flexShrink: 0, cursor: 'pointer' }} />
                    </Box>
                  )}
                />
              );
            })}
            {!readOnly && (
              <IconButton
                size="small"
                aria-label={`Delete row ${rowIndex + 1}`}
                onClick={() => (rowHasData(row) ? setConfirming(rowIndex) : removeRow(rowIndex))}
              >
                <DeleteOutlineIcon sx={{ fontSize: 18, color: palette.negative.main }} />
              </IconButton>
            )}
          </Box>
        ))}
        </Box>
      </Box>
      {!readOnly && (
        <CustomButton
          variant="outline"
          size="sm"
          icon={<AddIcon sx={{ fontSize: 16 }} />}
          onClick={() => onChange([...rows, blankRow(columns)])}
          sx={{ marginTop: '8px' }}
        >
          Add Row
        </CustomButton>
      )}
      <ConfirmationPopUp
        open={confirming !== null}
        title="Delete this row?"
        message="This row has readings in it. Deleting it loses them — the note has no undo."
        confirmLabel="Delete row"
        destructive
        onClose={() => setConfirming(null)}
        onConfirm={() => { if (confirming !== null) removeRow(confirming); setConfirming(null); }}
      />
    </Box>
  );
}

/** One of the options, as a dropdown or radio buttons. An answer the options do not
 *  list (the chart's, or a draft's from before the template changed) is shown, not dropped. */
function ChoicePicker({ field, value, onChange }: { field: VisitNoteField; value: string; onChange: (value: string) => void }) {
  const options = field.options ?? [];
  const items = value && !options.includes(value) ? [value, ...options] : options;
  if (field.choice === 'radio') {
    return <RadioGroupField aria-label={field.label} value={value} options={items.map((option) => ({ code: option, label: option }))} onChange={onChange} />;
  }
  return (
    <CustomSelect
      name={field.key}
      ariaLabel={field.label}
      placeholder="Select"
      value={value}
      items={items.map((option) => ({ value: option, label: option }))}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** One question — a prose box, a picker, or the flowsheet its template declares. */
function Field({ field, value, facts, patientUuid, readOnly, onChange, onDateError }: {
  field: VisitNoteField;
  value: VisitNoteValue | undefined;
  facts: VisitNoteFacts;
  patientUuid: string;
  readOnly: boolean;
  onChange: (value: VisitNoteValue) => void;
  /** A date box's own complaint ("Invalid date."), and `null` once it is resolved. */
  onDateError: (message: string | null) => void;
}) {
  const label = !field.labelHidden && <Typography component="label" sx={fieldLabelSx}>{field.label}</Typography>;
  const cellSx = { minWidth: 0, ...(field.span ? { gridColumn: '1 / -1' } : null) };
  // A header row opens filled from the visit and stays an ordinary field: the
  // clinician can correct it, and what they pick or type is saved as its
  // answer. Its control is the catalog's `value_type`.
  if (field.type === 'auto') {
    // Untouched (undefined) shows the visit's value; blank means the clinician cleared it.
    const fact = typeof value === 'string' ? value : facts[field.source ?? ''] ?? '';
    if (isLookup(field.control)) {
      return (
        <Box sx={cellSx}>
          {label}
          <LookupField field={field} kind={field.control} value={fact} patientUuid={patientUuid} readOnly={readOnly} onChange={onChange} />
        </Box>
      );
    }
    if (readOnly) {
      return (
        <Box sx={cellSx}>
          {label}
          <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>{displayAutoValue(field, fact) || '—'}</Typography>
        </Box>
      );
    }
    const control = (() => {
      switch (field.control) {
        case 'date':
          return (
            <DatePickerField
              name={field.key}
              value={parseNoteDate(fact)}
              onChange={(date) => onChange(date ? date.format(NOTE_DATE) : '')}
              onError={onDateError}
              fontSize="14px"
              disableFuture={field.source === 'patient-date-of-birth'}
            />
          );
        case 'choice':
          return <ChoicePicker field={field} value={fact} onChange={onChange} />;
        case 'multiline':
          return <CustomTextArea name={field.key} placeholder="" value={fact} minRow={2} onChange={(e) => onChange(e.target.value)} />;
        default:
          return (
            <CustomInput
              name={field.key}
              ariaLabel={field.label}
              placeholder=""
              value={fact}
              onChange={(e) => onChange(e.target.value)}
            />
          );
      }
    })();
    return <Box sx={cellSx}>{label}{control}</Box>;
  }
  // A row picked from a master or the chart — people, codes, one vitals entry.
  if (field.type === 'lookup' && isLookup(field.control)) {
    return (
      <Box sx={{ minWidth: 0, gridColumn: '1 / -1' }}>
        {label}
        <LookupField field={field} kind={field.control} value={typeof value === 'string' ? value : ''} patientUuid={patientUuid} readOnly={readOnly} onChange={onChange} />
      </Box>
    );
  }
  if (field.type === 'table') {
    return (
      <Box sx={{ minWidth: 0, gridColumn: '1 / -1' }}>
        {!field.labelHidden && <Typography sx={fieldLabelSx}>{field.label}</Typography>}
        <FlowsheetTable field={field} value={value} readOnly={readOnly} onChange={onChange} />
      </Box>
    );
  }
  const text = typeof value === 'string' ? value : '';
  // A signed note prints rather than asks: the answer stands where its control
  // stood, so the note reads the same before and after it was filed.
  if (readOnly) {
    return (
      <Box sx={{ minWidth: 0, ...(field.span ? { gridColumn: '1 / -1' } : null) }}>
        {!field.labelHidden && <Typography sx={fieldLabelSx}>{field.label}</Typography>}
        <Typography sx={{ fontSize: 14, color: palette.text.primary, whiteSpace: 'pre-line' }}>
          {(field.type === 'date' ? displayAutoValue(field, text) : text) || '—'}
        </Typography>
      </Box>
    );
  }
  const control = (() => {
    switch (field.type) {
      case 'select': {
        const options = field.options ?? [];
        if (field.choice === 'multiselect') {
          // Picked options one per line, in the template's order; a line the options no longer list is kept apart.
          const { selected, extra } = splitLookupValue(text, (line) => options.includes(line));
          const pick = (picked: string[]) => onChange(joinLookupValue(options.filter((option) => picked.includes(option)), extra));
          return (
            <Box>
              <CustomMultiSelect
                placeholder="Select"
                options={options.map((option) => ({ key: option, value: option }))}
                value={selected}
                onChange={pick}
                enableSearch
                bgWhite
              />
              {selected.length > 0 && (
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1 }} aria-label={`${field.label} picks`}>
                  {selected.map((option) => (
                    <ButtonBase
                      key={option}
                      aria-label={`Remove ${option}`}
                      title={option}
                      onClick={() => pick(selected.filter((item) => item !== option))}
                      sx={{ ...chipSx(true), display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                    >
                      {option}<MaterialSymbol name="close" size={14} />
                    </ButtonBase>
                  ))}
                </Box>
              )}
              <ExtraLines lines={extra} onRemove={(line) => onChange(joinLookupValue(selected, extra.filter((item) => item !== line)))} />
            </Box>
          );
        }
        return <ChoicePicker field={field} value={text} onChange={onChange} />;
      }
      case 'textarea':
        return (
          <MacroTextArea disableResize
            name={field.key}
            placeholder={field.placeholder}
            value={text}
            minRow={field.rows ?? 3}
            onChange={onChange}
          />
        );
      case 'time':
        return <TimePickerField value={text} onChange={onChange} fontSize="14px" />;
      case 'date':
        return (
          <DatePickerField
            name={field.key}
            value={parseNoteDate(text)}
            onChange={(date) => onChange(date ? date.format(NOTE_DATE) : '')}
            onError={onDateError}
            fontSize="14px"
          />
        );
      default:
        return (
          <CustomInput
            name={field.key}
            ariaLabel={field.label}
            placeholder={field.placeholder ?? ''}
            value={text}
            onChange={(e) => onChange(e.target.value)}
          />
        );
    }
  })();

  return (
    <Box sx={{ minWidth: 0, ...(field.span ? { gridColumn: '1 / -1' } : null) }}>
      {!field.labelHidden && <Typography component="label" sx={fieldLabelSx}>{field.label}</Typography>}
      {control}
    </Box>
  );
}

/**
 * The clinic visit note (design `screens/clinic-visit.html` → the centre
 * column): a template picker, the template's sections as cards, and one
 * footer that says what is still empty and commits the note.
 *
 * UI only — the note lives in the caller's state and is not filed anywhere
 * until the clinical encounter endpoints exist.
 */
export default function VisitNote({
  templates,
  template,
  values,
  facts,
  patientUuid,
  isSaving,
  signed,
  canSign,
  onTemplate,
  onChange,
  onDateError,
  onSaveDraft,
  onSign,
  onWithdraw,
  below,
}: {
  templates: VisitNoteTemplate[];
  template: VisitNoteTemplate;
  values: Record<string, VisitNoteValue>;
  /** The visit's own facts, for the template's header rows. */
  facts: VisitNoteFacts;
  /** The chart the note's lookups (vitals) read. */
  patientUuid: string;
  isSaving: boolean;
  /** Set once the note is filed: who signed it and when. */
  signed: { signed_name: string; signed_at: string | null; signer_role?: string } | null;
  /** The signed-in user is the encounter's provider — the only one who may sign (KAN-1918). */
  canSign: boolean;
  /** The chosen template's uuid. */
  onTemplate: (id: string) => void;
  onChange: (key: string, value: VisitNoteValue) => void;
  /** A date box showing what it must not save (KAN-1817): the editor blocks every save until it clears. */
  onDateError: (key: string, message: string | null) => void;
  onSaveDraft: () => void;
  onSign: () => void;
  onWithdraw: () => void;
  /** Cards that follow the template's sections on the sheet (the visit's Coding card). */
  below?: ReactNode;
}) {
  const empty = emptySections(template, values);
  // KAN-2456: switching templates is Use note templates / macros; without it the note stays on the one it opened on.
  const canUseTemplates = useCan('encounters.use_templates');
  // A 160-character section title would otherwise fill the footer on its own (KAN-1905).
  const named = empty.slice(0, 2).map((name) => (name.length > 40 ? `${name.slice(0, 40)}…` : name)).join(', ');
  const rest = empty.length - 2;
  const titleLabel = template.inactive ? `${template.title} (Inactive)` : template.title;
  // KAN-2050: a long template name stays one line, cut with "…"; hovering reads the whole name.
  const renderField = (field: VisitNoteField) => (
    <Field
      key={field.key}
      field={field}
      value={values[field.key]}
      facts={facts}
      patientUuid={patientUuid}
      readOnly={Boolean(signed)}
      onChange={(value) => onChange(field.key, value)}
      onDateError={(message) => onDateError(field.key, message)}
    />
  );
  const footerTitle = (
    <Box component="span" title={template.title} sx={{ display: 'inline-block', maxWidth: 240, verticalAlign: 'bottom', ...oneLineSx }}>{template.title}</Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      {/* The page is grey; the note is one white sheet scrolling on it. */}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: { xs: 1.5, md: 2 }, ...hiddenScrollbarSx }}>
      <Box sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', backgroundColor: palette.solid.white }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, p: 1.5, borderBottom: `1px solid ${palette.neutral['10']}` }}>
        {/* The document names itself: "Visit note" is what every one of these
            is, where the template's name is which one is on the desk. */}
        <Typography component="h2" title={titleLabel} sx={{ fontSize: 15, fontWeight: 600, color: template.inactive ? palette.negative.main : palette.text.primary, flex: '1 1 140px', minWidth: 0, ...oneLineSx }}>
          {titleLabel}
        </Typography>
        {/* The template drives the document, so it sits with the document's
            actions rather than reading as a caption on the title. */}
        <Tooltip title={canUseTemplates ? '' : ACCESS_DENIED_TOOLTIP}>
        <Box sx={{ width: { xs: '100%', sm: 260 }, display: signed ? 'none' : 'block' }}>
          <CustomSelect
            isDisabled={!canUseTemplates}
            name="visit-note-template"
            ariaLabel="Note template"
            placeholder="Select"
            value={template.id}
            items={templates.map((option) => {
              const label = option.inactive ? `${option.title} (Inactive)` : option.title;
              return { value: option.id, label, ...(option.inactive && { child: <Typography sx={{ fontSize: 14, color: palette.negative.main }}>{label}</Typography> }) };
            })}
            showSelectedChild
            enableDeselect={false}
            onChange={(e) => onTemplate(e.target.value)}
          />
        </Box>
        </Tooltip>
      </Box>

      {/* KAN-1905: labels, text rows and template lines a template typed without spaces wrap inside the sheet. */}
      <Box sx={{ p: 1.5, overflowWrap: 'anywhere' }}>
        {template.sections.map((section) => {
          // A section with no title and one field (the header rows) takes the
          // field's label as its title, so the label sits beside the green bar
          // like every other section's, not on a line below an empty one.
          const promoted = !section.title && section.fields.length === 1;
          const fields = promoted ? [{ ...section.fields[0], labelHidden: true }] : section.fields;
          // KAN-1905: a line of the template's own text ("Dear Colleague,", a consent paragraph) asks nothing —
          // it reads as prose on the sheet, not as an empty card under a bold heading.
          if (!section.fields.length && !section.note) {
            return (
              <Typography
                key={section.id}
                sx={{
                  fontSize: section.bold ? 15 : 13.5, fontWeight: section.bold ? 600 : 400, textAlign: section.align ?? 'left',
                  lineHeight: 1.6, color: palette.text.primary, whiteSpace: 'pre-line', px: 0.5, mb: 1.5,
                }}
              >
                {section.title}
              </Typography>
            );
          }
          const title = promoted ? section.fields[0].label : section.title;
          return (
          <Box component="section" key={section.id} id={`note-${section.id}`} sx={sectionCardSx}>
            {title && <Typography component="h3" sx={sectionTitleSx}>{title}</Typography>}
            {section.note && (
              // The template's own lines — printed as the list they are, not
              // run together into a paragraph.
              <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.5, color: palette.text.secondary }}>
                {section.note.split('\n').filter((line) => line.trim() !== '').map((line) => (
                  <Typography component="li" key={line} sx={{ fontSize: 12.5 }}>{line}</Typography>
                ))}
              </Box>
            )}
            {section.split === undefined ? (
              <Box sx={{ ...fieldGridSx, mt: title || section.note ? 1.25 : 0 }}>{fields.map(renderField)}</Box>
            ) : (
              // KAN-1905: a 2-column group — its left rows stacked beside its right rows, as the template lays them out.
              <Box sx={fieldGridSx}>
                {[fields.slice(0, section.split), fields.slice(section.split)].map((column, side) => (
                  <Box key={side} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>{column.map(renderField)}</Box>
                ))}
              </Box>
            )}
          </Box>
          );
        })}
        {below}
      </Box>
      </Box>
      </Box>

      {/* Two names and a count, never the whole list: on a fresh New Patient
          note every section is empty, and seven names wrap the footer onto
          three lines and shove the commit buttons around. */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5, px: { xs: 1.5, md: 2 }, borderTop: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white, flexWrap: 'wrap' }}>
        {signed ? (
          <>
            {/* Phones: the line takes the full width, so Withdraw Signature drops to its own line (right-aligned). */}
            <Typography sx={{ ...signedLineSx, flex: { xs: '1 1 100%', md: 1 }, minWidth: 200 }}>
              Signed by {signerLabel(signed.signed_name, signed.signer_role)}
              {signed.signed_at ? ` · ${formatSignedAt(signed.signed_at)}` : ''}.
              The note is part of the chart.
            </Typography>
            <Box sx={{ ml: 'auto' }}>
              <PermissionGate permission="encounters.unlock_note"><CustomButton variant="outline" loading={isSaving} onClick={onWithdraw}>Withdraw Signature</CustomButton></PermissionGate>
            </Box>
          </>
        ) : (
          <>
            <Typography sx={{ flex: 1, minWidth: 200, fontSize: 12.5, color: palette.text.secondary, overflowWrap: 'anywhere' }}>
              {footerTitle}
              {!canSign
                ? ' · Signing needs Final sign-off & lock and Create / document visit note, and only the encounter provider or a role with Sign any provider\'s encounter can sign this note. Save as Draft keeps what was written.'
                : empty.length === 0
                  ? ' · every section written. Save & Sign asks for your signature, then files it.'
                  : ` · ${empty.length} section${empty.length === 1 ? '' : 's'} still empty — ${named}${rest > 0 ? ` and ${rest} more` : ''}.`}
            </Typography>
            {/* Kept together: on a phone they drop below the line as one row, not one by one. */}
            <Box sx={{ display: 'flex', gap: 1.5, ml: 'auto' }}>
              <PermissionGate permission="encounters.create_visit_note"><CustomButton variant="outline" loading={isSaving} onClick={onSaveDraft}>Save as Draft</CustomButton></PermissionGate>
              <PermissionGate permission="encounters.sign_note">
                <CustomButton variant="primary" loading={isSaving} disabled={!canSign} onClick={onSign}>Save &amp; Sign</CustomButton>
              </PermissionGate>
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
