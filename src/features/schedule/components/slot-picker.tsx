import { useState } from 'react';
import { Box, Skeleton, Tooltip, Typography } from '@mui/material';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { LookupDeniedHint } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';
import { useSlots } from '../data/use-slots';
import { unavailableDayMessage } from '../data/slot-availability';
import AppointmentCalendar from './appointment-calendar';
import { DATE_FORMAT } from '../../../lib/formatters';

/** Human wording for why a slot cannot be taken. */
const UNAVAILABLE_LABEL: Record<string, string> = {
  blocked: 'Provider unavailable',
};

/**
 * Booked, elapsed and blocked-out times are noise on a booking form — a block
 * day's hours are not on offer at all (KAN-1944); a wholly blocked day still
 * says why through `unavailableDayMessage`, which reads every slot.
 */
const HIDDEN_REASONS = new Set(['booked', 'past', 'blocked']);

/** A block with no location still gets a column. */
const NO_LOCATION = 'No location set';

/** The slot list keeps the calendar's height and scrolls inside it. */
const SLOT_LIST_HEIGHT = 300;

interface SlotPickerProps {
  slots: ReturnType<typeof useSlots>;
  date: Dayjs | null;
  onDateChange: (date: Dayjs) => void;
  selected: string;
  onSelect: (startTime: string) => void;
  /** Whether the provider / type above are chosen — decides the hint shown. */
  ready: boolean;
  providerName?: string;
  errorMessage?: string;
  /** Show times in this zone instead of the clinic's own — the desk's own clock. */
  displayTimezone?: string;
}

/**
 * The design's "When" panel: a month grid on the left, that day's open slots
 * on the right. The times on offer are already only the ones that fit — the
 * panel shows the answer instead of narrating the exceptions.
 */
