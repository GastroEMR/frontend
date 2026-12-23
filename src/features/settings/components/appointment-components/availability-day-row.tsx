import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import { CustomCheckbox, CustomMultiSelect, CustomSelect, MaterialSymbol, TimePickerField } from '../../../../components/common';
import { msg } from '../../../../lib/field-schemas';
import { palette } from '../../../../theme/palette';
import type { SlotPatch } from '../../hooks/appointment-hooks/appointment-use-day-slots';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { useAppointmentTypeOptions } from '../../../schedule';
import { minutesFromTime, overlappingSlotIndexes, type DayAvailability } from '../../types';
import {
  DAY_GRID,
  FIELD_CAPTION_SX,
  FIELD_FONT_SIZE,
  SLOT_GRID,
} from './availability-day-slots-styles';

/** The "+" button's square, reserved on every block so the delete icons share a column (KAN-1980). */
const ADD_BLOCK_BUTTON_SIZE = 26;

export interface AvailabilityDayRowProps {
  day: DayAvailability;
  label: string;
  onToggle: (enabled: boolean) => void;
  onSlotChange: (slotId: string, patch: SlotPatch) => void;
  onAddSlot: () => void;
  onDeleteSlot: (slotId: string) => void;
  /** Copies this day's slots onto every other enabled day in the range. */
  onCopy: () => void;
  /** False when no other day is enabled — there would be nothing to copy to. */
  canCopy: boolean;
  /** True once a Save was attempted: an enabled day's empty times are named. */
  showErrors?: boolean;
}

/**
 * One weekday: the checkbox that turns it on, and its blocks of bookable time.
 *
 * A disabled day keeps its rows rather than hiding them — dimmed, they say "this
 * is what Saturday would be" instead of leaving a gap the user has to guess the
 * meaning of. The values are kept too, so switching a day off and changing your
 * mind costs nothing.
 *
 * Below `md` the row stops being a row: the day becomes a heading and each block
 * becomes a small stack of captioned fields. A five-column grid squeezed onto a
 * phone gives every field about forty pixels, which is not a narrower version of
 * this screen so much as an unusable one.
 */
