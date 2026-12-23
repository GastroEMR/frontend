import { formatDate } from '../../../../lib/formatters';
import { money } from '../billing-format';

/**
 * A visit whose copay is held: it pays only that visit's invoice and is not refundable until its claim is posted, or
 * the visit is cancelled or a no-show (backend `payments.held_visits`). TODO(sdk:gen): typed here until the SDK has
 * `HeldVisit` (billing summary, invoice detail and the Patient Collection account all send `held_visits`).
 */
export interface HeldVisit {
  appointment: string;
  start_datetime: string;
  appointment_type: string;
  status: string;
  claim_number: string;
  claim_status: string;
  amount: string;
}

/** "12-22-2026 Consult (Scheduled) · Claim CLM-000310: Processed · $25.00 held" — why that part of the wallet waits. */
export const heldVisitText = (v: HeldVisit) => [
  `${formatDate(v.start_datetime)} ${v.appointment_type}`.trim() + (v.status ? ` (${v.status})` : ''),
  v.claim_number ? `Claim ${v.claim_number}: ${v.claim_status}` : 'No claim yet',
  `${money(Number(v.amount).toFixed(2), { symbol: true })} held`,
].join(' · ');

/** What the held visits hold in all. */
export const heldTotal = (visits: readonly HeldVisit[]) => Math.round(visits.reduce((sum, v) => sum + Number(v.amount), 0) * 100) / 100;
