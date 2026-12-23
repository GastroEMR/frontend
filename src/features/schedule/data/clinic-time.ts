import dayjs, { type Dayjs } from '../../../lib/dayjs';
// Plugins (utc/timezone) are registered app-wide by src/lib/dayjs.ts in main.tsx.

/** A stored appointment instant on the app's clock — APP_TIMEZONE (Central unless .env says otherwise) (KAN-1921, reversing AGC-4743's "as booked").
 *  `_tz` is the booking's zone, kept on the signature for the 28 call sites; deliberately not applied. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept on the signature on purpose
export const clinicTime = (iso: string, _tz?: string | null): Dayjs => dayjs(iso);
