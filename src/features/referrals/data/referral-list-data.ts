/**
 * The Referral list as a design: one row per referral (a new patient sent by another physician), with the 1st, 2nd
 * and 3rd reach-out and the appointment date, so the practice can track conversion by referring provider. A referral
 * fax the fax agent filed becomes a row (`hooks/use-referral-list.ts`); these are older sample rows with no sample
 * fax behind them. Nothing is stored, so the list shows only on the dummy data.
 */
import dayjs from '../../../lib/dayjs';
import type { ReachOut } from '../../leads/data/screening-data';

export interface ListedReferral {
  id: string;
  patient: string;
  /** YYYY-MM-DD, as read from the fax. */
  dob: string;
  phone: string;
  /** Required: the conversion report is by referring provider. */
  referringProvider: string;
  office: string;
  reason: string;
  /** When the referral fax arrived. The 24 hours for the first call count from here. */
  received: string;
  /** Calls the front desk made, oldest first. The agent never calls. */
  reachOuts: ReachOut[];
  /** The visit the front desk scheduled. Set, the referral is Scheduled and counts as converted. */
  appointment?: string;
  /** When the front desk closed it with "No reply", after the 3rd reach-out. It stays on the list. */
  closed?: string;
}

const ago = (hours: number) => dayjs().subtract(hours, 'hour').toISOString();
const DAY = 24;

export const SAMPLE_REFERRALS: ListedReferral[] = [
  {
    id: 'REF-HALE', patient: 'Marcus Hale', dob: '1959-03-27', phone: '(555) 555-0171', referringProvider: 'Dr. Helen Marsh', office: 'Lakeside Family Medicine',
    reason: 'Iron deficiency anemia', received: ago(30), reachOuts: [],
  },
  {
    id: 'REF-RAMAN', patient: 'Priya Raman', dob: '1984-11-05', phone: '(555) 555-0172', referringProvider: 'Dr. Ines Caldwell', office: 'Valley Internal Medicine',
    reason: 'Screening colonoscopy', received: ago(2 * DAY), reachOuts: [{ at: ago(DAY + 4), by: 'Taylor Quinn', result: 'No answer, voicemail left' }],
  },
  {
    id: 'REF-BRIGGS', patient: 'Walter Briggs', dob: '1951-08-14', phone: '(555) 555-0173', referringProvider: 'Dr. Ana Whitlock', office: 'Hillcrest Primary Care',
    reason: 'Trouble swallowing', received: ago(4 * DAY),
    reachOuts: [{ at: ago(3 * DAY + 5), by: 'Taylor Quinn', result: 'No answer' }, { at: ago(2 * DAY + 3), by: 'Jordan Ellis', result: 'No answer, voicemail left' }],
  },
  {
    id: 'REF-KOVACS', patient: 'Elena Kovacs', dob: '1972-01-30', phone: '(555) 555-0174', referringProvider: 'Dr. Helen Marsh', office: 'Lakeside Family Medicine',
    reason: 'Positive FIT test', received: ago(3 * DAY), reachOuts: [{ at: ago(2 * DAY + 6), by: 'Taylor Quinn', result: 'Reached, visit scheduled' }],
    appointment: dayjs().add(6, 'day').hour(10).minute(30).second(0).millisecond(0).toISOString(),
  },
  {
    id: 'REF-ORTIZ', patient: 'Samuel Ortiz', dob: '1966-06-09', phone: '(555) 555-0175', referringProvider: 'Dr. Ines Caldwell', office: 'Valley Internal Medicine',
    reason: 'Screening colonoscopy', received: ago(12 * DAY), closed: ago(7 * DAY),
    reachOuts: [
      { at: ago(11 * DAY + 4), by: 'Jordan Ellis', result: 'No answer' }, { at: ago(10 * DAY + 2), by: 'Jordan Ellis', result: 'No answer, voicemail left' },
      { at: ago(8 * DAY + 3), by: 'Taylor Quinn', result: 'No answer' },
    ],
  },
  {
    id: 'REF-WHITAKER', patient: 'Joan Whitaker', dob: '1978-10-21', phone: '(555) 555-0176', referringProvider: 'Dr. Ana Whitlock', office: 'Hillcrest Primary Care',
    reason: 'Heartburn not helped by medicine', received: ago(20 * DAY),
    reachOuts: [{ at: ago(19 * DAY + 5), by: 'Taylor Quinn', result: 'No answer' }, { at: ago(18 * DAY + 2), by: 'Taylor Quinn', result: 'Reached, visit scheduled' }],
    appointment: dayjs().subtract(9, 'day').hour(14).minute(15).second(0).millisecond(0).toISOString(),
  },
];
