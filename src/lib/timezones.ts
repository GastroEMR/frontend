import type { SelectOption } from './select-options';

/** Every US clock the desk realistically books in. */
const COMMON_TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'UTC',
];

/** What people write in `.env` for a US clock, as the zone that observes it (CST → Chicago, so CDT in summer). */
const ABBREVIATIONS: Record<string, string> = {
  EST: 'America/New_York', EDT: 'America/New_York',
  CST: 'America/Chicago', CDT: 'America/Chicago',
  PST: 'America/Los_Angeles', PDT: 'America/Los_Angeles',
};

/** `VITE_APP_TIMEZONE` as an IANA zone; undefined when it is blank or not a zone, so the default is used. */
export function configuredTimezone(value: string | undefined): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  const zone = ABBREVIATIONS[raw.toUpperCase()] ?? raw;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    console.warn(`VITE_APP_TIMEZONE="${raw}" is not a time zone; using ${DEFAULT_APP_TIMEZONE}.`);
    return undefined;
  }
}

/** The practice's one clock: Central (CST/CDT). The UI shows it everywhere and the API gets it, whatever the browser's zone. */
export const DEFAULT_APP_TIMEZONE = 'America/Chicago';

/** The zone the app runs on: `VITE_APP_TIMEZONE` when it names one, else Central — never the browser's. */
export const APP_TIMEZONE = configuredTimezone(import.meta.env.VITE_APP_TIMEZONE as string | undefined) ?? DEFAULT_APP_TIMEZONE;

/**
 * The zone the app runs on (`APP_TIMEZONE`). Sent to the API (`X-Timezone`, the `timezone` params)
 * and the Time Zone field's default.
 */
export function detectTimezone(): string {
  return APP_TIMEZONE;
}

function abbreviationFor(zone: string): string {
  try {
    return (
      new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' })
        .formatToParts(new Date())
        .find((part) => part.type === 'timeZoneName')?.value ?? ''
    );
  } catch {
    return '';
  }
}

/**
 * The common US zones, plus the browser's own when it falls outside that set
 * (a desk working remotely from abroad). Not the full ~400-zone IANA list —
 * ponytail: this is a single-location US practice, add the full list if a
 * second, non-US location ever needs it.
 */
export function timezoneOptions(): SelectOption[] {
  const detected = detectTimezone();
  const zones = COMMON_TIMEZONES.includes(detected) ? COMMON_TIMEZONES : [detected, ...COMMON_TIMEZONES];
  return zones.map((zone) => {
    const abbr = abbreviationFor(zone);
    const name = zone.replace(/_/g, ' ');
    return { value: zone, label: abbr ? `${name} (${abbr})` : name };
  });
}
