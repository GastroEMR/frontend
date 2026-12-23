import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomDialog, TruncatedText } from '../../../../components/common';
import { ONE_COLUMN_KEY, TABLE_COLUMN_LABELS, layoutBlocks, type LayoutBlock } from '../../../../lib/note-layout';
import { palette } from '../../../../theme/palette';
import { SECTION_PROP_OPTIONS } from '../../constants/documents-constants/note-template-constants';
import { useDefaultPrintConfiguration } from '../../hooks/practice-hooks/practice-use-print-configs';
import type { TemplateField, TemplateSectionRow } from '../../types';
import PrintSheetPreview from '../practice-components/print-sheet-preview';
import { optionLines } from './template-rows';


/** What `Vital Signs - Single Entry` prints: one row of these. */
const SINGLE_VITALS_COLUMNS = ['Weight (lbs/oz)', 'Height (ft/in)', 'BMI', 'BP', 'Pulse'];

export interface TemplatePreviewDialogProps {
  open: boolean;
  onClose: () => void;
  templateName: string;
  /** The API rows, in print order. */
  rows: TemplateSectionRow[];
  fieldByKey: Map<string, TemplateField>;
}

type Row = { key: string; section: TemplateSectionRow; field: TemplateField };

const read = (row: Row) => ({ fieldKey: row.section.field, value: row.section.value });
const prop = (row: Row, name: keyof typeof SECTION_PROP_OPTIONS) =>
  row.section.props[name] ?? SECTION_PROP_OPTIONS[name].fallback;

// `overflowWrap: anywhere` breaks a long unspaced entry inside its column instead of pushing past it.
const labelSx = { fontSize: 12, fontWeight: 700, color: palette.text.primary, lineHeight: 1.6, overflowWrap: 'anywhere' } as const;
const bodySx = { fontSize: 12, color: palette.text.primary, lineHeight: 1.5, overflowWrap: 'anywhere' } as const;
const rule = `1px solid ${palette.neutral['80']}`;

/** A bold title with its blank to the right, or a rule beneath — gGastro's two title positions. */
function Titled({ row, children }: { row: Row; children?: React.ReactNode }) {
  const title = row.section.title || `${row.field.label}:`;
  if (prop(row, 'title_position') === 'right') {
    return (
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'baseline', mb: 1 }}>
        <Typography sx={{ ...labelSx, flex: '0 1 auto', minWidth: 'min(120px, 50%)' }}>{title}</Typography>
        <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      </Box>
    );
  }
  return (
    <Box sx={{ mb: 1 }}>
      <Typography sx={{ ...labelSx, borderBottom: children ? 'none' : rule }}>{title}</Typography>
      {children}
    </Box>
  );
}

/** The header row a table section prints, as the note will: italic headings under a rule. */
function TableHead({ columns }: { columns: string[] }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
        mt: 0.25,
        mb: 2.5,
        px: 0.5,
        borderTop: rule,
        borderBottom: rule,
        ...bodySx,
        fontStyle: 'italic',
      }}
    >
      {columns.map((column) => (
        <span key={column}>{TABLE_COLUMN_LABELS[column] ?? column}</span>
      ))}
    </Box>
  );
}

/** A box to tick, as the paper form prints it: round for one-of (radio), square for any-of (multi-select). */
const markSx = (round: boolean) => ({
  width: 10, height: 10, flex: '0 0 auto', border: `1px solid ${palette.neutral['80']}`, borderRadius: round ? '50%' : '2px',
});

/**
 * A drop-down row as the note will ask it, by its field type: radio and
 * multi-select show their options with a box each; a dropdown shows only an
 * empty picker — its list is the note's, not the printout's.
 */
