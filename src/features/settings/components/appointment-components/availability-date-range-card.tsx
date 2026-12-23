import { useState } from 'react';
import type { MouseEvent } from 'react';
import { Box, Collapse, IconButton, Typography } from '@mui/material';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import dayjs from '../../../../lib/dayjs';
import { ConfirmationPopUp, DatePickerField, MaterialSymbol } from '../../../../components/common';
import { msg } from '../../../../lib/field-schemas';
import { DATE_FORMAT, toIsoDate } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import {
  summariseWorkingDays,
  WEEKDAYS,
} from '../../constants/appointment-constants/availability-constants';
import { endsInPast, startsInPast, type SlotPatch } from '../../hooks/appointment-hooks/appointment-use-day-slots';
import type { AvailabilityDateRange, Weekday } from '../../types';
import AvailabilityDayRow from './availability-day-row';
import { DAY_GRID, SLOT_GRID } from './availability-day-slots-styles';

export interface AvailabilityDateRangeCardProps {
  range: AvailabilityDateRange;
  /** Names the other range these dates clash with; outlines the card in red. */
  conflict?: string;
  /** True once a Save was attempted: missing required fields are then named. */
  showErrors?: boolean;
  /** True for a just-added card: opens expanded and refuses past start dates. */
  isNew?: boolean;
  onDatesChange: (startDate: string, endDate: string) => void;
  onDelete: () => void;
  onToggleDay: (day: Weekday, enabled: boolean) => void;
  onSlotChange: (day: Weekday, slotId: string, patch: SlotPatch) => void;
  onAddSlot: (day: Weekday) => void;
  onDeleteSlot: (day: Weekday, slotId: string) => void;
  onCopyDay: (day: Weekday) => void;
}

/**
 * One stretch of the calendar and the weekly pattern worked during it.
 *
 * Every card opens closed. Seven days of slot rows is more than a screen, so an
 * expanded card pushes the ranges below it out of sight — closed, the list reads
 * as "here is every period this provider works", which is the question the
 * screen is opened to answer.
 *
 * The whole header toggles, not just the chevron: it is a bar the width of the
 * page whose only meaning is "this card", and a 20px target inside it is a
 * needlessly small thing to aim at. The controls it contains — the two dates and
 * delete — stop the click, or editing a date would collapse the card under you.
 */
