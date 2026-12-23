import type { CollectionCharge, CollectionStatusEnum } from '../../../../sdk/schemas';
import type { ChipTone } from '../../../settings/components/settings-tone-chip';

export const COLLECTION_STATUS_LABEL: Record<CollectionStatusEnum, string> = {
  new_balance: 'New balance',
  statement_due: 'Statement due',
  ready_to_escalate: 'Ready to escalate',
  notice_sent: 'Notice sent',
  payment_plan: 'Payment plan',
  with_agency: 'With agency',
};

export const COLLECTION_STATUS_TONE: Record<string, ChipTone> = {
  'New balance': 'info',
  'Statement due': 'neutral',
  'Ready to escalate': 'info',
  'Notice sent': 'caution',
  'Payment plan': 'success',
  'With agency': 'critical',
};

/** Balances under this cost more to chase than they recover (the API's `MIN_BALANCE`). */
export const COLLECTION_THRESHOLD = 25;

/** The API's ageing buckets of the oldest unpaid charge, warming as they age. */
export const COLLECTION_BUCKET_TONE: Record<string, ChipTone> = {
  '0-29': 'neutral',
  '30-44': 'info',
  '45-59': 'info',
  '60-89': 'caution',
  '90+': 'critical',
};

/** A bucket as people read it ("30–44"). */
export const bucketLabel = (bucket: string) => bucket.replace('-', '–');

export const ATTEMPT_BANDS = [
  { key: 'none', value: 'None' },
  { key: '1-2', value: '1–2' },
  { key: '3+', value: '3 or more' },
];

/** Anything owed can go to an agency (no minimum — the threshold is for notices), and an account already there can resend or move. */
export const canSendToAgency = (row: { total: string; status: CollectionStatusEnum }) => Number(row.total) > 0 || row.status === 'with_agency';

/** The patient has invoices with the agency, so they can be taken back. */
export const canRemoveFromAgency = (row: { status: CollectionStatusEnum }) => row.status === 'with_agency';

/** The invoices a Send to Agency (every open one, new or already sent) or a Remove from Agency (already there) can pick. */
export const pickableCharges = (charges: CollectionCharge[], mode: 'send' | 'release') =>
  charges.filter((c) => (mode === 'send' ? Number(c.amount) > 0 : c.with_agency));

/**
 * What sending the ticked invoices to `email` does with each: a never-sent one is `fresh`, one with another agency is
 * `moved` (both go under a new CR code), one already with this address is
 * a `resend` (mailed again under its own CR code). Mirrors the server's rule — the server decides.
 */
export const handOffPlan = (charges: CollectionCharge[], picked: string[], email: string) => {
  const chosen = charges.filter((c) => picked.includes(c.invoice));
  const same = (c: CollectionCharge) => c.with_agency && c.agency_email.toLowerCase() === email.trim().toLowerCase();
  const resend = chosen.filter(same);
  const moved = chosen.filter((c) => c.with_agency && !same(c));
  const fresh = chosen.filter((c) => !c.with_agency);
  return { resend, moved, fresh };
};

/** Every agency any invoice on the account has been sent to — current first, then earlier ones — once each: the one-click "use this agency" choices. */
export const sentAgencies = (charges: CollectionCharge[]) => {
  const byEmail = new Map<string, { name: string; email: string; current: boolean }>();
  const stints = charges.flatMap((c) => c.agency_history.map((h) => ({ h, current: !h.ended })));
  stints.sort((a, b) => Number(b.current) - Number(a.current) || b.h.sent_at.localeCompare(a.h.sent_at));
  stints.forEach(({ h, current }) => {
    if (!byEmail.has(h.agency_email.toLowerCase())) byEmail.set(h.agency_email.toLowerCase(), { name: h.agency, email: h.agency_email, current });
  });
  return [...byEmail.values()];
};

/** What the ticked invoices add up to, in dollars. */
export const pickedTotal = (charges: CollectionCharge[], picked: string[]) =>
  charges.filter((c) => picked.includes(c.invoice)).reduce((sum, c) => sum + Number(c.amount), 0);
