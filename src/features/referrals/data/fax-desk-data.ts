/**
 * The fax desk as a design: buckets for incoming faxes, and who works each one by which day. Nothing is stored behind
 * it, so it shows only on the dummy data, beside the fax agent's sample faxes (`fax-agent-data.ts`).
 */
import dayjs from '../../../lib/dayjs';
import type { FaxType } from './fax-agent-data';

/** The buckets a practice starts with. Staff can add their own. Referrals sit apart from labs, imaging and the rest. */
export const START_BUCKETS = ['Referrals', 'Lab results', 'Imaging', 'Records', 'Insurance', 'Other'];

/** The teams a fax type can be given to. */
export const FAX_TEAMS = ['Front desk', 'Nurse', 'MA', 'Billing', 'Provider'] as const;

/** What staff teach the agent about one fax type: the bucket it goes to and the team that works it. */
export interface FaxTypeRule { bucket: string; team: string }

/** The rules a practice starts with (suggested defaults). Staff change them under Fax types. */
export const START_FAX_TYPES: Record<FaxType, FaxTypeRule> = {
  'New patient referral': { bucket: 'Referrals', team: 'Front desk' },
  'Lab report': { bucket: 'Lab results', team: 'Nurse' },
  'Imaging report': { bucket: 'Imaging', team: 'Nurse' },
  'Patient records': { bucket: 'Records', team: 'MA' },
  Authorization: { bucket: 'Insurance', team: 'Billing' },
  'Insurance letter': { bucket: 'Insurance', team: 'Billing' },
  Marketing: { bucket: 'Other', team: 'Front desk' },
  Unknown: { bucket: 'Other', team: 'Front desk' },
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
  'AGENT-REFERRAL': { to: ME, workBy: day(0) },
  'AGENT-LABS': { to: ME, workBy: day(0) },
  'AGENT-NO-DOB': { to: 'taylor', workBy: day(-1) },
  'AGENT-AUTH': { to: 'jordan', workBy: day(1) },
  'AGENT-NEW': { to: 'taylor', workBy: day(1) },
};