export default function AvailabilityDateRangeCard({
  range,
  conflict,
  showErrors = false,
  isNew = false,
  onDatesChange,
  onDelete,
  onToggleDay,
  onSlotChange,
  onAddSlot,
  onDeleteSlot,
  onCopyDay,
}: AvailabilityDateRangeCardProps) {
  // A just-added card opens expanded — it exists to be filled in right now.
  const [isExpanded, setIsExpanded] = useState(isNew);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  /* Copying needs somewhere to copy to. With one day on, the button would be a
   * no-op that looked like a failure. */
  const enabledCount = range.days.filter((day) => day.enabled).length;

  const start = range.startDate ? dayjs(range.startDate) : null;
  const end = range.endDate ? dayjs(range.endDate) : null;
  /* A range that ends before it starts covers nothing at all, so it is named
   * here rather than silently producing an empty rota. */
  const isBackwards = start !== null && end !== null && end.isBefore(start, 'day');
  const startMessage = startsInPast(range)
    ? msg.notPast('Start Date')
    : showErrors && !start
      ? msg.required('Start Date')
      : undefined;
  const endMessage = isBackwards
    ? msg.after('End Date', 'Start Date')
    : endsInPast(range)
      ? msg.notPast('End Date')
      : showErrors && !end
      ? msg.required('End Date')
      : undefined;

  const toggle = () => setIsExpanded((current) => !current);

  /** Keeps a click on a field or button from reaching the header's toggle. */
  const stopToggle = (event: MouseEvent) => event.stopPropagation();

  return (
    <>
      <Box
        sx={{
          mb: 2,
          borderRadius: '12px',
          // The conflict outline covers the whole card: the clash is about the
          // card's dates, not any one field inside it.
          border: `1px solid ${conflict ? palette.negative.main : palette.neutral['10']}`,
          backgroundColor: palette.background.default,
          overflow: 'hidden',
          // Lifted only while open, so the card being worked on is the one that
          // stands off the page.
          boxShadow: isExpanded ? '0 1px 3px rgba(16, 24, 40, 0.08)' : 'none',
          transition: 'box-shadow 150ms ease',
        }}
      >
        {/* Header — the dates, and the two controls that act on the whole card */}
        <Box
          onClick={toggle}
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            // Top-aligned, with the label, summary and buttons centred in a
            // 45px line (the field's height): a message under a date then hangs
            // below its field instead of pushing the field off the others.
            alignItems: 'flex-start',
            gap: { xs: 1, sm: 1.25 },
            px: { xs: 1.5, sm: 2 },
            py: 1.25,
            cursor: 'pointer',
            backgroundColor: palette.neutral['05'],
            borderBottom: isExpanded ? `1px solid ${palette.divider}` : 'none',
            transition: 'background-color 120ms ease',
            '&:hover': { backgroundColor: palette.secondary['10'] },
          }}
        >
          <Typography
            sx={{
              fontSize: 14,
              fontWeight: 600,
              color: palette.text.primary,
              flexShrink: 0,
              lineHeight: { sm: '45px' },
              // Full width on a phone, so the two date fields below it get the
              // line to themselves rather than being crushed beside the label.
              width: { xs: '100%', sm: 'auto' },
            }}
          >
            Date Range
          </Typography>

          {/* 185px. `MM-DD-YYYY` is two characters longer than the `hh:mm aa`
              in the slot grid, so it needs more than that column's 165 — sized
              with headroom rather than to the millimetre, because a field a few
              pixels short silently truncates the year. */}
          <Box onClick={stopToggle} sx={{ width: { xs: '100%', sm: 185 }, flexShrink: 0 }}>
            <DatePickerField
              name={`${range.id}-start`}
              value={start}
              format={DATE_FORMAT}
              fontSize="14px"
              // A range with no start date covers nothing, so there is no
              // sensible cleared state to offer.
              showClearIcon={false}
              // A brand-new pattern cannot start in the past; an existing one
              // legitimately might, so only new cards get the floor.
              minDate={isNew ? dayjs() : undefined}
              onChange={(next) =>
                onDatesChange(toIsoDate(next), range.endDate)
              }
              hasError={!!(conflict || startMessage)}
              errorMessage={startMessage}
              bgWhite
            />
          </Box>

          <Box onClick={stopToggle} sx={{ width: { xs: '100%', sm: 185 }, flexShrink: 0 }}>
            <DatePickerField
              name={`${range.id}-end`}
              value={end}
              format={DATE_FORMAT}
              fontSize="14px"
              showClearIcon={false}
              // Bounded rather than validated after the fact: the picker simply
              // will not offer a day before the start — nor before today, since
              // a range that already ended is dead weight the server rejects.
              minDate={start && start.isAfter(dayjs(), 'day') ? start : dayjs()}
              onChange={(next) =>
                onDatesChange(range.startDate, toIsoDate(next))
              }
              hasError={!!(conflict || endMessage)}
              errorMessage={endMessage}
              bgWhite
            />
          </Box>

          {/* What this range actually works, shown only while it is closed —
              two dates say when the pattern applies but nothing about what it
              is, which makes three collapsed cards indistinguishable. */}
          {!isExpanded && (
            <Typography
              sx={{
                fontSize: 13,
                color: palette.text.secondary,
                lineHeight: '45px',
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: { xs: 'none', sm: 'block' },
              }}
            >
              {summariseWorkingDays(range.days)}
            </Typography>
          )}

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto', height: 45 }}>
            <IconButton
              onClick={(event) => {
                stopToggle(event);
                setIsDeleteOpen(true);
              }}
              size="small"
              aria-label="Delete this date range"
              sx={{ color: palette.negative.main }}
            >
              <MaterialSymbol name="delete" size={22} />
            </IconButton>
            {/* Still a real button, so the card stays reachable and operable
                from the keyboard — a clickable header alone would not be. Its
                click is stopped, or it would toggle twice and cancel itself. */}
            <IconButton
              onClick={(event) => {
                stopToggle(event);
                toggle();
              }}
              size="small"
              aria-label={isExpanded ? 'Collapse this date range' : 'Expand this date range'}
              aria-expanded={isExpanded}
              sx={{ color: palette.text.secondary }}
            >
              {isExpanded ? (
                <ExpandLessIcon sx={{ fontSize: 20 }} />
              ) : (
                <ExpandMoreIcon sx={{ fontSize: 20 }} />
              )}
            </IconButton>
          </Box>
        </Box>

        {/* The clash, named: which existing range these dates run into. Under
            the header so it reads against the dates that caused it, visible
            whether the card is open or closed. */}
        {conflict && (
          <Typography
            sx={{
              px: { xs: 1.5, sm: 2 },
              py: 0.75,
              fontSize: 13,
              color: palette.negative.main,
            }}
          >
            {conflict}
          </Typography>
        )}

        {/* `unmountOnExit` keeps forty-odd time pickers out of the tree while a
            card is closed — three collapsed ranges would otherwise mount them
            all for nothing. */}
        <Collapse in={isExpanded} unmountOnExit>
          <Box
            sx={{
              px: { xs: 1.5, sm: 2 },
              pb: 2,
              pt: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
            }}
          >
            {/* Column headings, on the same two grids as the rows below. Hidden
                below `md`, where the rows stack and a heading would sit nowhere
                near the field it labels — each field carries its own caption
                there instead. */}
            <Box sx={{ ...DAY_GRID, display: { xs: 'none', md: 'grid' }, px: 2 }}>
              <Typography sx={{ fontSize: 13, fontWeight: 500, color: palette.text.secondary }}>
                Day
              </Typography>
              <Box sx={SLOT_GRID}>
                {['Start Time', 'End Time', 'Location', 'Appointment Type'].map((heading) => (
                  <Typography
                    key={heading}
                    sx={{ fontSize: 13, fontWeight: 500, color: palette.text.secondary }}
                  >
                    {heading}
                    {heading === 'Location' && <Box component="span" sx={{ color: palette.negative.main, ml: '0.2rem' }}>*</Box>}
                  </Typography>
                ))}
              </Box>
            </Box>

            {WEEKDAYS.map((weekday) => {
              const day = range.days.find((entry) => entry.day === weekday.id);
              if (!day) return null;

              return (
                <AvailabilityDayRow
                  key={weekday.id}
                  day={day}
                  label={weekday.label}
                  canCopy={enabledCount > 1}
                  showErrors={showErrors}
                  onToggle={(enabled) => onToggleDay(weekday.id, enabled)}
                  onSlotChange={(slotId, patch) => onSlotChange(weekday.id, slotId, patch)}
                  onAddSlot={() => onAddSlot(weekday.id)}
                  onDeleteSlot={(slotId) => onDeleteSlot(weekday.id, slotId)}
                  onCopy={() => onCopyDay(weekday.id)}
                />
              );
            })}
          </Box>
        </Collapse>
      </Box>

      <ConfirmationPopUp
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => {
          onDelete();
          setIsDeleteOpen(false);
        }}
        confirmLabel="Delete"
        destructive
        title="Delete Date Range?"
        message="Are you sure you want to delete this date range? Its whole weekly pattern goes with it."
      />
    </>
  );
}
