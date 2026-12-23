import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import RemoveIcon from '@mui/icons-material/Remove';
import { CustomInput, CustomSelect, CustomTextArea, PillTabs } from '../../../../components/common';
import { ONE_COLUMN_KEY } from '../../../../lib/note-layout';
import { palette } from '../../../../theme/palette';
import { SECTION_PROP_OPTIONS } from '../../constants/documents-constants/note-template-constants';
import type { TemplateSectionProps } from '../../types';
import TemplateOptionChips from './template-option-chips';
import { choiceStyleOf, choiceStylesFor, optionLines, rowDomId, takesOwnOptions, targetKey, type ListTarget, type PlacedRow } from './template-rows';

/** The MIME type a dragged template row carries its id in. */
export const ROW_DRAG_TYPE = 'application/x-template-row';

export interface DropSpot {
  target: ListTarget;
  index: number;
}

export interface RowListHandlers {
  readOnly: boolean;
  expanded: Set<string>;
  dropSpot: DropSpot | null;
  /** The last save's error per row, by instance id. */
  errors: Record<string, string>;
  onToggle: (id: string) => void;
  onEdit: (id: string, patch: Partial<Pick<PlacedRow, 'title' | 'value' | 'props'>>) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, target: ListTarget, index: number) => void;
  onDragOver: (event: React.DragEvent, spot: DropSpot) => void;
  onDragLeave: () => void;
  onDrop: (event: React.DragEvent, spot: DropSpot) => void;
}

const spotKey = (spot: DropSpot) => `${targetKey(spot.target)}:${spot.index}`;
const sameSpot = (a: DropSpot | null, b: DropSpot) => a !== null && spotKey(a) === spotKey(b);

/** Which fields get a Display Name box, and which also choose where the text sits. */
const hasTitle = ({ field }: PlacedRow) =>
  (field.inputKind !== 'layout' && field.inputKind !== 'static') || field.key === ONE_COLUMN_KEY;
const hasTitlePosition = (row: PlacedRow) =>
  !['auto', 'layout', 'static', 'people'].includes(row.field.inputKind);
/** Rows with nothing to set have no "+": a blank line is a blank line. */
const hasProperties = (row: PlacedRow) => hasTitle(row) || row.field.hasValue;

function PropSelect({
  row,
  name,
  label,
  readOnly,
  onEdit,
}: {
  row: PlacedRow;
  name: keyof TemplateSectionProps;
  label: string;
  readOnly: boolean;
  onEdit: RowListHandlers['onEdit'];
}) {
  const { items, fallback } = SECTION_PROP_OPTIONS[name];
  return (
    <Box>
      <Typography sx={{ mb: 0.5, fontSize: 12, color: palette.text.secondary }}>{label}</Typography>
      <CustomSelect
        name={`${name}-${row.instanceId}`}
        placeholder="Select"
        ariaLabel={label}
        value={row.props[name] ?? fallback}
        items={items}
        enableDeselect={false}
        isDisabled={readOnly}
        onChange={(event) => onEdit(row.instanceId, { props: { ...row.props, [name]: event.target.value } })}
      />
    </Box>
  );
}

/** A drop-down (or gender) row's field type — Dropdown / Radio (/ Multi-select) as pills — and its options as chips. */
function DropdownProperties({ row, readOnly, onEdit }: { row: PlacedRow; readOnly: boolean; onEdit: RowListHandlers['onEdit'] }) {
  const style = choiceStyleOf(row);
  return (
    <>
      {/* Full width: three pills overflow one 180px cell of the grid. */}
      <Box sx={{ gridColumn: '1 / -1' }}>
        <Typography sx={{ mb: 0.5, fontSize: 12, color: palette.text.secondary }}>Field type</Typography>
        {readOnly ? (
          <Typography sx={{ fontSize: 14, color: palette.text.primary }}>{style.label}</Typography>
        ) : (
          <PillTabs
            variant="segmented"
            ariaLabel={`${row.field.label} field type`}
            value={style.value}
            options={choiceStylesFor(row.field)}
            onChange={(choice) => onEdit(row.instanceId, { props: { ...row.props, choice_style: choice } })}
          />
        )}
      </Box>
      <Box sx={{ gridColumn: '1 / -1' }}>
        <Typography sx={{ mb: 0.5, fontSize: 12, color: palette.text.secondary }}>Options</Typography>
        <TemplateOptionChips
          name={`value-${row.instanceId}`}
          options={optionLines(row.value)}
          readOnly={readOnly}
          emptyHint={
            row.field.options.length > 0
              ? 'No options — the note uses the standard list.'
              : row.field.valueType === 'choice' ? 'No options yet.' : 'No options — the note shows a free-text box.'
          }
          onChange={(options) => onEdit(row.instanceId, { value: options.join('\n') })}
        />
        {row.field.inputKind === 'auto' && (
          <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
            The patient&apos;s chart still fills this field; a value missing here shows as an extra choice.
          </Typography>
        )}
      </Box>
    </>
  );
}

