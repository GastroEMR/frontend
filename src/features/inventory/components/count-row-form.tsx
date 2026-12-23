import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import type { Control } from 'react-hook-form';
import { CustomButton } from '../../../components/common';
import { RHFInput, RHFSelect } from '../../../components/common/rhf-wrappers';
import { useLookupOptions } from '../../encounters/hooks/use-lookup-options';
import { palette } from '../../../theme/palette';
import { SettingsToneChip } from '../../settings';
import { formatStrength } from '../constants/inventory-constants';
import type { CountSheetValues } from './count-schema';
import type { CountSheetRow } from '../types';
import PermissionGate from '../../auth/components/permission-gate';

/** Why a dimmed row takes nothing — shown on hover, since the row itself says nothing. */
export const INACTIVE_ROW_TIP =
  'This medication is inactive. Activate it from Edit to record counts.';

/** The boxes a count row offers, as react-hook-form paths under `rows.N`. */
export type CountField = 'start' | 'added' | 'given' | 'wasted' | 'end';

interface FigureCellProps {
  control: Control<CountSheetValues>;
  index: number;
  field: CountField;
  /** The row's medication, for the input's accessible name. */
  medication: string;
  label: string;
  /** A confirmed line is text, not a form — nothing about it can be changed. */
  locked: boolean;
  /** An inactive drug's line: still a form, greyed out and taking nothing. */
  disabled?: boolean;
  /** What to print in place of the input once the line is locked. */
  text: string;
}

/**
 * One figure on a count row.
 *
 * A locked line renders the same number as plain text rather than a disabled
 * box: a greyed-out input still looks like something you might be allowed to
 * fill in, and a confirmed count is not.
 */
export function CountFigureCell({
  control,
  index,
  field,
  medication,
  label,
  locked,
  disabled = false,
  text,
}: FigureCellProps) {
  if (locked) {
    // Centred, like the derived columns beside it: a locked line is read, not
    // filled in, and a figure sitting at the left edge of an empty cell reads
    // as a box somebody forgot.
    return (
      <Typography sx={{ fontSize: 14, fontVariantNumeric: 'tabular-nums', textAlign: 'center' }}>
        {text}
      </Typography>
    );
  }

  return (
    <RHFInput<CountSheetValues>
      name={`rows.${index}.${field}`}
      control={control}
      placeholder="0"
      isDecimal
      autoComplete="off"
      bgWhite
      disableField={disabled}
      ariaLabel={`${label} for ${medication}`}
    />
  );
}

interface PersonCellProps {
  control: Control<CountSheetValues>;
  index: number;
  field: 'givenBy' | 'witness';
  medication: string;
  label: string;
  placeholder: string;
  locked: boolean;
  disabled?: boolean;
  text: string;
}

/** The name that goes with a figure — who gave it, or who watched it wasted. */
export function CountPersonCell({
  control,
  index,
  field,
  medication,
  label,
  placeholder,
  locked,
  disabled = false,
  text,
}: PersonCellProps) {
  if (locked) {
    return (
      // The column heading names it once the sheet is locked (`pairedHeader`).
      <Typography sx={{ fontSize: 13, color: palette.text.secondary, whiteSpace: 'nowrap' }}>
        {text || '—'}
      </Typography>
    );
  }

  return <PersonSelect control={control} index={index} field={field} medication={medication} label={label} placeholder={placeholder} disabled={disabled} text={text} />;
}

/** The practice's active staff and providers by name — the encounter logs' "Given by" pick (`PersonField`). */
function PersonSelect({ control, index, field, medication, label, placeholder, disabled, text }: Omit<PersonCellProps, 'locked'>) {
  const people = useLookupOptions('people');
  const name = `rows.${index}.${field}` as const;
  // No access to the staff list: type the name as before.
  if (people.denied) {
    return <RHFInput<CountSheetValues> name={name} control={control} placeholder={placeholder} autoComplete="off" bgWhite disableField={disabled} ariaLabel={`${label} for ${medication}`} />;
  }
  const items = people.options.map((o) => ({ value: o.value, label: o.value }));
  // A name saved before the list (or typed by hand) stays pickable, so the box still shows it.
  if (text && !items.some((i) => i.value === text)) items.push({ value: text, label: text });
  // A–Z by the name shown (the server orders by last name).
  items.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  return (
    <RHFSelect<CountSheetValues>
      name={name}
      control={control}
      placeholder={placeholder}
      items={items}
      bgWhite
      enableDeselect
      searchable={items.length > 8}
      isDisabled={disabled}
      ariaLabel={`${label} for ${medication}`}
    />
  );
}

/**
 * A figure and the name that answers for it, side by side.
 *
 * Stacked, they read as two separate questions and the row grows to twice the
 * height of every other one; beside each other they read as the one fact they
 * are — six given, by whom.
 */
export function CountFigureWithPerson(props: {
  control: Control<CountSheetValues>;
  index: number;
  figure: CountField;
  person: 'givenBy' | 'witness';
  medication: string;
  figureLabel: string;
  personLabel: string;
  personPlaceholder: string;
  locked: boolean;
  disabled?: boolean;
  figureText: string;
  personText: string;
}) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, minWidth: 0 }}>
      <Box sx={{ width: 72, flexShrink: 0 }}>
        <CountFigureCell
          control={props.control}
          index={props.index}
          field={props.figure}
          medication={props.medication}
          label={props.figureLabel}
          locked={props.locked}
          disabled={props.disabled}
          text={props.figureText}
        />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <CountPersonCell
          control={props.control}
          index={props.index}
          field={props.person}
          medication={props.medication}
          label={props.personLabel}
          placeholder={props.personPlaceholder}
          locked={props.locked}
          disabled={props.disabled}
          text={props.personText}
        />
      </Box>
    </Box>
  );
}

