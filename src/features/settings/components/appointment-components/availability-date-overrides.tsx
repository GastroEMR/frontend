import { Box, ButtonBase, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import dayjs from '../../../../lib/dayjs';
import {
  CustomMultiSelect,
  CustomSelect,
  DatePickerField,
  MaterialSymbol,
  TimePickerField,
} from '../../../../components/common';
import { msg } from '../../../../lib/field-schemas';
import { DATE_FORMAT, toIsoDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { overrideInPast, type SlotPatch } from '../../hooks/appointment-hooks/appointment-use-day-slots';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { useAppointmentTypeOptions } from '../../../schedule';
import { describeDateOverride } from '../../constants/appointment-constants/availability-constants';
import { overlappingSlotIndexes, type AvailabilityDateOverride, type AvailabilityDateRange } from '../../types';
import { DAY_GRID, FIELD_CAPTION_SX, FIELD_FONT_SIZE, SLOT_GRID } from './availability-day-slots-styles';

export interface AvailabilityDateOverridesProps {
  overrides: AvailabilityDateOverride[];
  /** The weekly ranges, so each date can say whether it replaces or adds hours. */
  ranges: AvailabilityDateRange[];
  /** True once a Save was attempted: missing dates and times are then named. */
  showErrors?: boolean;
  onAdd: () => void;
  onDelete: (overrideId: string) => void;
  onDateChange: (overrideId: string, date: string) => void;
  onSlotChange: (overrideId: string, slotId: string, patch: SlotPatch) => void;
  onAddSlot: (overrideId: string) => void;
  onDeleteSlot: (overrideId: string, slotId: string) => void;
}

/**
 * Date-Specific Hours — Calendly's exception lane.
 *
 * A date listed here replaces the weekly pattern for that one date. It reuses
 * the weekly grid's geometry (date where the day name sits, then the same
 * time/location block rows) so the two sections read as one system.
 *
 * A fully unavailable date is deliberately not expressible here — that is what
 * Block Days are for, and the helper text says so.
 */
export default function AvailabilityDateOverrides({
  overrides,
  ranges,
  showErrors = false,
  onAdd,
  onDelete,
  onDateChange,
  onSlotChange,
  onAddSlot,
  onDeleteSlot,
}: AvailabilityDateOverridesProps) {
  const { items: locationOptions } = useActiveLocationOptions();
  const { options: appointmentTypeOptions } = useAppointmentTypeOptions();
  const typeOptions = appointmentTypeOptions.map((option) => ({ key: option.value, value: option.label }));

  /* One draft at a time: while a row still has no date, another Add would only
   * pile up blank rows that vanish on reload. Finish the one you started. */
  const hasEmptyDraft = overrides.some((override) => !override.date);

  /* The same duplicate a second card gets: two entries for one date is a
   * contradiction the server rejects, so it is named before it is sent. */
  const duplicateDates = new Set(
    overrides
      .map((override) => override.date)
      .filter((date, _, all) => date && all.indexOf(date) !== all.lastIndexOf(date)),
  );

  return (
    <Box sx={{ mt: 3 }}>
      <Typography sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary }}>
        Date-Specific Hours
      </Typography>
      <Typography sx={{ mb: 1.5, fontSize: 13, color: palette.text.secondary }}>
        Dates when this provider&apos;s hours differ from the weekly pattern. To make a
        date fully unavailable, add a Block Day instead.
      </Typography>

      {overrides.map((override) => {
        const clashing = overlappingSlotIndexes(override.slots);
        const isDuplicate = override.date !== '' && duplicateDates.has(override.date);
        const dateMissing = showErrors && !override.date;
        const isPast = overrideInPast(override);

        return (
          <Box
            key={override.id}
            sx={{
              mb: 1.5,
              px: { xs: 1.5, sm: 2 },
              py: 1.5,
              borderRadius: '12px',
              border: `1px solid ${isDuplicate ? palette.negative.main : palette.neutral['10']}`,
              backgroundColor: palette.background.default,
            }}
          >
            <Box sx={DAY_GRID}>
              <Box sx={{ mb: { xs: 1.25, md: 0 } }}>
                <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                  Date
                </Typography>
                <DatePickerField
                  name={`${override.id}-date`}
                  value={override.date ? dayjs(override.date) : null}
                  format={DATE_FORMAT}
                  fontSize={FIELD_FONT_SIZE}
                  showClearIcon={false}
                  // Exceptions are set for dates still to come.
                  minDate={dayjs()}
                  onChange={(next) =>
                    onDateChange(override.id, toIsoDate(next))
                  }
                  hasError={isDuplicate || dateMissing || isPast}
                  errorMessage={
                    isPast
                      ? msg.notPast('Date')
                      : isDuplicate
                        ? msg.exists('Date')
                        : dateMissing
                          ? msg.required('Date')
                          : undefined
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {override.slots.map((slot, index) => {
                  const isClashing = clashing.has(index);
                  const startMissing = showErrors && !slot.startTime;
                  const endMissing = showErrors && !slot.endTime;
                  const endMessage = isClashing
                    ? 'This overlaps another block on the same date.'
                    : endMissing
                      ? msg.required('End Time')
                      : undefined;
                  const isLast = index === override.slots.length - 1;

                  return (
                    <Box key={slot.id} sx={SLOT_GRID}>
                        <Box>
                          <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                            Start Time
                          </Typography>
                          <TimePickerField
                            value={slot.startTime}
                            onChange={(next) =>
                              onSlotChange(override.id, slot.id, { startTime: next })
                            }
                            hasError={isClashing || startMissing}
                            errorMessage={startMissing ? msg.required('Start Time') : undefined}
                            fontSize={FIELD_FONT_SIZE}
                            showClearIcon={false}
                          />
                        </Box>

                        <Box>
                          <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                            End Time
                          </Typography>
                          <TimePickerField
                            value={slot.endTime}
                            onChange={(next) =>
                              onSlotChange(override.id, slot.id, { endTime: next })
                            }
                            hasError={Boolean(endMessage)}
                            errorMessage={endMessage}
                            fontSize={FIELD_FONT_SIZE}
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
                            onChange={(event) =>
                              onSlotChange(override.id, slot.id, {
                                locationId: event.target.value,
                              })
                            }
                            hasError={showErrors && !slot.locationId}
                            errorMessage={msg.select('Location')}
                            enableDeselect={false}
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
                            onChange={(next) =>
                              onSlotChange(override.id, slot.id, { appointmentTypeIds: next })
                            }
                            hasError={showErrors && slot.appointmentTypeIds.length === 0}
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
                            minHeight: { md: 45 },
                            justifyContent: 'flex-end',
                          }}
                        >
                          {/* A date always keeps one block; "Remove this date" removes the date. */}
                          <Tooltip
                            title={
                              override.slots.length === 1
                                ? 'A date needs at least one block — use Remove this date to delete it'
                                : 'Remove this time block'
                            }
                          >
                            <Box component="span">
                              <IconButton
                                size="small"
                                onClick={() => onDeleteSlot(override.id, slot.id)}
                                disabled={override.slots.length === 1}
                                aria-label="Remove this time block"
                                sx={{ color: palette.negative.main }}
                              >
                                <MaterialSymbol name="delete" size={20} />
                              </IconButton>
                            </Box>
                          </Tooltip>
                          {isLast && (
                            <IconButton
                              size="small"
                              onClick={() => onAddSlot(override.id)}
                              aria-label="Add another time block to this date"
                              sx={{ color: palette.text.secondary }}
                            >
                              <AddIcon sx={{ fontSize: 20 }} />
                            </IconButton>
                          )}
                        </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
              {override.date && !isDuplicate && !isPast && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                  <InfoOutlinedIcon sx={{ fontSize: 16, flexShrink: 0, color: palette.text.secondary }} />
                  <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                    {describeDateOverride(ranges, override.date)}
                  </Typography>
                </Box>
              )}
              <ButtonBase
                onClick={() => onDelete(override.id)}
                sx={{
                  ml: 'auto',
                  flexShrink: 0,
                  fontSize: 13,
                  color: palette.negative.main,
                  borderRadius: '4px',
                  px: 0.5,
                  '&:hover': { textDecoration: 'underline' },
                }}
              >
                Remove this date
              </ButtonBase>
            </Box>
          </Box>
        );
      })}

      {/* Same dashed idiom as Add Date Range: the one way to extend this list. */}
      <ButtonBase
        onClick={onAdd}
        disabled={hasEmptyDraft}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.75,
          width: '100%',
          py: 1.5,
          borderRadius: '12px',
          border: `1px dashed ${palette.neutral['20']}`,
          fontSize: 14,
          fontWeight: 500,
          color: hasEmptyDraft ? palette.text.disabled : palette.primary.main,
          transition: 'background-color 120ms ease, border-color 120ms ease',
          '&:hover': {
            backgroundColor: palette.primary['00'],
            borderColor: palette.primary['40'],
          },
          '&.Mui-focusVisible': {
            outline: `2px solid ${palette.primary.main}`,
            outlineOffset: '-2px',
          },
        }}
      >
        <AddIcon sx={{ fontSize: 18 }} />
        Add Date-Specific Hours
      </ButtonBase>
    </Box>
  );
}