export default function AvailabilityDayRow({
  day,
  label,
  onToggle,
  onSlotChange,
  onAddSlot,
  onDeleteSlot,
  onCopy,
  canCopy,
  showErrors = false,
}: AvailabilityDayRowProps) {
  const isOff = !day.enabled;
  // A day always keeps one block; the day toggle is what turns it off.
  const isOnly = day.slots.length === 1;
  const { items: locationOptions } = useActiveLocationOptions();
  /* The live appointment-type master — the same list the booking form picks
   * from, so a type added in Settings shows up here without a second source. */
  const { options: appointmentTypeOptions } = useAppointmentTypeOptions();
  const typeOptions = appointmentTypeOptions.map((option) => ({ key: option.value, value: option.label }));

  /* Only checked for an enabled day: an off day's leftover times are not
   * offering anything, so they cannot clash. */
  const clashing = day.enabled ? overlappingSlotIndexes(day.slots) : new Set<number>();
  const nameMissing = day.enabled && showErrors;

  return (
    <Box
      sx={{
        ...DAY_GRID,
        px: { xs: 1.25, md: 1.5 },
        py: 1.25,
        borderRadius: '8px',
        // The working week reads as a run of solid cards; the days that are off
        // recede rather than disappear.
        backgroundColor: isOff ? palette.neutral['05'] : palette.background.default,
        border: `1px solid ${isOff ? 'transparent' : palette.neutral['10']}`,
        transition: 'background-color 120ms ease, border-color 120ms ease',
        '&:hover': { borderColor: isOff ? palette.neutral['10'] : palette.neutral['20'] },
      }}
    >
      {/* Day column — the switch, the name, and the copy shortcut */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.25,
          // Aligned with the first field's box on desktop; a heading above the
          // stack on mobile.
          minHeight: { md: 45 },
          mb: { xs: 1.5, md: 0 },
          pb: { xs: 1.5, md: 0 },
          borderBottom: { xs: `1px solid ${palette.divider}`, md: 'none' },
        }}
      >
        <CustomCheckbox
          checked={day.enabled}
          onChange={onToggle}
          label={label}
          data-testid={`day-toggle-${day.day}`}
        />

        <Tooltip
          title={
            canCopy
              ? `Copy ${label}'s hours to every other working day`
              : 'No other day is switched on to copy to'
          }
        >
          {/* Wrapped: a disabled button fires no events, so the tooltip
              explaining why would never appear. */}
          <Box component="span">
            <IconButton
              onClick={onCopy}
              disabled={!canCopy || isOff}
              size="small"
              aria-label={`Copy ${label}'s hours to other days`}
              sx={{
                color: palette.text.secondary,
                '&:hover': { color: palette.primary.main, backgroundColor: palette.primary['00'] },
              }}
            >
              <ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />
            </IconButton>
          </Box>
        </Tooltip>
      </Box>

      {/* Blocks column */}
      <Box sx={{ opacity: isOff ? 0.6 : 1, transition: 'opacity 120ms ease' }}>
        {day.slots.map((slot, index) => {
          const isLast = index === day.slots.length - 1;
          const start = minutesFromTime(slot.startTime);
          const end = minutesFromTime(slot.endTime);
          /* Only once both ends are filled in: a half-typed time is not yet an
           * error, and flagging it while the user is still typing is noise. */
          const isBackwards =
            day.enabled && !Number.isNaN(start) && !Number.isNaN(end) && end <= start;
          const isClashing = clashing.has(index);
          const startMissing = nameMissing && !slot.startTime;
          const endMissing = nameMissing && !slot.endTime;
          /* A pair fault (backwards, clash) sits under End Time: the field
           * whose value decides it. Each missing time names itself. */
          const endMessage = isBackwards
            ? msg.after('End Time', 'Start Time')
            : isClashing
              ? msg.slotUnavailable
              : endMissing
                ? msg.required('End Time')
                : undefined;

          return (
            <Box key={slot.id} sx={{ ...SLOT_GRID, mb: isLast ? 0 : 1.25 }}>
              <Box>
                <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                  Start Time
                </Typography>
                <TimePickerField
                  value={slot.startTime}
                  onChange={(next) => onSlotChange(slot.id, { startTime: next })}
                  disabled={isOff}
                  hasError={isBackwards || isClashing || startMissing}
                  errorMessage={startMissing ? msg.required('Start Time') : undefined}
                  fontSize={FIELD_FONT_SIZE}
                  // The row's own delete button removes a block; clearing one
                  // end of its time to empty is not a thing anyone needs to do.
                  showClearIcon={false}
                />
              </Box>

              <Box>
                <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                  End Time
                </Typography>
                <TimePickerField
                  value={slot.endTime}
                  onChange={(next) => onSlotChange(slot.id, { endTime: next })}
                  disabled={isOff}
                  hasError={Boolean(endMessage)}
                  errorMessage={endMessage}
                  fontSize={FIELD_FONT_SIZE}
                  // The row's own delete button removes a block; clearing one
                  // end of its time to empty is not a thing anyone needs to do.
                  showClearIcon={false}
                />
              </Box>

              <Box sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}>
                <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                  Location<Box component="span" sx={{ color: palette.negative.main, ml: '0.2rem' }}>*</Box>
                </Typography>
                <CustomSelect
                  name={`location-${slot.id}`}
                  placeholder="Select"
                  value={slot.locationId}
                  items={locationOptions}
                  onChange={(event) => onSlotChange(slot.id, { locationId: event.target.value })}
                  isDisabled={isOff}
                  hasError={nameMissing && !slot.locationId}
                  errorMessage={msg.select('Location')}
                  enableDeselect={false}
                  // Six locations today, more once Practice -> Locations is real.
                  searchable
                  searchPlaceholder="Search locations..."
                  bgWhite
                  height={45}
                  fontSize={FIELD_FONT_SIZE}
                />
              </Box>


              <Box sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}>
                <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                  Appointment Type
                </Typography>
                <CustomMultiSelect
                  placeholder="Select"
                  value={slot.appointmentTypeIds}
                  options={typeOptions}
                  onChange={(next) => onSlotChange(slot.id, { appointmentTypeIds: next })}
                  disabled={isOff}
                  hasError={nameMissing && slot.appointmentTypeIds.length === 0}
                  errorMessage={msg.selectOne}
                  enableSearch
                  bgWhite
                  height={45}
                  fontSize={FIELD_FONT_SIZE}
                />
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.5,
                  // The buttons sit on the fields' baseline, at the block's
                  // right edge on every width.
                  minHeight: { md: 45 },
                  justifyContent: 'flex-end',
                  gridColumn: { sm: '1 / -1', md: 'auto' },
                }}
              >
                {/* KAN-1980: an off day offers nothing to remove or add — its
                    rows are kept, its buttons are not. */}
                {!isOff && (
                <Tooltip
                  title={
                    isOnly
                      ? `${label} needs at least one block — turn the day off to remove it`
                      : `Remove this block from ${label}`
                  }
                >
                  <Box component="span">
                    <IconButton
                      onClick={() => onDeleteSlot(slot.id)}
                      disabled={isOnly}
                      size="small"
                      aria-label={`Remove this block from ${label}`}
                      sx={{
                        color: palette.negative.main,
                        '&:hover': { backgroundColor: palette.negative['01'] },
                      }}
                    >
                      <MaterialSymbol name="delete" size={22} />
                    </IconButton>
                  </Box>
                </Tooltip>
                )}

                {/* One "+" per day, on the last block — it adds to the day, not
                    to the block it sits beside, and repeating it per row would
                    say otherwise. Its place is kept on the other blocks, so the
                    delete icons line up in one column (KAN-1980). */}
                {!isOff && (isLast ? (
                  <Tooltip title={`Add another block to ${label}`}>
                    <Box component="span">
                      <IconButton
                        onClick={onAddSlot}
                        size="small"
                        aria-label={`Add another block to ${label}`}
                        sx={{
                          width: ADD_BLOCK_BUTTON_SIZE,
                          height: ADD_BLOCK_BUTTON_SIZE,
                          color: palette.primary.main,
                          border: `1px solid ${palette.primary['20']}`,
                          borderRadius: '6px',
                          p: 0,
                          '&:hover': {
                            backgroundColor: palette.primary['00'],
                            borderColor: palette.primary['40'],
                          },
                        }}
                      >
                        <AddIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Box>
                  </Tooltip>
                ) : (
                  <Box aria-hidden sx={{ width: ADD_BLOCK_BUTTON_SIZE, flexShrink: 0 }} />
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