/** What the "+" opens: the properties gGastro keeps behind the same icon. */
function RowProperties({ row, readOnly, onEdit }: { row: PlacedRow; readOnly: boolean; onEdit: RowListHandlers['onEdit'] }) {
  const isText = row.field.key === 'text';
  const isList = row.field.key === 'list';
  const isDropdown = takesOwnOptions(row.field);
  const isHeader = row.field.key === 'section-header';
  const isNarrative = row.field.inputKind === 'narrative';
  // A narrative row answered from a fixed list (Marital Status): its default is one of those answers, picked.
  const answerOptions = isNarrative && row.field.valueType === 'choice' ? row.field.options.flatMap((group) => group.items) : [];
  return (
    <Box
      sx={{
        mt: 1,
        pt: 1,
        borderTop: `1px dashed ${palette.neutral['10']}`,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'repeat(auto-fit, minmax(180px, 1fr))' },
        gap: 1.5,
      }}
    >
      {hasTitle(row) && (
        <Box sx={{ gridColumn: '1 / -1', maxWidth: 420 }}>
          <Typography sx={{ mb: 0.5, fontSize: 12, color: palette.text.secondary }}>
            {row.field.key === ONE_COLUMN_KEY ? 'Group title' : 'Display name'}
          </Typography>
          <CustomInput
            name={`title-${row.instanceId}`}
            placeholder={row.field.key === ONE_COLUMN_KEY ? 'Past Medical History' : `${row.field.label}:`}
            value={row.title}
            onChange={(event) => onEdit(row.instanceId, { title: event.target.value })}
            disableField={readOnly}
            maxLength={255}
          />
        </Box>
      )}
      {isDropdown && <DropdownProperties row={row} readOnly={readOnly} onEdit={onEdit} />}
      {answerOptions.length > 0 && (
        <Box sx={{ maxWidth: 420 }}>
          <Typography sx={{ mb: 0.5, fontSize: 12, color: palette.text.secondary }}>Default answer</Typography>
          <CustomSelect
            name={`value-${row.instanceId}`}
            ariaLabel={`${row.field.label} default answer`}
            placeholder="Select"
            value={answerOptions.includes(row.value) ? row.value : ''}
            items={answerOptions.map((option) => ({ value: option, label: option }))}
            isDisabled={readOnly}
            onChange={(event) => onEdit(row.instanceId, { value: event.target.value })}
          />
        </Box>
      )}
      {row.field.hasValue && !isDropdown && answerOptions.length === 0 && (
        <Box sx={{ gridColumn: '1 / -1' }}>
          <Typography sx={{ mb: 0.5, fontSize: 12, color: palette.text.secondary }}>
            {isHeader ? 'Heading' : isNarrative ? 'Default text' : 'Value'}
          </Typography>
          <CustomTextArea
            name={`value-${row.instanceId}`}
            placeholder={isList ? 'One item per line' : isHeader ? 'e.g. Plan' : isNarrative ? 'Text the note opens with' : 'Text to print'}
            value={row.value}
            minRow={2}
            onChange={(event) => onEdit(row.instanceId, { value: event.target.value })}
            isDisabled={readOnly}
          />
        </Box>
      )}
      {hasTitlePosition(row) && <PropSelect row={row} name="title_position" label="Text position" readOnly={readOnly} onEdit={onEdit} />}
      {isText && (
        <>
          <PropSelect row={row} name="text_style" label="Text style" readOnly={readOnly} onEdit={onEdit} />
          <PropSelect row={row} name="text_size" label="Text size" readOnly={readOnly} onEdit={onEdit} />
          <PropSelect row={row} name="text_align" label="Text alignment" readOnly={readOnly} onEdit={onEdit} />
        </>
      )}
      {isList && <PropSelect row={row} name="list_type" label="Type of list" readOnly={readOnly} onEdit={onEdit} />}
    </Box>
  );
}