/**
 * The drug this line is about, and the two things that can be done to the drug
 * itself rather than to the count.
 *
 * Edit and delete sit on the row instead of behind a kebab menu: this screen is
 * the practice's medication list as well as its count sheet, and hiding the
 * only way to correct a misspelled vial behind a menu is what made the two
 * screens feel like different places.
 */
export function CountMedicationCell({
  row,
  onEdit,
  onDelete,
  onOpen,
}: {
  row: CountSheetRow;
  onEdit: (row: CountSheetRow) => void;
  onDelete: (row: CountSheetRow) => void;
  /** Shows the patients the day's doses went to. */
  onOpen: (row: CountSheetRow) => void;
}) {
  const subtitle = formatStrength(row.medicationStrength, row.unit);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
          <Typography
            component="button"
            type="button"
            onClick={() => onOpen(row)}
            aria-label={`Show patients given ${row.medicationName}`}
            sx={{
              all: 'unset',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 500,
              color: palette.text.primary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              '&:hover, &:focus-visible': { color: palette.primary.main, textDecoration: 'underline' },
            }}
          >
            {row.medicationName}
          </Typography>
          {!row.medicationIsActive && (
            <>
              <SettingsToneChip label="Inactive" tone="negative" />
              <Tooltip title={INACTIVE_ROW_TIP} arrow>
                <InfoOutlinedIcon
                  tabIndex={0}
                  aria-label={INACTIVE_ROW_TIP}
                  sx={{ fontSize: 16, flexShrink: 0, color: palette.neutral['60'], cursor: 'help' }}
                />
              </Tooltip>
            </>
          )}
        </Box>
        <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{subtitle}</Typography>
      </Box>

      {/* "Edit medication / remove medication" — greyed with "Access denied" without it (KAN-2456). */}
      <Box sx={{ display: 'flex', flexShrink: 0 }}>
        <PermissionGate permission="inventory.edit_medication">
          <IconButton
            aria-label={`Edit ${row.medicationName}`}
            onClick={() => onEdit(row)}
            sx={{ p: { xs: 1.25, sm: 0.75 }, color: palette.primary.main }}
          >
            <EditOutlinedIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </PermissionGate>
        <PermissionGate permission="inventory.edit_medication">
          <IconButton
            aria-label={`Delete ${row.medicationName}`}
            onClick={() => onDelete(row)}
            sx={{ p: { xs: 1.25, sm: 0.75 }, color: palette.negative.main }}
          >
            <DeleteOutlineIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </PermissionGate>
      </Box>
    </Box>
  );
}

interface ActionCellProps {
  medication: string;
  locked: boolean;
  disabled: boolean;
  saving: boolean;
  onSave: () => void;
}

/**
 * What a row can still have done to it: write the figures down, or nothing.
 *
 * Saving is a draft — the row stays editable and the stock level does not move.
 * Locking is a whole-sheet decision, taken once from the header, so there is no
 * per-row Confirm sitting a pixel away from Save waiting to be misclicked; a
 * line locked on its own can never be reopened.
 *
 * A confirmed line offers nothing — there is no unlock, and a button that only
 * ever answers 409 would be a lie. Every other line keeps its Save button for
 * good: filing is an upsert, so re-saving an unchanged row is harmless, and a
 * button that disappeared once the figures matched would hide the control at
 * exactly the moment somebody came back to correct them.
 */
export function CountRowActionCell({
  medication,
  locked,
  disabled,
  saving,
  onSave,
}: ActionCellProps) {
  if (locked) return <SettingsToneChip label="Confirmed" tone="positive" />;

  return (
    <Tooltip title={disabled ? INACTIVE_ROW_TIP : ''}>
      <Box component="span" sx={{ display: 'inline-block' }}>
        <PermissionGate permission="inventory.adjust_quantity">
          <CustomButton
            variant="outline"
            loading={saving}
            disabled={disabled}
            onClick={onSave}
            aria-label={`Save the count for ${medication}`}
          >
            Save
          </CustomButton>
        </PermissionGate>
      </Box>
    </Tooltip>
  );
}


/**
 * What the drawer said against what the arithmetic said.
 *
 * A chip rather than a number, because zero is the answer everyone is scanning
 * for and a bare `0` reads like a figure nobody filled in. A balanced line says
 * **OK**; anything else says how far out it is, signed — short and over are
 * different problems.
 *
 * Null (nobody has counted yet) stays an em dash: that is not a discrepancy of
 * zero, it is an unanswered question.
 */
export function DiscrepancyChip({ value }: { value: number | null }) {
  if (value === null) {
    return <Typography component="span" sx={{ fontSize: 14 }}>—</Typography>;
  }

  const balanced = value === 0;
  const tone = balanced
    ? { fill: palette.positive['01'], text: palette.positive.main, border: palette.positive['05'] }
    : { fill: palette.negative['01'], text: palette.negative.main, border: palette.negative['05'] };
  const Icon = balanced ? CheckCircleOutlineIcon : ReportProblemOutlinedIcon;

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        px: 1,
        py: 0.25,
        borderRadius: '999px',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
        color: tone.text,
        backgroundColor: tone.fill,
        border: `1px solid ${tone.border}`,
      }}
    >
      <Icon sx={{ fontSize: 14 }} />
      {balanced ? 'OK' : value > 0 ? `+${value}` : String(value)}
    </Box>
  );
}
