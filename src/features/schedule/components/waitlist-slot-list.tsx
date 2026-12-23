import { Box, Skeleton, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { CustomButton, CustomLabel, MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import type { Slot } from '../../../sdk/schemas';
import type { useWindowSlots } from '../data/use-window-slots';
import {
  countChipSx,
  dayHeaderSx,
  emptyStateSx,
  panelSx,
  pickedStripSx,
  slotChipSx,
  slotGridSx,
  slotPlaceSx,
} from './waitlist-slot-list-styles';
import { DATE_FORMAT, TIME_FORMAT } from '../../../lib/formatters';

interface WaitlistSlotListProps {
  offer: ReturnType<typeof useWindowSlots>;
  /** Free times need a provider and a location. */
  hasProvider: boolean;
  hasLocation: boolean;
  picked: Slot | null;
  onPick: (slot: Slot | null) => void;
  /** The window in words, shown while nothing is picked. */
  windowText: string;
}

/**
 * The free times across a wait-list entry's window, a day per group. Looks
 * like the booking form's `SlotPicker` so the two read as one control; it
 * lists many days instead of one because the window, not a date, is the ask.
 */
export default function WaitlistSlotList({ offer, hasProvider, hasLocation, picked, onPick, windowText }: WaitlistSlotListProps) {
  const at = (iso: string) => dayjs(iso).tz(offer.timezone);
  const ready = hasProvider && hasLocation;
  const showCount = ready && !offer.isPending && offer.days.length > 0;
  const needs = [!hasProvider && 'a provider', !hasLocation && 'a location'].filter(Boolean).join(' and ');

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <CustomLabel label="Select Slot" />
        {showCount && (
          <Box component="span" sx={{ ...countChipSx, mb: 1 }}>
            {offer.free}{offer.truncated ? '+' : ''} free{offer.durationMinutes ? ` · ${offer.durationMinutes} min each` : ''}
          </Box>
        )}
      </Box>

      <Box sx={panelSx}>
        {!ready ? (
          <Box sx={emptyStateSx}>
            <MaterialSymbol name={hasProvider ? 'location_on' : 'person'} size={28} color={palette.neutral['40']} />
            Pick {needs} to see the free times in this window.
          </Box>
        ) : offer.isPending ? (
          <Box sx={{ pt: 1.5 }}>
            <Skeleton variant="text" width={160} sx={{ mb: 1 }} />
            <Box sx={slotGridSx}>
              {Array.from({ length: 9 }).map((_, i) => (
                <Skeleton key={i} variant="rounded" height={48} sx={{ borderRadius: '8px' }} />
              ))}
            </Box>
          </Box>
        ) : offer.days.length === 0 ? (
          <Box sx={emptyStateSx}>
            <MaterialSymbol name="event" size={28} color={palette.neutral['40']} />
            No free times in this window. Widen the dates or times, or try another provider or location.
          </Box>
        ) : (
          offer.days.map((day) => (
            <Box key={day.date}>
              <Box sx={dayHeaderSx}>
                <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>
                  {dayjs(day.date).format(`dddd, ${DATE_FORMAT}`)}
                </Typography>
                <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>· {day.slots.length} open</Typography>
              </Box>
              <Box sx={slotGridSx}>
                {day.slots.map((slot) => {
                  const on = picked?.start_datetime === slot.start_datetime;
                  const place = slot.location_name || 'No location set';
                  return (
                    <Box
                      key={slot.start_datetime}
                      component="button"
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(on ? null : slot)}
                      sx={slotChipSx(on)}
                    >
                      <Box component="span" sx={{ display: 'block', whiteSpace: 'nowrap' }}>
                        {at(slot.start_datetime).format('h:mm')} – {at(slot.end_datetime).format('h:mm A')}
                      </Box>
                      <Box component="span" title={place} sx={slotPlaceSx(on)}>{place}</Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          ))
        )}
      </Box>

      {picked ? (
        <Box sx={pickedStripSx}>
          <MaterialSymbol name="check_circle" size={18} color={palette.primary.main} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            Booking <strong>{at(picked.start_datetime).format(`dddd, ${DATE_FORMAT} [at] ${TIME_FORMAT}`)}</strong>
            {picked.location_name ? ` at ${picked.location_name}` : ''}. Saving books it and removes the entry from the wait list.
          </Box>
          <CustomButton variant="text" size="sm" onClick={() => onPick(null)}>Clear</CustomButton>
        </Box>
      ) : (
        <Typography sx={{ mt: 1, fontSize: 12, color: palette.text.secondary }}>{windowText}</Typography>
      )}
    </Box>
  );
}