function ChoicePreview({ row }: { row: Row }) {
  // A narrative row's value is its default answer, not an option list.
  const own = row.field.inputKind === 'narrative' ? [] : optionLines(row.section.value);
  const options = own.length ? own : row.field.options.flatMap((group) => group.items);
  // No options at all (Iron Dosing left blank): the note asks it as free text.
  if (options.length === 0) return <Titled row={row} />;
  const style = prop(row, 'choice_style');
  if (style === 'radio' || style === 'multiselect') {
    return (
      <Titled row={row}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, mt: 0.25 }}>
          {options.map((option) => (
            <Box key={option} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, ...bodySx }}>
              <Box component="span" sx={markSx(style === 'radio')} />
              {option}
            </Box>
          ))}
        </Box>
      </Titled>
    );
  }
  return (
    <Titled row={row}>
      <Box sx={{ display: 'inline-flex', justifyContent: 'space-between', gap: 2, minWidth: 140, px: 0.75, border: rule, ...bodySx, color: palette.text.secondary }}>
        <span>Select</span>
        <span aria-hidden>▾</span>
      </Box>
    </Titled>
  );
}

function PreviewSection({ row }: { row: Row }) {
  const { field, section } = row;
  switch (field.inputKind) {
    case 'layout':
      // KAN-1811: an empty 1-column group still prints its display name, as the note does.
      return section.field === ONE_COLUMN_KEY && section.title
        ? <Typography sx={{ ...labelSx, mb: 1 }}>{section.title}</Typography>
        : <Box sx={{ height: 10 }} />;
    case 'auto':
      // No patient yet: the label prints, the value is the chart's to fill — except a header
      // pick (Patient Gender), drawn by its field type like any drop-down.
      return field.valueType === 'choice' && field.hasValue ? <ChoicePreview row={row} /> : <Titled row={row} />;
    case 'static': {
      const lines = section.value.split('\n').filter(Boolean);
      if (field.key === 'section-header') {
        return (
          <Typography sx={{ ...labelSx, fontSize: 14, mt: 1, mb: 1, borderBottom: rule }}>
            {section.value || field.label}
          </Typography>
        );
      }
      // The row's own words print, never the component's name ("Text:", "List:") beside them
      // (KAN-1811). Only an empty Text or List shows that name, so it still shows where it sits.
      if (!lines.length) return <Typography sx={{ ...labelSx, mb: 1 }}>{section.title || `${field.label}:`}</Typography>;
      if (field.key === 'list') {
        return (
          <>
            {section.title && <Typography sx={labelSx}>{section.title}</Typography>}
            <Box component={prop(row, 'list_type') === 'numbers' ? 'ol' : 'ul'} sx={{ m: 0, mb: 1, pl: 3, ...bodySx }}>
              {lines.map((line, index) => <li key={index}>{line}</li>)}
            </Box>
          </>
        );
      }
      return (
        <>
          <Typography
            sx={{
              ...bodySx,
              mb: 1,
              // Points on paper; the sheet is drawn at CSS px, where 1pt is 4/3 px.
              fontSize: Math.round((Number(prop(row, 'text_size')) * 4) / 3),
              fontWeight: prop(row, 'text_style') === 'bold' ? 700 : 400,
              textAlign: prop(row, 'text_align') as 'left' | 'right' | 'center',
              whiteSpace: 'pre-wrap',
            }}
          >
            {section.value}
          </Typography>
        </>
      );
    }
    case 'table':
    case 'vitals_multiple':
      return (
        <Box sx={{ mb: 1 }}>
          <Typography sx={labelSx}>{section.title || `${field.label}:`}</Typography>
          <TableHead columns={field.columns} />
        </Box>
      );
    case 'vitals_single':
      return (
        <Box sx={{ mb: 1 }}>
          <Typography sx={labelSx}>{section.title || `${field.label}:`}</Typography>
          <TableHead columns={SINGLE_VITALS_COLUMNS} />
        </Box>
      );
    case 'choice_list':
      // The CPT lookup (Billing Infusions) takes no options: a title and its blank, like any lookup.
      return field.hasValue ? <ChoicePreview row={row} /> : <Titled row={row} />;
    case 'narrative':
      // Answered from a fixed list (Marital Status): a drop-down, like any other.
      if (field.valueType === 'choice' && field.options.length > 0) return <ChoicePreview row={row} />;
      // Its default text, as a new note opens with it.
      return section.value ? (
        <Titled row={row}>
          <Typography sx={{ ...bodySx, whiteSpace: 'pre-wrap' }}>{section.value}</Typography>
        </Titled>
      ) : (
        <Titled row={row} />
      );
    default:
      return <Titled row={row} />;
  }
}

