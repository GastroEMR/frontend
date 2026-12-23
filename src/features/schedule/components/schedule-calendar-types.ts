import type { StatusRef, VisitModeEnum } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';

/**
 * Shared vocabulary for the schedule calendar: the event shape react-big-calendar
 * is fed, and how a block is coloured.
 *
 * Colours are data, not tokens: the STATUS colours come from Settings →
 * Appointment Status, so this is the one place in the UI that paints with
 * API-supplied hexes.
 */

export type CalendarView = 'day' | 'week' | 'month';

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  status: StatusRef;
  mode: VisitModeEnum;
  /** Provider uuid — the column the Day view puts the block in. */
  resourceId: string;
  /** Provider's name; '' when the provider lookup is unavailable. Shown on Week/Month cards (KAN-2085). */
  providerName: string;
  /** The provider's colour (see {@link providerColor}): the dot that tells providers apart in Week/Month. */
  providerColor: string;
  /** Where it is booked; '' when the booking has no location. */
  locationName: string;
  /** Shown on hover over the status; '' unless cancelled (KAN-1920). */
  cancellationReason: string;
  /** Booked as an instant (walk-in) visit: the card carries an "Instant" tag (KAN-2046). */
  isInstant: boolean;
  /** Staff overrode availability to fit it in (KAN-2045): carries a "Double-booked" tag. */
  isDoubleBooked: boolean;
}

export interface EventStyle {
  label: string;
  fg: string;
  bg: string;
  bgHover: string;
  border: string;
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;

/**
 * An OPAQUE tint of `hex` at `ratio` strength over white — the look of an alpha
 * overlay, but solid, so nothing behind the card shows through.
 */
export function tintOverWhite(hex: string, ratio: number): string {
  const mix = (channel: number) => Math.round(channel * ratio + 255 * (1 - ratio));
  const to2 = (n: number) => n.toString(16).padStart(2, '0');
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `#${to2(mix(r))}${to2(mix(g))}${to2(mix(b))}`;
}

/** The status master's own pair, as a card style. */
export function statusStyle(status: StatusRef): EventStyle {
  const fg = HEX6.test(status.text_color) ? status.text_color : '#374151';
  const bg = HEX6.test(status.background_color) ? status.background_color : '#E5E7EB';
  return { label: status.name, fg, bg, bgHover: bg, border: tintOverWhite(fg, 0.3) };
}

/** Slate is left out: it reads as "disabled" next to the status tints. */
const PROVIDER_COLORS: readonly string[] = Object.entries(palette.categorical)
  .filter(([name]) => name !== 'slate')
  .map(([, hex]) => hex);

/**
 * A provider's colour on the calendar (KAN-2085, KAN-749 AC2): the status keeps the card's fill,
 * and the provider is told apart by a dot in this colour.
 *
 * Indexed by the provider's place in `orderedIds` (the practice's provider list, which doesn't
 * change between periods), so a provider keeps the same colour from week to week. An id not in
 * that list (e.g. when the provider lookup is refused) falls back to a hash of the uuid, which is
 * still stable.
 */
export function providerColor(id: string, orderedIds: readonly string[]): string {
  const index = orderedIds.indexOf(id);
  if (index >= 0) return PROVIDER_COLORS[index % PROVIDER_COLORS.length];
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PROVIDER_COLORS[hash % PROVIDER_COLORS.length];
}

/** A calendar block is painted in its status's Settings colour (KAN-1829, KAN-748 AC2). */
export const eventStyle = (event: Pick<CalendarEvent, 'status'>): EventStyle => statusStyle(event.status);