export default function SlotPicker({
  slots,
  date,
  onDateChange,
  selected,
  onSelect,
  ready,
  providerName,
  errorMessage,
  displayTimezone,
}: SlotPickerProps) {
  const dateLabel = date ? date.format(DATE_FORMAT) : '—';
  // The day's verdict reads every slot; the list below shows only the ones worth a glance.
  const unavailableDay = unavailableDayMessage(slots.slots, { providerName, dateLabel });
  const listed = slots.slots.filter((slot) => !HIDDEN_REASONS.has(slot.unavailable_reason ?? ''));
  // One column per place the provider works that day, in rota order — the
  // availability block's location, which the booking then takes.
  const places = [...new Set(listed.map((slot) => slot.location_name || NO_LOCATION))];
  const [place, setPlace] = useState('');
  const shownPlaces = places.includes(place) ? [place] : places;

  const renderSlot = (slot: (typeof listed)[number]) => {
    const active = slot.start_time === selected;
    const disabled = !slot.is_available;
    const zone = displayTimezone || slots.timezone;
    const start = dayjs(slot.start_datetime).tz(zone);
    const end = dayjs(slot.end_datetime).tz(zone);
    // A far-zone provider's slot can fall on a different day than the one picked.
    // Calendar dates compared as strings: `date` is browser-local midnight, `start` is in `zone`.
    const dayNote = date && start.format('YYYY-MM-DD') !== date.format('YYYY-MM-DD') ? ` (${start.format(DATE_FORMAT)})` : '';
    const label = `${start.format('h:mm')} – ${end.format('h:mm A')}${dayNote}`;
    const place = slot.location_name || NO_LOCATION;
    const chip = (
      <Box
        component="button"
        type="button"
        disabled={disabled}
        onClick={() => onSelect(slot.start_time)}
        sx={{
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontSize: 13,
          fontWeight: active ? 600 : 500,
          minHeight: 48,
          width: '100%',
          py: 0.5,
          px: 1,
          borderRadius: '8px',
          textAlign: 'center',
          whiteSpace: 'nowrap',
          textDecoration: disabled ? 'line-through' : 'none',
          backgroundColor: active ? palette.primary.main : disabled ? palette.neutral['05'] : palette.solid.white,
          color: active ? palette.solid.white : disabled ? palette.text.secondary : palette.text.primary,
          border: `1px solid ${active ? palette.primary.main : palette.neutral['10']}`,
          '&:hover': active || disabled ? undefined : { borderColor: palette.neutral['20'] },
        }}
      >
        <Box component="span" sx={{ display: 'block' }}>{label}</Box>
        {/* Where this time is — the booking takes the availability's location. */}
        <Box
          component="span"
          title={place}
          sx={{
            display: 'block', fontSize: 11, fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis',
            color: active ? palette.solid.white : palette.text.secondary,
          }}
        >
          {place}
        </Box>
      </Box>
    );
    return (
      <Box key={slot.start_time}>
        {disabled ? (
          <Tooltip title={UNAVAILABLE_LABEL[slot.unavailable_reason ?? ''] ?? 'Unavailable'}>
            <span>{chip}</span>
          </Tooltip>
        ) : (
          chip
        )}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        backgroundColor: palette.neutral['05'],
        borderRadius: '12px',
        p: 1.5,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(260px, 300px) 1fr' },
        gap: 2,
        alignItems: 'start',
      }}
    >
      <Box sx={{ backgroundColor: palette.solid.white, borderRadius: '12px' }}>
        <AppointmentCalendar selectedDate={date} onSelect={onDateChange} />
      </Box>

      <Box>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary, mb: 1 }}>
          Time for {dateLabel}
          {!unavailableDay && <Box component="span" sx={{ color: palette.negative.main, ml: 0.25 }}>*</Box>}
        </Typography>

        {unavailableDay && (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary, mb: 1 }}>{unavailableDay}</Typography>
        )}

        {!ready ? (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            Pick a provider and an appointment type to see their open times.
          </Typography>
        ) : slots.isPending ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, height: SLOT_LIST_HEIGHT, alignContent: 'start' }}>
            {Array.from({ length: 12 }).map((_, index) => (
              <Skeleton key={index} variant="rounded" height={48} sx={{ borderRadius: '8px' }} />
            ))}
          </Box>
        ) : slots.denied ? (
          <LookupDeniedHint thing="this provider's free times" />
        ) : slots.slots.length === 0 ? (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
            {providerName ?? 'This provider'} has no hours on {dateLabel}.
          </Typography>
        ) : (
          <>
            {places.length > 1 && (
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1 }} role="group" aria-label="Filter by location">
                {['', ...places].map((name) => {
                  const on = name === '' ? !places.includes(place) : place === name;
                  return (
                    <Box
                      key={name || 'all'}
                      component="button"
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPlace(name)}
                      sx={{
                        cursor: 'pointer', fontSize: 12, fontWeight: 500, px: 1.25, py: 0.5, borderRadius: '999px',
                        border: `1px solid ${on ? palette.primary.main : palette.neutral['10']}`,
                        backgroundColor: on ? palette.primary['00'] : palette.solid.white,
                        color: on ? palette.primary.main : palette.text.primary,
                      }}
                    >
                      {name || 'All locations'}
                    </Box>
                  );
                })}
              </Box>
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: `repeat(${shownPlaces.length}, minmax(0, 1fr))` },
                gap: 1.5,
                height: SLOT_LIST_HEIGHT,
                overflowY: 'auto',
                ...thinScrollbarSx,
                pr: 0.5,
                alignContent: 'start',
              }}
            >
              {shownPlaces.map((name) => {
                const column = listed.filter((slot) => (slot.location_name || NO_LOCATION) === name);
                return (
                  <Box key={name} sx={{ minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.75, position: 'sticky', top: 0, zIndex: 1, backgroundColor: palette.neutral['05'], py: 0.25 }}>
                      <PlaceOutlinedIcon sx={{ fontSize: 16, color: palette.text.secondary }} />
                      <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, color: palette.text.primary }}>{name}</Typography>
                      <Typography sx={{ fontSize: 12, color: palette.text.secondary, flexShrink: 0 }}>
                        · {column.filter((slot) => slot.is_available).length} open
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        display: 'grid',
                        // A lone column spreads its times across the width; side by side, each stacks.
                        gridTemplateColumns: shownPlaces.length === 1 ? { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' } : '1fr',
                        gap: 1,
                      }}
                    >
                      {column.map(renderSlot)}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </>
        )}
        {errorMessage && (
          <Typography role="alert" sx={{ mt: 1, fontSize: 12, color: palette.negative.main }}>{errorMessage}</Typography>
        )}
      </Box>
    </Box>
  );
}