function PreviewBlock({ block }: { block: LayoutBlock<Row> }) {
  if (block.kind === 'row') return <PreviewSection row={block.row} />;
  if (block.kind === 'columns') {
    return (
      // `minmax(0, 1fr)`: a plain `1fr` column grows to fit its widest word, overlapping its neighbour.
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: 3 }}>
        <Box>{block.left.map((row) => <PreviewSection key={row.key} row={row} />)}</Box>
        <Box>{block.right.map((row) => <PreviewSection key={row.key} row={row} />)}</Box>
      </Box>
    );
  }
  return (
    <Box sx={{ mb: 1 }}>
      {/* KAN-1811: only the group's display name heads it, never the component name. */}
      {block.row.section.title && <Typography sx={{ ...labelSx, mb: 0.5 }}>{block.row.section.title}</Typography>}
      <Box sx={{ pl: 1.5 }}>
        {block.rows.map((row) => <PreviewSection key={row.key} row={row} />)}
      </Box>
    </Box>
  );
}

/**
 * The template as the note will print: the practice's default letterhead
 * (Settings → Practice → Print) over the sections in order, laid out the way
 * gGastro's Template Preview lays them — titles with their blanks, tables with
 * their column headings, static text and lists as typed.
 *
 * A sketch, not a rendering: the sections have no data until a note is written
 * from them, and showing invented values would be worse than showing the shape.
 */
export default function TemplatePreviewDialog({ open, onClose, templateName, rows, fieldByKey }: TemplatePreviewDialogProps) {
  const { config, isLoading } = useDefaultPrintConfiguration();

  const known: Row[] = rows.flatMap((section, index) => {
    const field = fieldByKey.get(section.field);
    return field ? [{ key: `${section.field}-${index}`, section, field }] : [];
  });

  // The name heads the dialog, not the sheet: the sheet prints only the sections' own words.
  const body = (
    <>
      {known.length === 0 ? (
        <Typography sx={{ py: 4, textAlign: 'center', fontSize: 14, color: palette.text.disabled }}>
          Nothing to preview yet — add a field first.
        </Typography>
      ) : (
        <>
          {layoutBlocks(known, read).map((block) => <PreviewBlock key={block.row.key} block={block} />)}
          {/* The signature line every note ends on. */}
          <Box sx={{ mt: 4, width: 240, borderTop: rule, pt: 0.5 }}>
            <Typography sx={{ fontSize: 11, color: palette.text.secondary }}>Provider signature</Typography>
          </Box>
        </>
      )}
    </>
  );

  return (
    <CustomDialog title={<Box sx={{ maxWidth: '75%' }}><TruncatedText text={`${templateName.trim() || 'Untitled template'} Preview`} /></Box>} open={open} onClose={onClose} width={{ xs: '96vw', md: 860 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {/* The sheet on a grey ground, so the paper edge is visible — as the print preview shows it. */}
        <Box sx={{ maxHeight: 'calc(90vh - 180px)', overflow: 'auto', p: { xs: 1, sm: 2 }, borderRadius: '8px', backgroundColor: palette.neutral['05'] }}>
          {isLoading ? (
            <Skeleton variant="rounded" sx={{ aspectRatio: '8.5 / 11', width: '100%' }} />
          ) : config ? (
            <PrintSheetPreview config={config} asPage>
              {body}
            </PrintSheetPreview>
          ) : (
            // No default letterhead configured yet: the same sheet, bare.
            <Box sx={{ p: 3, borderRadius: '4px', backgroundColor: palette.solid.white, border: `1px solid ${palette.neutral['10']}` }}>
              {body}
            </Box>
          )}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>
          <CustomButton variant="outline" onClick={onClose}>
            Close
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
