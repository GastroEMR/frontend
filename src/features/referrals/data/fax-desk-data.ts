/**
 * The fax desk as a design: buckets for incoming faxes, and who works each one by which day. Nothing is stored behind
 * it, so it shows only on the dummy data, beside the fax agent's sample faxes (`fax-agent-data.ts`).
 */
import dayjs from '../../../lib/dayjs';
import type { FaxType } from './fax-agent-data';

/** The buckets a practice starts with. Staff can add their own. */
export const START_BUCKETS = ['Referrals', 'Results', 'Records', 'Insurance', 'Other'];

/** Where a fax goes before anyone moves it: by the type the agent read. */
export const BUCKET_OF: Record<FaxType, string> = {
  'New patient referral': 'Referrals',
  'Lab or imaging report': 'Results',
  'Patient records': 'Records',
  Authorization: 'Insurance',
  'Insurance letter': 'Insurance',
  Marketing: 'Other',
  Unknown: 'Other',
};

/** The signed-in user, whoever that is. */
export const ME = 'me';
export const DESK_STAFF = [
  { id: ME, name: 'You' },
  { id: 'taylor', name: 'Taylor Quinn' },
  { id: 'jordan', name: 'Jordan Ellis' },
  { id: 'priya', name: 'Priya Nair' },
];

/** What staff decided for one fax. A missing bucket means the one its type gives. */
export interface DeskItem {
  bucket?: string;
  /** A `DESK_STAFF` id. */
  to?: string;
  /** The day it has to be worked by, as YYYY-MM-DD. */
  workBy?: string;
}

const day = (offset: number) => dayjs().add(offset, 'day').format('YYYY-MM-DD');

/** How the desk stands when the demo opens, by fax id: some for today, one for tomorrow, one overdue. */
export const SAMPLE_DESK: Record<string, DeskItem> = {
  'AGENT-STAT': { to: ME, workBy: day(0) },
  'AGENT-LABS': { to: ME, workBy: day(0) },
  'AGENT-NO-DOB': { to: 'taylor', workBy: day(-1) },
  'AGENT-AUTH': { to: 'jordan', workBy: day(1) },
  'AGENT-NEW': { to: 'taylor', workBy: day(1) },
};