function RowCard({ row, target, index, count, handlers }: { row: PlacedRow; target: ListTarget; index: number; count: number; handlers: RowListHandlers }) {
  const { readOnly, expanded, dropSpot } = handlers;
  const spot = { target, index };
  const isOpen = expanded.has(row.instanceId);
  const isGroup = Boolean(row.group || row.columns);
  const optionCount = takesOwnOptions(row.field) ? optionLines(row.value).length : 0;
  const error = handlers.errors[row.instanceId];

  return (
    <Box
      id={rowDomId(row.instanceId)}
      draggable={!readOnly}
      onDragStart={(event) => {
        event.stopPropagation();
        event.dataTransfer.setData(ROW_DRAG_TYPE, row.instanceId);
      }}
      onDragOver={(event) => handlers.onDragOver(event, spot)}
      onDragLeave={handlers.onDragLeave}
      onDrop={(event) => handlers.onDrop(event, spot)}
      sx={{
        mb: 1,
        px: 1.25,
        py: 1,
        borderRadius: '8px',
        backgroundColor: palette.background.default,
        border: `1px solid ${sameSpot(dropSpot, spot) ? palette.primary.main : error ? palette.negative.main : palette.neutral['10']}`,
        borderTopWidth: sameSpot(dropSpot, spot) ? 3 : 1,
        transition: 'border-color 120ms ease',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <DragIndicatorIcon sx={{ fontSize: 18, color: palette.text.disabled, cursor: readOnly ? 'default' : 'grab' }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
            {(row.field.key === 'text' || row.field.key === 'section-header') && row.value
              ? `${row.field.label} - ${row.value.split('\n')[0]}`
              : row.field.label}
          </Typography>
          {row.title && !isGroup && (
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{row.title}</Typography>
          )}
          {/* A drop-down says how it is drawn and how many options it offers before its "+" is opened. */}
          {optionCount > 0 && (
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
              {`${choiceStyleOf(row).label} · ${optionCount} option${optionCount === 1 ? '' : 's'}`}
            </Typography>
          )}
        </Box>
        {hasProperties(row) && (
          <IconButton
            size="small"
            aria-label={`${isOpen ? 'Hide' : 'Show'} ${row.field.label} properties`}
            onClick={() => handlers.onToggle(row.instanceId)}
            sx={{ color: palette.primary.main }}
          >
            {isOpen ? <RemoveIcon sx={{ fontSize: 18 }} /> : <AddIcon sx={{ fontSize: 18 }} />}
          </IconButton>
        )}
        {!readOnly && (
          <>
            <IconButton size="small" aria-label={`Move ${row.field.label} up`} disabled={index === 0} onClick={() => handlers.onMove(row.instanceId, target, index - 1)}>
              <KeyboardArrowUpIcon sx={{ fontSize: 18 }} />
            </IconButton>
            <IconButton size="small" aria-label={`Move ${row.field.label} down`} disabled={index === count - 1} onClick={() => handlers.onMove(row.instanceId, target, index + 2)}>
              <KeyboardArrowDownIcon sx={{ fontSize: 18 }} />
            </IconButton>
            <IconButton size="small" aria-label={`Remove ${row.field.label}`} onClick={() => handlers.onRemove(row.instanceId)} sx={{ '&:hover': { color: palette.negative.main } }}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </>
        )}
      </Box>

      {error && (
        <Typography role="alert" sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>
          {error}
        </Typography>
      )}

      {isOpen && <RowProperties row={row} readOnly={readOnly} onEdit={handlers.onEdit} />}

      {row.group && (
        <Box sx={{ mt: 1, p: 1, borderRadius: '6px', border: `1px dashed ${palette.neutral['20']}` }}>
          {row.title && <Typography sx={{ mb: 0.75, fontSize: 12, fontWeight: 600, color: palette.text.secondary }}>{row.title}</Typography>}
          <TemplateRowList rows={row.group} target={{ kind: 'group', id: row.instanceId }} handlers={handlers} />
        </Box>
      )}
      {row.columns && (
        <Box sx={{ mt: 1, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
          {([0, 1] as const).map((column) => (
            <Box key={column} sx={{ p: 1, borderRadius: '6px', border: `1px dashed ${palette.neutral['20']}` }}>
              <Typography sx={{ mb: 0.75, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: palette.text.disabled }}>
                {column === 0 ? 'Left column' : 'Right column'}
              </Typography>
              <TemplateRowList rows={row.columns![column]} target={{ kind: 'column', id: row.instanceId, index: column }} handlers={handlers} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

/**
 * One list of rows with a drop zone at its tail — the root, a group, or one
 * column of a two-column group, all rendered the same way so a row drags
 * between them freely.
 */
export default function TemplateRowList({ rows, target, handlers }: { rows: PlacedRow[]; target: ListTarget; handlers: RowListHandlers }) {
  const isRoot = target.kind === 'root';
  const tail = { target, index: rows.length };
  const active = sameSpot(handlers.dropSpot, tail);
  return (
    <Box>
      {rows.map((row, index) => (
        <RowCard key={row.instanceId} row={row} target={target} index={index} count={rows.length} handlers={handlers} />
      ))}
      {!handlers.readOnly && (
        <Box
          onDragOver={(event) => handlers.onDragOver(event, tail)}
          onDragLeave={handlers.onDragLeave}
          onDrop={(event) => handlers.onDrop(event, tail)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            minHeight: isRoot ? 96 : 40,
            borderRadius: '8px',
            border: `1px dashed ${active ? palette.primary.main : palette.neutral['20']}`,
            backgroundColor: active ? palette.primary['00'] : 'transparent',
            color: palette.text.secondary,
            fontSize: isRoot ? 14 : 12,
            transition: 'border-color 120ms ease, background-color 120ms ease',
          }}
        >
          <AddIcon sx={{ fontSize: isRoot ? 18 : 14 }} />
          {isRoot ? 'Drag a field here, or click one on the left to add it to the end.' : 'Drop a field here'}
        </Box>
      )}
      {handlers.readOnly && rows.length === 0 && !isRoot && (
        <Typography sx={{ fontSize: 12, color: palette.text.disabled }}>Empty</Typography>
      )}
    </Box>
  );
}
